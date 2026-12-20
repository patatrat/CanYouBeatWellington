import type { Metadata } from "next";
import Link from "next/link";
import { addDays, format, parseISO, subDays } from "date-fns";
import { getThresholds, getSeasonLabel, isGoodWeatherDay } from "@/utils/rulesStorage";
import {
  getScenario,
  pickQuip,
  pickSeverityQuip,
  isGreatDay,
  pickGreatDayQuip,
  isAlmostGoodDay,
  pickAlmostGoodDayQuip,
  pickStreakQuip,
  pickStreakBrokenQuip,
  pickDeadCalmQuip,
  pickDroughtQuip,
  pickDroughtOverQuip,
  pickTomorrowQuip,
  pickDayOfWeekGoodQuip,
} from "@/utils/quips";
import {
  getTodaysRecord,
  fetchLiveWeather,
  isBeforeDailyUpdate,
  upsertWeatherRecord,
  getTodaysNZTDate,
  getHistoricalRecords,
} from "@/lib/weather";
import { getCurrentWarnings } from "@/lib/warning-snapshot";
import {
  getActiveSpecialDates,
  getSpecialDatesForRange,
  pickPrimarySpecialDate,
  resolveVerdict,
  getSpecialDayQuip,
  countRecentGoodDayStreak,
  countRecentBadDayRun,
  isQuipOnlySpecialDate,
} from "@/lib/special-dates";
import { SPECIAL_BACKGROUNDS } from "@/utils/specialBackgrounds";
import WeatherStat from "@/components/WeatherStat";
import VotingButtons from "@/components/VotingButtons";
import ForecastStrip from "@/components/ForecastStrip";
import { forecastHighlightsByDate } from "@/utils/forecastHighlights";
import SpecialDateEffect from "@/components/SpecialDateEffect";
import SiteNav from "@/components/SiteNav";
import WeatherWarnings, { WatchPills, isWatch } from "@/components/WeatherWarnings";

// Widened from 600s (10min) to match /history's window — Neon's free tier
// fixes the compute scale-to-zero delay at 5 minutes (not configurable
// without upgrading), so a 10-minute revalidate meant most real visits woke
// the database from a fresh suspend rather than hitting an already-warm
// compute, paying the ~5-minute idle tail on nearly every regeneration.
// Confirmed via Neon's own usage data this was the dominant driver of
// compute-hour consumption, not query cost (the whole DB is under 500KB).
// Trade-off: a slightly wider window where a cached page could show
// yesterday's date/verdict right after NZ midnight before refreshing —
// still self-corrects on the next regeneration, same as before.
export const revalidate = 3600;

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// Tells search engines the site's name and the other names people search
// for it by (Search Console shows all of these as real queries).
const WEBSITE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Can You Beat Wellington?",
  alternateName: ["You can't beat Wellington on a good day", "Can't beat Welly on a good day", "YCBWOAGD"],
  url: "https://canyoubeatwellington.nz/",
};

export default async function HomePage() {
  const today = getTodaysNZTDate();
  // Lookback for the streak and long-bad-run quips. 90 days covers the
  // longest bad run on record (48 days) with room to spare, and the rows
  // are tiny.
  const streakFrom = format(subDays(parseISO(today), 90), "yyyy-MM-dd");
  const streakTo = format(subDays(parseISO(today), 1), "yyyy-MM-dd");
  // Special dates over the forecast strip's days (tomorrow to a week out),
  // for its Christmas/New Year icons.
  const forecastFrom = format(addDays(parseISO(today), 1), "yyyy-MM-dd");
  const forecastTo = format(addDays(parseISO(today), 7), "yyyy-MM-dd");
  const [todaysRecord, liveWeather, activeSpecialDates, precedingRecords, precedingSpecialDates, warnings, forecastSpecialDates] =
    await Promise.all([
      getTodaysRecord(),
      fetchLiveWeather(),
      getActiveSpecialDates(today),
      getHistoricalRecords(streakFrom, streakTo),
      getSpecialDatesForRange(streakFrom, streakTo),
      getCurrentWarnings(),
      getSpecialDatesForRange(forecastFrom, forecastTo),
    ]);
  const special = pickPrimarySpecialDate(activeSpecialDates);

  // Seed today's row as soon as it's known so voting has something to attach
  // to before the daily cron runs, and keep it on the latest forecast until
  // then. Without that the midnight forecast stuck until mid-morning. The cron
  // overwrites it later. ON CONFLICT DO UPDATE never touches the votes.
  const savedIsCurrent =
    todaysRecord !== null &&
    (todaysRecord.date !== liveWeather.timestamp ||
      !isBeforeDailyUpdate(today) ||
      (todaysRecord.temperature === liveWeather.temperature &&
        todaysRecord.wind_speed === liveWeather.windSpeed &&
        todaysRecord.rain === liveWeather.rain &&
        todaysRecord.feels_like === liveWeather.feelsLike &&
        todaysRecord.snowfall === liveWeather.snowfall));
  const record = savedIsCurrent
    ? todaysRecord
    : await (async () => {
      await upsertWeatherRecord({
        date: liveWeather.timestamp,
        temperature: liveWeather.temperature,
        wind_speed: liveWeather.windSpeed,
        rain: liveWeather.rain,
        feels_like: liveWeather.feelsLike,
        snowfall: liveWeather.snowfall,
        wind_direction: liveWeather.windDirection,
        feels_like_max: liveWeather.feelsLikeMax,
        sunniness: liveWeather.sunniness,
      });
      return getTodaysRecord();
    })();

  // Prefer the saved record for the verdict when it exists: once the cron has
  // written it, it's what was posted, and it doesn't change during the day. feels_like/snowfall are nullable on
  // older rows (added after the column existed) — 0 is a safe fallback for
  // both, since it just means "no snow" / "no extra chill" gets assumed.
  const effectiveWeather = record
    ? {
        temperature: record.temperature,
        windSpeed: record.wind_speed,
        rain: record.rain,
        feelsLike: record.feels_like ?? 0,
        snowfall: record.snowfall ?? 0,
      }
    : {
        temperature: liveWeather.temperature,
        windSpeed: liveWeather.windSpeed,
        rain: liveWeather.rain,
        feelsLike: liveWeather.feelsLike,
        snowfall: liveWeather.snowfall,
      };

  const weatherDate = new Date(liveWeather.timestamp + "T12:00:00");
  const rules = getThresholds(weatherDate);
  const seasonLabel = getSeasonLabel(weatherDate);
  const isShitsville = seasonLabel === "Shitsville";

  const tempMet = effectiveWeather.temperature >= rules.minTemp;
  const windMet = effectiveWeather.windSpeed < rules.maxWind;
  const rainMet = effectiveWeather.rain <= rules.maxRain;
  const weatherIsGood = isGoodWeatherDay(effectiveWeather, weatherDate);
  // A non-null verdict_override from an active special date wins over the
  // weather-computed verdict — e.g. a Wellington team winning can force a
  // good day regardless of temperature/wind/rain. WeatherStat below still
  // shows the real per-criterion facts unchanged either way.
  const isGood = resolveVerdict(weatherIsGood, special?.verdict_override ?? null);
  // Good days in a row up to yesterday, with the same weather-plus-override
  // verdict as everywhere else. On a good day it extends into today's
  // streak; on a bad day it's the run today just ended.
  const precedingWeather = precedingRecords.map((r) => ({
    date: r.date, temperature: r.temperature, windSpeed: r.wind_speed, rain: r.rain,
  }));
  const priorStreak = countRecentGoodDayStreak(precedingWeather, precedingSpecialDates);
  const streak = isGood ? priorStreak + 1 : 0;
  // Bad days in a row up to yesterday (0 when yesterday was good).
  const priorBadRun = priorStreak > 0 ? 0 : countRecentBadDayRun(precedingWeather, precedingSpecialDates);
  const dayOfWeek = parseISO(today).getDay();
  const tomorrow = liveWeather.forecast[0];
  const tomorrowLooksGood =
    tomorrow?.date === format(addDays(parseISO(today), 1), "yyyy-MM-dd") &&
    isGoodWeatherDay(tomorrow, tomorrow.date);
  // Precedence: a special date's fixed quip_override always wins (sporting
  // results etc, where the weather is beside the point); then an extreme
  // wind/rain reading; then a special date's own scenario-specific line
  // (e.g. Christmas Day's rainy-day quip), if it has one for today's
  // scenario; then a multi-day good streak (a bigger surprise than today
  // alone being extra good). After that, a good day that ends a run of 7+
  // bad ones gets a drought-over line; a bad day gets, in order, a line
  // about the good run it just ended, the bad run it extends (7+ days), or
  // tomorrow looking good. Then a day that clears the good-day bar by a
  // wide margin; a good weekend day or Monday; a razor-thin
  // temperature-only miss; otherwise the standard scenario quip. Dead calm
  // (under 5 km/h) sits just after the extreme-weather tiers, being rarer.
  const verdictLine =
    special?.quip_override ??
    pickSeverityQuip({ ...effectiveWeather, windDirection: liveWeather.windDirection }) ??
    pickDeadCalmQuip(effectiveWeather.windSpeed) ??
    (special ? getSpecialDayQuip(special, effectiveWeather, rules) : null) ??
    pickStreakQuip(streak) ??
    (isGood
      ? (weatherIsGood ? pickDroughtOverQuip(priorBadRun) : null)
      : pickStreakBrokenQuip(priorStreak, tempMet, windMet, rainMet, dayOfWeek === 6) ??
        pickDroughtQuip(priorBadRun + 1) ??
        pickTomorrowQuip(tomorrowLooksGood, (dayOfWeek + 1) % 7)) ??
    (isGreatDay(effectiveWeather, rules.minTemp) ? pickGreatDayQuip() : null) ??
    (isGood && weatherIsGood ? pickDayOfWeekGoodQuip(dayOfWeek) : null) ??
    (isAlmostGoodDay(effectiveWeather.temperature, rules.minTemp, windMet, rainMet)
      ? pickAlmostGoodDayQuip()
      : null) ??
    pickQuip(getScenario(tempMet, windMet, rainMet), {
      windDirection: liveWeather.windDirection,
      month: Number(today.slice(5, 7)),
      dayOfWeek,
    });
  const specialBg = special?.background_key ? SPECIAL_BACKGROUNDS[special.background_key] : undefined;
  // Dark special backgrounds (matariki, rugby) need light text — the default
  // grays below are designed for the light gradients and vanish on near-black.
  const onDark = specialBg?.dark ?? false;
  const bgClass =
    specialBg?.className ||
    (isGood
      ? "bg-gradient-to-br from-amber-50 via-yellow-50 to-amber-100"
      : "bg-gradient-to-br from-slate-100 via-gray-100 to-slate-200");
  const mutedText = onDark ? "text-slate-300" : "text-gray-500";
  const faintText = onDark ? "text-slate-400" : "text-gray-400";
  const mutedHover = onDark ? "hover:text-white" : "hover:text-gray-800";

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-700 ${bgClass}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBSITE_JSON_LD) }} />
      <SpecialDateEffect effect={special?.effect ?? "none"} />

      <SiteNav current="home" onDark={onDark} aside={warnings.some(isWatch) ? <WatchPills warnings={warnings} /> : undefined} />

      <div className="flex flex-col items-center flex-1 px-6 pt-6 pb-8 sm:pt-12">
        <WeatherWarnings warnings={warnings} />

        {/* Special-date banner */}
        {special && !isQuipOnlySpecialDate(special) && (special.title || special.link_url) && (
          <p className={`text-xs ${mutedText} text-center mb-3`}>
            {special.title}
            {special.outcome_note && ` — ${special.outcome_note}`}
            {special.link_url && (
              <>
                {" · "}
                <a
                  href={special.link_url}
                  target="_blank"
                  rel="noopener"
                  className={`underline underline-offset-2 ${mutedHover}`}
                >
                  {special.link_label ?? "More"}
                </a>
              </>
            )}
          </p>
        )}

        {/* Season badge */}
        <Link
          href="/seasons"
          className={`text-xs font-bold uppercase tracking-widest px-3 py-1.5 rounded-full mb-4 transition-colors ${
            isShitsville ? "bg-slate-700 text-slate-100 hover:bg-slate-600" : "bg-amber-200 text-amber-800 hover:bg-amber-300"
          }`}
        >
          {seasonLabel} season
        </Link>

        {/* Question */}
        {/* Not shown (the YES/NO answers it), but kept as the page's heading:
            "can you beat wellington today" is the site's best search query. */}
        <h1 className="sr-only">Can you beat Wellington today?</h1>

        {/* Verdict */}
        <p
          className={`text-[8rem] sm:text-[10rem] leading-none font-black mb-3 ${
            isGood ? (onDark ? "text-green-400" : "text-green-600") : onDark ? "text-red-400" : "text-red-500"
          }`}
        >
          {isGood ? "NO" : "YES"}
        </p>

        {/* Cheeky line. Wraps on narrow screens (many quips are longer than
            a phone is wide); text-balance keeps the two lines even. Short
            quips still sit on one line on desktop. */}
        <p className={`text-sm ${mutedText} text-center mb-8 italic max-w-xl text-balance`}>{verdictLine}</p>

        {/* Weather stats */}
        <div className="grid grid-cols-3 gap-3 sm:gap-10 mb-6">
          <WeatherStat
            label="Temperature"
            value={`${effectiveWeather.temperature.toFixed(1)}°C`}
            meets={tempMet}
            threshold={`≥ ${rules.minTemp}°C`}
            onDark={onDark}
          />
          <WeatherStat
            label="Wind"
            value={`${effectiveWeather.windSpeed.toFixed(1)} km/h`}
            meets={windMet}
            threshold={`< ${rules.maxWind} km/h`}
            onDark={onDark}
          />
          <WeatherStat
            label="Rain"
            value={`${(rainMet ? 0 : effectiveWeather.rain).toFixed(1)} mm`}
            meets={rainMet}
            threshold={`≤ ${rules.maxRain} mm`}
            onDark={onDark}
          />
        </div>

        {/* Voting */}
        {record && (
          <VotingButtons
            key={record.date}
            date={record.date}
            agreeCount={record.agree_count}
            disagreeCount={record.disagree_count}
            verdict={isGood ? "good" : "bad"}
            season={seasonLabel}
          />
        )}

        {/* Forecast */}
        <ForecastStrip
          forecast={liveWeather.forecast}
          onDark={onDark}
          warnings={warnings}
          highlights={forecastHighlightsByDate(forecastSpecialDates, liveWeather.forecast.map((d) => d.date))}
        />

        {/* Credits. MetService's CC BY licence wants visible attribution
            wherever its warnings are shown (banner and forecast outlines). */}
        <p className={`text-xs ${faintText} text-center mt-6`}>
          Weather:{" "}
          <a href={liveWeather.source} target="_blank" rel="noopener" className={`${mutedHover} underline underline-offset-2`}>
            Open-Meteo
          </a>
          {warnings.length > 0 && (
            <>
              {" · "}Warnings:{" "}
              <a
                href="https://www.metservice.com/warnings/home"
                target="_blank"
                rel="noopener"
                className={`${mutedHover} underline underline-offset-2`}
              >
                MetService
              </a>{" "}
              (CC BY 4.0)
            </>
          )}
        </p>
      </div>
    </div>
  );
}
