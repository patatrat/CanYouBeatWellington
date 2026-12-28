import type { Metadata } from "next";
import Link from "next/link";
import { addDays, format, parseISO } from "date-fns";
import { getTodaysVerdict } from "@/lib/todays-verdict";
import { getVerdictLine } from "@/lib/verdict-line";
import { saveCard, cardAlt } from "@/lib/verdict-card";
import { HOME_DESCRIPTION, HOME_TITLE, SITE_NAME, SITE_URL, pageMetadata } from "@/lib/page-metadata";
import { upsertWeatherRecord } from "@/lib/weather";
import { getCurrentWarnings } from "@/lib/warning-snapshot";
import { getSpecialDatesForRange, isQuipOnlySpecialDate } from "@/lib/special-dates";
import { SPECIAL_BACKGROUNDS } from "@/utils/specialBackgrounds";
import WeatherStat from "@/components/WeatherStat";
import VotingButtons from "@/components/VotingButtons";
import ShareButton from "@/components/ShareButton";
import { shareMessage, shareUrl } from "@/utils/shareMessage";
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

// The share picture shows today's verdict, at an address of its own that
// never changes, so an old post keeps the verdict from when it was shared.
export async function generateMetadata(): Promise<Metadata> {
  const { card } = await getTodaysVerdict();
  const id = await saveCard(card);
  return pageMetadata({
    title: HOME_TITLE,
    shareTitle: SITE_NAME,
    description: HOME_DESCRIPTION,
    path: "/",
    image: id ? { url: `${SITE_URL}/og/${id}`, alt: cardAlt(card) } : undefined,
  });
}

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
  const verdict = await getTodaysVerdict();
  const {
    today, todaysRecord, liveWeather, special, showLive,
    rules, seasonLabel, tempMet, windMet, rainMet, isGood, card,
  } = verdict;
  const isShitsville = seasonLabel === "Shitsville";
  // Special dates over the forecast strip's days (tomorrow to a week out),
  // for its Christmas/New Year icons.
  const forecastFrom = format(addDays(parseISO(today), 1), "yyyy-MM-dd");
  const forecastTo = format(addDays(parseISO(today), 7), "yyyy-MM-dd");
  const [verdictLine, warnings, forecastSpecialDates] = await Promise.all([
    getVerdictLine(verdict),
    getCurrentWarnings(),
    getSpecialDatesForRange(forecastFrom, forecastTo),
  ]);

  // Until the daily cron runs, the page shows the live forecast, and saves it
  // to today's row so voting has something to attach to and History agrees.
  // Don't read the row back for these figures: Neon queries go over fetch(),
  // which Next caches for this page's revalidate window, so the answer can be
  // an hour or more old. ON CONFLICT DO UPDATE never touches the votes.
  if (showLive) {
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
  }
  const canVote = showLive || todaysRecord !== null;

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

  const shareButton = (
    <ShareButton
      message={shareMessage(card)}
      url={shareUrl(SITE_URL, today)}
      title="Share today's verdict"
      eventData={{ page: "home", verdict: isGood ? "good" : "bad" }}
      onDark={onDark}
    />
  );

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
          prefetch={false}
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
            value={card.stats[0].value}
            meets={tempMet}
            threshold={`≥ ${rules.minTemp}°C`}
            onDark={onDark}
          />
          <WeatherStat
            label="Wind"
            value={card.stats[1].value}
            meets={windMet}
            threshold={`< ${rules.maxWind} km/h`}
            onDark={onDark}
          />
          <WeatherStat
            label="Rain"
            value={card.stats[2].value}
            meets={rainMet}
            threshold={`≤ ${rules.maxRain} mm`}
            onDark={onDark}
          />
        </div>

        {/* Voting and sharing */}
        {canVote ? (
          <VotingButtons
            key={today}
            date={today}
            agreeCount={todaysRecord?.agree_count ?? 0}
            disagreeCount={todaysRecord?.disagree_count ?? 0}
            verdict={isGood ? "good" : "bad"}
            season={seasonLabel}
          >
            {shareButton}
          </VotingButtons>
        ) : (
          shareButton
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
