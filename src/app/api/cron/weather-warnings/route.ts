import { NextRequest, NextResponse } from 'next/server';
import { kv } from '@vercel/kv';
import { revalidatePath } from 'next/cache';
import { isBearerAuthorized } from '@/lib/auth';
import { postToFollowers, retryFailedDeliveries } from '@/lib/ap-posting';
import { fetchWarningFeedLinks, warningsFromLinks } from '@/lib/weather-warnings';
import { feedSignature, readWarningSnapshot, warningIdsChanged, writeWarningSnapshot } from '@/lib/warning-snapshot';
import { recordWarnings } from '@/lib/warning-history';
import {
  planWarningPosts,
  buildWarningPostHtml,
  warningNoteSuffix,
  WARNING_HASHTAGS,
} from '@/lib/warning-posts';

export const maxDuration = 60;

// Long enough to outlast any warning and the reissues that chain back to it.
const POSTED_TTL_SECONDS = 60 * 60 * 24 * 14;
const postedKey = (id: string) => `cybw:warning-posted:${id}`;
// Per event type ("wind", "rain"), expiring when the posted warning does.
// The fallback for when a missed reissue breaks the reference chain.
const eventKey = (event: string) => `cybw:warning-posted-event:${event}`;
const secondsUntil = (iso: string) => Math.max(60, Math.ceil((new Date(iso).getTime() - Date.now()) / 1000));
const markEvent = (w: { event: string; colourName: string; expires: string }) =>
  kv.set(eventKey(w.event), w.colourName, { ex: secondsUntil(w.expires) });

// Posts orange and red MetService warnings for Wellington to fediverse
// followers, once each (plus once more if one is upgraded to red). Called
// every 30 minutes by .github/workflows/weather-warnings.yml rather than
// Vercel Cron, which only runs daily on the Hobby plan. Same CRON_SECRET
// bearer auth as the daily cron.
export async function GET(req: NextRequest) {
  if (!isBearerAuthorized(req.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Retry any fediverse deliveries that failed earlier (daily posts
  // included: this runs far more often than the daily cron).
  const retries = await retryFailedDeliveries().catch((err) => {
    console.error('Delivery retries failed:', err);
    return `failed: ${(err as Error).message}`;
  });

  let links: string[];
  try {
    links = await fetchWarningFeedLinks(true);
  } catch (err) {
    console.error('Weather warnings unavailable:', err);
    return NextResponse.json({ ok: true, skipped: 'feed unavailable', retries });
  }

  // MetService's list of alerts unchanged since the last finished run: there
  // is nothing new to record or post, so skip the rest. The snapshot's
  // warnings stay as they were; readers drop any that have since expired.
  const now = new Date();
  const signature = feedSignature(links);
  const snapshot = await readWarningSnapshot();
  if (snapshot && snapshot.feedSignature === signature) {
    await writeWarningSnapshot({ ...snapshot, checkedAt: now.toISOString() });
    return NextResponse.json({ ok: true, skipped: 'feed unchanged', retries });
  }

  const warnings = await warningsFromLinks(links, now);
  const ids = [...new Set(warnings.flatMap((w) => [w.id, ...w.references]))];
  const colours = ids.length ? await kv.mget<(string | null)[]>(...ids.map(postedKey)) : [];
  const posted = Object.fromEntries(ids.flatMap((id, i) => (colours[i] ? [[id, colours[i]]] : [])));

  // Keep the History calendar's record. A failure here mustn't stop the
  // posting below.
  let recorded: number | string;
  try {
    recorded = await recordWarnings(warnings);
  } catch (err) {
    console.error('Recording warnings failed:', err);
    recorded = `failed: ${(err as Error).message}`;
  }

  const events = [...new Set(warnings.map((w) => w.event))];
  const eventColours = events.length ? await kv.mget<(string | null)[]>(...events.map(eventKey)) : [];
  const activeEvents = Object.fromEntries(events.flatMap((e, i) => (eventColours[i] ? [[e, eventColours[i]]] : [])));

  const plan = planWarningPosts(warnings, posted, activeEvents);

  for (const warning of plan.record) {
    await kv.set(postedKey(warning.id), warning.colourName, { ex: POSTED_TTL_SECONDS });
    // Reissues can move the expiry, so keep the event marker in step.
    await markEvent(warning);
  }

  const results = [];
  let allPosted = true;
  for (const { warning, kind } of plan.post) {
    // Claim the warning first, so two overlapping runs can't both post it.
    const claimed = await kv.set(postedKey(warning.id), warning.colourName, { ex: POSTED_TTL_SECONDS, nx: true });
    if (!claimed) continue;

    const result = await postToFollowers(
      buildWarningPostHtml(warning, kind),
      warningNoteSuffix(warning),
      WARNING_HASHTAGS,
    );
    // Release the claim on failure so the next run retries it. "No
    // followers" isn't a failure worth retrying.
    if (!result.posted && result.reason !== 'no followers') {
      await kv.del(postedKey(warning.id));
      allPosted = false;
    } else {
      await markEvent(warning);
    }
    results.push({ headline: warning.headline, kind, ...result });
  }

  // Save what the home page shows. Leave the signature empty if a post
  // failed, so the next run redoes the work and retries it.
  await writeWarningSnapshot({
    feedSignature: allPosted ? signature : '',
    warnings,
    checkedAt: now.toISOString(),
  });

  // Rebuild the home page when Wellington's warnings actually changed (the
  // feed signature also changes for alerts elsewhere in NZ), so a new
  // warning shows within this run rather than at the next hourly rebuild.
  const homeRefreshed = warningIdsChanged(snapshot?.warnings ?? [], warnings);
  if (homeRefreshed) revalidatePath('/');

  return NextResponse.json({
    ok: true,
    homeRefreshed,
    warnings: warnings.map((w) => w.headline),
    posted: results,
    reissues: plan.record.map((w) => w.headline),
    recorded,
    retries,
  });
}
