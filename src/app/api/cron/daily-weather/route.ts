import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { isBearerAuthorized } from '@/lib/auth';
import { fetchAndStoreBatch, getTodaysNZTDate } from '@/lib/weather';
import { isGoodWeatherDay } from '@/utils/rulesStorage';
import { postToFollowers, retryFailedDeliveries } from '@/lib/ap-posting';
import {
  ensureUpcomingOccurrences,
  getActiveSpecialDates,
  pickPrimarySpecialDate,
  resolveVerdict,
} from '@/lib/special-dates';
import { buildDailyPostHtml, DAILY_HASHTAGS, findSeasonStart, shouldPostToday } from '@/lib/daily-post';

// Allow up to 60 s for the fan-out loop to complete.
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  // When CRON_SECRET is set in Vercel env vars, Vercel Cron automatically
  // includes it in the Authorization header. Manual test calls must too.
  if (!isBearerAuthorized(req.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const today = getTodaysNZTDate();

  // Retry any fediverse deliveries that failed earlier. Never blocks the
  // weather work below.
  const retries = await retryFailedDeliveries().catch((err) => {
    console.error('Delivery retries failed:', err);
    return `failed: ${(err as Error).message}`;
  });

  // Cheap once-a-day side effect: regenerate this year's/next year's
  // occurrences for any fixed-rule special date (e.g. Wellington
  // Anniversary Day) that doesn't have one yet. Self-healing, no separate
  // yearly cron needed.
  await ensureUpcomingOccurrences();

  // Fetch 92 days from Open-Meteo and upsert to Neon.
  const { stored, todayRecord } = await fetchAndStoreBatch();

  // The batch re-writes past days with observed readings, which can flip a
  // day's verdict after the fact. Without this, each page kept its own
  // hour-old copy and they disagreed: the home page's streak quip counted
  // the revised day as good while the History calendar still showed it as
  // bad. Both pages rebuild on their next visit.
  revalidatePath('/');
  revalidatePath('/history');
  revalidatePath('/widget');
  // These rebuild once a day; this is the refresh.
  revalidatePath('/seasons');
  // Static otherwise; rebuilt daily so its nav picks up Wrapped's release.
  revalidatePath('/about');
  revalidatePath('/wrapped');
  revalidatePath('/wrapped/[year]', 'page');
  // Lists each Wrapped year once it's released.
  revalidatePath('/sitemap.xml');

  if (!todayRecord) {
    return NextResponse.json({ ok: true, stored, retries, fanout: 'skipped — no record for today' });
  }

  // Evaluate today's weather verdict against seasonal rules, then let an
  // active special date's verdict_override (if any) take precedence — the
  // "vibes override weather" mechanic, e.g. a Wellington team winning can
  // force a good day regardless of the weather.
  const weatherIsGood = isGoodWeatherDay(
    { temperature: todayRecord.temperature, windSpeed: todayRecord.wind_speed, rain: todayRecord.rain },
    today,
  );

  const activeSpecialDates = await getActiveSpecialDates(today);
  const special = pickPrimarySpecialDate(activeSpecialDates);
  const isGood = resolveVerdict(weatherIsGood, special?.verdict_override ?? null);
  // The first day of a season gets a post whatever the weather.
  const seasonStart = findSeasonStart(activeSpecialDates);

  if (!shouldPostToday(isGood, seasonStart)) {
    return NextResponse.json({
      ok: true,
      stored,
      today: { temperature: todayRecord.temperature, wind_speed: todayRecord.wind_speed, rain: todayRecord.rain },
      fanout: 'skipped — not a good day',
      retries,
    });
  }

  const htmlContent = buildDailyPostHtml({
    date: today,
    weather: { temperature: todayRecord.temperature, windSpeed: todayRecord.wind_speed, rain: todayRecord.rain },
    isGood,
    special,
    seasonStart,
  });

  const result = await postToFollowers(htmlContent, today, DAILY_HASHTAGS);

  return NextResponse.json({
    ok: true,
    stored,
    today: { temperature: todayRecord.temperature, wind_speed: todayRecord.wind_speed, rain: todayRecord.rain },
    special: special ? { slug: special.slug, title: special.title } : null,
    seasonStart: seasonStart?.slug ?? null,
    fanout: result.posted
      ? {
          delivered: result.delivered,
          failed: result.failed,
          total: result.total,
          removed: result.removed,
          queued: result.queued,
        }
      : `skipped — ${result.reason}`,
    retries,
  });
}
