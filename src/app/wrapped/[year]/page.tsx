import { SITE_URL, pageMetadata } from "@/lib/page-metadata";
import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { format, parseISO } from "date-fns";
import { getHistoricalRecords, getTodaysNZTDate } from "@/lib/weather";
import { getRecordedWarnings } from "@/lib/warning-history";
import { warningsByDay } from "@/lib/weather-warnings";
import {
  FIRST_WRAPPED_YEAR,
  canViewWrapped,
  isWrappedReleased,
  viewableWrappedYears,
  wrappedReleaseDate,
} from "@/lib/wrapped-release";
import { buildWrappedCard, saveWrappedCard, wrappedCardAlt } from "@/lib/wrapped-card";
import { computeWrapped, type Streak, type VoteReason, type VotedDay } from "@/utils/wrappedStats";
import { wrappedShareMessage, wrappedShareUrl } from "@/utils/shareMessage";
import ShareButton from "@/components/ShareButton";
import SiteNav from "@/components/SiteNav";
import WrappedBarChart from "@/components/WrappedBarChart";
import YearGrid from "@/components/YearGrid";
import WindRose from "@/components/WindRose";
import Link from "next/link";
import {
  CalendarDays,
  CloudRain,
  Equal,
  Feather,
  Leaf,
  Repeat,
  Scale,
  Snowflake,
  Sun,
  ThermometerSnowflake,
  ThermometerSun,
  ThumbsDown,
  ThumbsUp,
  Vote,
  Wind,
  Zap,
  type LucideIcon,
} from "lucide-react";

// The year's numbers only move once a day, when the daily cron stores the
// day and calls revalidatePath for every Wrapped page; the 24-hour window is
// a fallback. That cron also refreshes them on release day, so a year set to
// go live by date appears after the ~10am run (a redeploy shows it at once).
export const revalidate = 86400;

// Needed for any caching at all: without it Next ignores `revalidate` on a
// [param] page and renders it for every visitor. These years are built with
// the site; any other is built on its first visit, then cached the same way.
export function generateStaticParams() {
  return viewableWrappedYears(getTodaysNZTDate()).map((year) => ({ year: String(year) }));
}

// Stored history starts in 2020; anything outside that range (or not a
// four-digit year at all) is a plain 404.
const parseYear = (raw: string): number | null => {
  if (!/^\d{4}$/.test(raw)) return null;
  const year = Number(raw);
  const currentYear = Number(getTodaysNZTDate().slice(0, 4));
  return year >= FIRST_WRAPPED_YEAR && year <= currentYear ? year : null;
};

// Shared by the page and its share picture, so a rebuild queries once.
const getYear = cache(async (year: number, today: string) => {
  const records = await getHistoricalRecords(`${year}-01-01`, `${year}-12-31`);
  return { records, stats: computeWrapped(year, records, today) };
});

type Params = { params: Promise<{ year: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const year = parseYear((await params).year);
  const today = getTodaysNZTDate();
  if (year === null || !canViewWrapped(year, today)) return {};
  const { records, stats } = await getYear(year, today);
  const card = stats.recordedDays > 0 ? buildWrappedCard(year, records, today, stats.isPartialYear) : null;
  const id = card && (await saveWrappedCard(card));
  return {
    // Its own share tags too: without them a shared link previews as the
    // home page (Next replaces the layout's openGraph rather than merging).
    ...pageMetadata({
      title: `Wellington Wrapped ${year} | Can You Beat Wellington?`,
      description: `A year of Wellington weather, judged: every good day, bad day and windy day of ${year}.`,
      path: `/wrapped/${year}`,
      shareTitle: `Wellington Wrapped ${year}`,
      image: card && id ? { url: `${SITE_URL}/og/wrapped/${id}`, alt: wrappedCardAlt(card) } : undefined,
    }),
    // Drafts are never indexed, wherever they're viewed.
    robots: isWrappedReleased(year, today) ? undefined : { index: false, follow: false },
  };
}

const day = (date: string) => format(parseISO(date), "d MMMM");
const pct = (n: number) => `${Math.round(n)}%`;
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-NZ")} ${n === 1 ? one : many}`;

const streakRange = (s: Streak) => (s.length === 1 ? day(s.start) : `${day(s.start)} to ${day(s.end)}`);

// Hand-written context for days whose vote counts have a story behind
// them. Shown under the busiest-day line when that day matches.
const VOTE_DAY_NOTES: Record<string, string> = {
  "2026-07-21":
    "The day Reddit discovered You Can't Beat Wellington on a good day, after it was posted to r/newzealand.",
};

// Short labels for the chart, and the phrase used in sentences.
const REASON_LABEL: Record<VoteReason, string> = {
  good: "Ruled good",
  cold: "Only too cold",
  wind: "Too windy",
  rain: "Too wet",
};
const REASON_PHRASE: Record<VoteReason, string> = {
  good: "days the rules called good",
  cold: "days ruled out only for being too cold",
  wind: "days ruled out for wind",
  rain: "days ruled out for rain",
};
const REASON_QUIP: Record<VoteReason, string> = {
  good: "Tough crowd. The rules said good day, and plenty of you weren't having it.",
  cold: "Calm, dry and a degree or two short? Plenty of you called that a good day anyway.",
  wind: "Apparently the wind wasn't that bad. Says you.",
  rain: "A bit of rain never hurt anyone, apparently.",
};

// Rain at or under the good-day tolerance reads as dry, matching the rules.
const describeWeather = (d: Pick<VotedDay, "temperature" | "windSpeed" | "rain">) =>
  `${d.temperature.toFixed(1)}°C, ${Math.round(d.windSpeed)} km/h wind, ${d.rain > 0.1 ? `${d.rain.toFixed(1)}mm rain` : "dry"}`;

// Icons are decorative throughout: every one sits beside text that already
// says the same thing, so they're aria-hidden.
const Card = ({
  className,
  kicker,
  icon: Icon,
  children,
}: {
  className: string;
  kicker: string;
  icon?: LucideIcon;
  children: React.ReactNode;
}) => (
  <section className={`relative rounded-3xl px-7 py-10 sm:px-10 sm:py-12 shadow-lg ${className}`}>
    {Icon ? <Icon className="absolute top-8 right-7 sm:top-10 sm:right-10 h-9 w-9 opacity-80" strokeWidth={1.75} aria-hidden /> : null}
    <p className="text-xs font-bold uppercase tracking-[0.2em] opacity-80 mb-4 pr-12">{kicker}</p>
    {children}
  </section>
);

const Votes = ({ agree, disagree }: { agree: number; disagree: number }) => (
  <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
    <span className="inline-flex items-center gap-1.5">
      <ThumbsUp className="h-[1em] w-[1em]" aria-hidden />
      {agree.toLocaleString("en-NZ")} agreed
    </span>
    <span className="inline-flex items-center gap-1.5">
      <ThumbsDown className="h-[1em] w-[1em]" aria-hidden />
      {disagree.toLocaleString("en-NZ")} didn&apos;t
    </span>
  </span>
);

const Extreme = ({ icon: Icon, value, children }: { icon: LucideIcon; value: string; children: React.ReactNode }) => (
  <div>
    <p className="flex items-center gap-2 font-black text-3xl">
      <Icon className="h-7 w-7 shrink-0" strokeWidth={2} aria-hidden />
      {value}
    </p>
    <p className="text-orange-50 mt-1">{children}</p>
  </div>
);

// ‹ 2025 · 2027 › under the title. Hidden ends when there's no year that way.
const YearSwitch = ({ year, prev, next }: { year: number; prev: number | null; next: number | null }) =>
  prev || next ? (
    <div className="mt-6 flex items-center justify-center gap-6 text-sm font-semibold text-slate-300">
      {prev ? (
        <Link href={`/wrapped/${prev}`} className="hover:text-white" aria-label={`Wrapped ${prev}`}>
          ‹ {prev}
        </Link>
      ) : (
        <span aria-hidden className="invisible">‹ {year - 1}</span>
      )}
      <span className="text-slate-500" aria-hidden>·</span>
      {next ? (
        <Link href={`/wrapped/${next}`} className="hover:text-white" aria-label={`Wrapped ${next}`}>
          {next} ›
        </Link>
      ) : (
        <span aria-hidden className="invisible">{year + 1} ›</span>
      )}
    </div>
  ) : null;

const Big = ({ children }: { children: React.ReactNode }) => (
  <p className="text-6xl sm:text-7xl font-black leading-none tracking-tight mb-3">{children}</p>
);

export default async function WrappedPage({ params }: Params) {
  const year = parseYear((await params).year);
  const today = getTodaysNZTDate();
  if (year === null || !canViewWrapped(year, today)) notFound();

  const [{ records, stats: s }, recordedWarnings] = await Promise.all([
    getYear(year, today),
    getRecordedWarnings(),
  ]);
  const warningDays = warningsByDay(recordedWarnings);
  const released = isWrappedReleased(year, today);
  const years = viewableWrappedYears(today);
  const prevYear = years.includes(year - 1) ? year - 1 : null;
  const nextYear = years.includes(year + 1) ? year + 1 : null;
  const rose = s.windRose;
  const fromNorth = rose ? rose.filter((r) => ["N", "NE", "NW"].includes(r.point)) : [];
  const fromSouth = rose ? rose.filter((r) => ["S", "SE", "SW"].includes(r.point)) : [];
  const sum = (rs: typeof fromNorth, k: "days" | "windyDays") => rs.reduce((t, r) => t + r[k], 0);
  // Use the feels-like reading when it's more extreme than the thermometer.
  const hotFelt = s.hottestFelt && s.hottestDay && s.hottestFelt.feelsLike > s.hottestDay.temperature ? s.hottestFelt : null;
  const coldFelt = s.coldestFelt && s.coldestDay && s.coldestFelt.feelsLike < s.coldestDay.temperature ? s.coldestFelt : null;

  const topSeason = s.seasons[0];
  const { onGoodDays, onBadDays } = s.votes;
  const totalVotes = s.votes.agree + s.votes.disagree;
  const goodDisagree = onGoodDays.disagreeRate;
  const badDisagree = onBadDays.disagreeRate;
  const topReason = s.votes.byReason[0];

  // Under the title, and again at the end: it's a long page.
  const shareButton = (position: "top" | "end") => (
    <ShareButton
      message={wrappedShareMessage(year, s.goodDays, s.isPartialYear)}
      url={wrappedShareUrl(SITE_URL, year)}
      title={`Share Wellington Wrapped ${year}`}
      eventData={{ page: "wrapped", year: String(year), position }}
      onDark
    />
  );

  return (
    // overflow-x-clip is a guard: nothing should be wider than the screen,
    // but if something is, it's cut off instead of showing the white page
    // behind. clip (not hidden) keeps the draft banner's sticky working.
    <div className="min-h-screen overflow-x-clip bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white">
      {!released ? (
        <div className="sticky top-0 z-10 bg-yellow-300 text-gray-900 text-center text-sm font-semibold px-4 py-2">
          Draft preview. Goes live on {format(parseISO(wrappedReleaseDate(year)), "d MMMM yyyy")}.
        </div>
      ) : null}

      <SiteNav current="wrapped" onDark />

      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <header className="text-center py-10">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-yellow-300 mb-4">Can You Beat Wellington</p>
          <h1 className="text-5xl sm:text-6xl font-black tracking-tight mb-4">
            Wellington
            <br />
            Wrapped {year}
          </h1>
          <p className="text-slate-300">
            {s.isPartialYear
              ? `The year so far, from 1 January to ${day(s.throughDate)}.`
              : "A whole year of Wellington weather, judged."}
          </p>
          <YearSwitch year={year} prev={prevYear} next={nextYear} />
          {s.recordedDays > 0 ? <div className="mt-6 flex justify-center">{shareButton("top")}</div> : null}
        </header>

        {s.recordedDays === 0 ? (
          <Card className="bg-slate-800" kicker="Hmm">
            <p className="text-xl">No weather on record for {year} yet.</p>
          </Card>
        ) : (
          <>
            <Card className="bg-gradient-to-br from-amber-400 to-yellow-300 text-gray-900" kicker="Good days" icon={Sun}>
              <p className="text-xl font-semibold mb-2">You couldn&apos;t beat Wellington</p>
              <Big>{plural(s.goodDays, "time")}.</Big>
              <p className="text-gray-800">
                That&apos;s {pct(s.goodPct)} of the {plural(s.recordedDays, "day")} on record. The other{" "}
                {plural(s.badDays, "day")}? Well. Wellington.
              </p>
            </Card>

            <Card className="bg-slate-800" kicker="The year at a glance" icon={CalendarDays}>
              <p className="text-slate-300 mb-6">Every day of {year}, judged on the weather alone.</p>
              <YearGrid
                records={records}
                warningDays={warningDays}
                today={today}
                initialYear={year}
                tone="dark"
                showStats={false}
              />
            </Card>

            {s.longestGoodStreak || s.longestBadStreak || s.longestRainStreak ? (
              <Card className="bg-gradient-to-br from-indigo-600 to-violet-700" kicker="Streaks" icon={Repeat}>
                {s.longestGoodStreak ? (
                  <div className="mb-8">
                    <Big>{s.longestGoodStreak.length}</Big>
                    <p className="text-xl font-semibold">
                      good {s.longestGoodStreak.length === 1 ? "day" : "days in a row"}, the longest run.
                    </p>
                    <p className="text-indigo-100">{streakRange(s.longestGoodStreak)}.</p>
                  </div>
                ) : null}
                {s.longestBadStreak ? (
                  <div className="mb-8">
                    <p className="text-4xl font-black mb-2">{s.longestBadStreak.length}</p>
                    <p className="text-lg font-semibold">days in a row, the longest deluge of bad days.</p>
                    <p className="text-indigo-100">{streakRange(s.longestBadStreak)}.</p>
                  </div>
                ) : null}
                {s.longestRainStreak && s.longestRainStreak.length > 1 ? (
                  <div>
                    <p className="text-4xl font-black mb-2">{s.longestRainStreak.length}</p>
                    <p className="text-lg font-semibold">days of rain in a row. Pack the brolly.</p>
                    <p className="text-indigo-100">{streakRange(s.longestRainStreak)}.</p>
                  </div>
                ) : null}
              </Card>
            ) : null}

            {topSeason ? (
              <Card className="bg-gradient-to-br from-emerald-500 to-teal-700" kicker="Season of the year" icon={Leaf}>
                <Big>{topSeason.label}</Big>
                <p className="text-xl font-semibold mb-8">
                  had the best odds: {pct(topSeason.pct)} of its days were good ({topSeason.good} of {topSeason.total}).
                </p>
                <WrappedBarChart
                  caption={`Share of good days per season in ${year}, best first`}
                  bars={s.seasons.map((season) => ({
                    label: season.label,
                    value: season.pct,
                    valueLabel: pct(season.pct),
                    tooltip: `${season.label}: ${season.good} good of ${season.total} days (${pct(season.pct)})`,
                  }))}
                />
              </Card>
            ) : null}

            <Card className="bg-gradient-to-br from-sky-500 to-blue-700" kicker="Rain" icon={CloudRain}>
              <Big>{s.rainDays}</Big>
              <p className="text-xl font-semibold">days with rain, {pct(s.rainPct)} of {s.isPartialYear ? "the year so far" : "the year"}.</p>
            </Card>

            <Card className="bg-gradient-to-br from-slate-600 to-slate-800" kicker="Wind" icon={Wind}>
              <p className="text-3xl sm:text-4xl font-black leading-tight mb-2">The windy city, in numbers.</p>
              <p className="text-slate-200 mb-8">
                Days by average daytime wind speed, in km/h. Anything from 30 up rules out a good day.
              </p>
              <WrappedBarChart
                caption={`Days in ${year} by average daytime wind speed`}
                marker={{ afterIndex: 2, label: "30 km/h good-day limit" }}
                bars={s.windBins.map((bin) => ({
                  label: bin.label,
                  value: bin.count,
                  valueLabel: String(bin.count),
                  tooltip: `${bin.label} km/h: ${plural(bin.count, "day")}`,
                  muted: bin.min >= 30,
                }))}
              />
              {rose ? (
                <div className="mt-10">
                  <p className="text-xl font-semibold mb-1">Where it blew from</p>
                  <p className="text-slate-200 mb-6">
                    Northerlies on {plural(sum(fromNorth, "days"), "day")}, southerlies on {plural(sum(fromSouth, "days"), "day")}.
                    Of the days too windy for a good day, {sum(fromNorth, "windyDays")} came from the north and{" "}
                    {sum(fromSouth, "windyDays")} from the south.
                  </p>
                  <WindRose sectors={rose} caption={`Days in ${year} by the direction the wind mostly came from`} />
                </div>
              ) : null}
            </Card>

            {totalVotes > 0 ? (
              <Card className="bg-gradient-to-br from-rose-500 to-pink-700" kicker="You voted" icon={Vote}>
                <Big>{totalVotes.toLocaleString("en-NZ")}</Big>
                <p className="text-xl font-semibold mb-3">votes cast.</p>
                <p className="text-2xl font-bold mb-3">
                  <Votes agree={s.votes.agree} disagree={s.votes.disagree} />
                </p>
                {s.votes.firstVoteDate && s.votes.firstVoteDate > `${year}-01-01` ? (
                  <p className="text-rose-100 text-sm">Counting from the first vote, on {day(s.votes.firstVoteDate)}.</p>
                ) : null}
                {s.votes.busiest ? (
                  <p className="text-rose-50 mt-4">
                    The busiest voting day was {day(s.votes.busiest.date)}, with{" "}
                    {plural(s.votes.busiest.agree + s.votes.busiest.disagree, "vote")}.
                    {VOTE_DAY_NOTES[s.votes.busiest.date] ? (
                      <span className="block mt-2 font-semibold text-white">{VOTE_DAY_NOTES[s.votes.busiest.date]}</span>
                    ) : null}
                  </p>
                ) : null}
                {goodDisagree !== null && badDisagree !== null ? (
                  <p className="text-rose-50 mt-4">
                    {goodDisagree > badDisagree
                      ? `You were harder to convince on good days: ${pct(goodDisagree * 100)} of votes disagreed, versus ${pct(badDisagree * 100)} on bad days.`
                      : goodDisagree < badDisagree
                        ? `You argued more on bad days: ${pct(badDisagree * 100)} of votes disagreed, versus ${pct(goodDisagree * 100)} on good days. Optimists, the lot of you.`
                        : `You disagreed exactly as often on good days as on bad ones: ${pct(goodDisagree * 100)}.`}
                  </p>
                ) : null}
              </Card>
            ) : null}

            {topReason || s.votes.mostContested || s.votes.mostUnanimous ? (
              <Card className="bg-gradient-to-br from-cyan-600 to-indigo-800" kicker="Where you drew the line" icon={Scale}>
                {topReason?.disagreeRate != null ? (
                  <>
                    <Big>{pct(topReason.disagreeRate * 100)}</Big>
                    <p className="text-xl font-semibold mb-2">
                      of votes disagreed on {REASON_PHRASE[topReason.reason]}.
                    </p>
                    <p className="text-cyan-50 mb-8">{REASON_QUIP[topReason.reason]}</p>
                  </>
                ) : null}
                {s.votes.byReason.length > 1 ? (
                  <>
                    <p className="text-sm text-cyan-50 mb-4">Share of votes that disagreed, by why the day got its verdict:</p>
                    <WrappedBarChart
                      caption={`Share of votes disagreeing with the verdict in ${year}, by reason`}
                      bars={s.votes.byReason.map((g) => ({
                        label: REASON_LABEL[g.reason],
                        value: (g.disagreeRate ?? 0) * 100,
                        valueLabel: pct((g.disagreeRate ?? 0) * 100),
                        tooltip: `${REASON_LABEL[g.reason]}: ${g.disagree} of ${g.agree + g.disagree} votes disagreed, across ${plural(g.days, "day")}`,
                      }))}
                    />
                    <p className="text-xs text-cyan-100 mt-3 mb-8">
                      A day that was both windy and wet counts under both.
                    </p>
                  </>
                ) : null}
                <div className="space-y-5">
                  {s.votes.mostContested ? (
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-cyan-100 mb-1">Most contested day</p>
                      <p className="text-lg font-semibold">
                        {day(s.votes.mostContested.date)}:{" "}
                        <Votes agree={s.votes.mostContested.agree} disagree={s.votes.mostContested.disagree} />
                      </p>
                      <p className="text-cyan-50">
                        {describeWeather(s.votes.mostContested)}, ruled {s.votes.mostContested.good ? "good" : "bad"}.
                      </p>
                    </div>
                  ) : null}
                  {s.votes.mostUnanimous ? (
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-cyan-100 mb-1">Most unanimous day</p>
                      <p className="text-lg font-semibold">
                        {day(s.votes.mostUnanimous.date)}:{" "}
                        {s.votes.mostUnanimous.disagree === 0
                          ? `${plural(s.votes.mostUnanimous.agree, "vote")}, not one disagreed.`
                          : <Votes agree={s.votes.mostUnanimous.agree} disagree={s.votes.mostUnanimous.disagree} />}
                      </p>
                      <p className="text-cyan-50">
                        {describeWeather(s.votes.mostUnanimous)}, ruled {s.votes.mostUnanimous.good ? "good" : "bad"}.
                      </p>
                    </div>
                  ) : null}
                </div>
              </Card>
            ) : null}

            <Card className="bg-gradient-to-br from-orange-500 to-red-600" kicker="A year of extremes" icon={Zap}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
                {hotFelt ? (
                  <Extreme icon={ThermometerSun} value={`${hotFelt.feelsLike.toFixed(1)}°C`}>
                    The hottest it felt, {day(hotFelt.date)}. The hottest day on the thermometer reached{" "}
                    {s.hottestDay!.temperature.toFixed(1)}°C, on {day(s.hottestDay!.date)}.
                  </Extreme>
                ) : s.hottestDay ? (
                  <Extreme icon={ThermometerSun} value={`${s.hottestDay.temperature.toFixed(1)}°C`}>
                    Hottest day, {day(s.hottestDay.date)}.
                  </Extreme>
                ) : null}
                {coldFelt ? (
                  <Extreme icon={ThermometerSnowflake} value={`${coldFelt.feelsLike.toFixed(1)}°C`}>
                    The coldest it felt, {day(coldFelt.date)}, wind chill and all. The coldest day only reached{" "}
                    {s.coldestDay!.temperature.toFixed(1)}°C, on {day(s.coldestDay!.date)}.
                  </Extreme>
                ) : s.coldestDay ? (
                  <Extreme icon={ThermometerSnowflake} value={`${s.coldestDay.temperature.toFixed(1)}°C`}>
                    Coldest day, {day(s.coldestDay.date)}. That was the high. We don&apos;t record the low. Some things
                    you are better off not knowing.
                  </Extreme>
                ) : null}
                {s.windiestDay ? (
                  <Extreme icon={Wind} value={`${Math.round(s.windiestDay.windSpeed)} km/h`}>
                    Windiest day, {day(s.windiestDay.date)}. Averaged over daylight hours.
                  </Extreme>
                ) : null}
                {s.stillestDay ? (
                  <Extreme icon={Feather} value={`${Math.round(s.stillestDay.windSpeed)} km/h`}>
                    Stillest day, {day(s.stillestDay.date)}. Yes, really.
                  </Extreme>
                ) : null}
                {s.rainiestDay ? (
                  <Extreme icon={CloudRain} value={`${s.rainiestDay.rain.toFixed(1)}mm`}>
                    Wettest day, {day(s.rainiestDay.date)}.
                  </Extreme>
                ) : null}
                <Extreme
                  icon={Snowflake}
                  value={`${s.snowDays.reduce((sum, d) => sum + d.snowfall, 0).toFixed(1)}cm`}
                >
                  {s.snowDays.length > 0
                    ? `Snow, on ${s.snowDays.map((d) => day(d.date)).join(", ")}. In Wellington.`
                    : "Snow. Not even a flake."}
                </Extreme>
              </div>
            </Card>

            {s.mostAverageDay && s.averages ? (
              <Card className="bg-gradient-to-br from-stone-200 to-stone-400 text-gray-900" kicker="The most average day" icon={Equal}>
                <Big>{day(s.mostAverageDay.date)}</Big>
                <p className="text-xl font-semibold mb-2">
                  {describeWeather(s.mostAverageDay)}. About as Wellington as Wellington gets.
                </p>
                <p className="text-gray-800 mb-4">
                  {s.mostAverageDay.good
                    ? "And it was a good day. On an average day, you still couldn't beat it."
                    : "It was ruled a bad day, which is about right for an average Wellington day."}
                </p>
                <p className="text-sm text-gray-700">
                  The year&apos;s averages: {s.averages.temperature.toFixed(1)}°C high, {Math.round(s.averages.windSpeed)} km/h
                  wind and {s.averages.rain.toFixed(1)}mm of daytime rain. This was the closest day to all three at once.
                </p>
              </Card>
            ) : null}

            <div className="flex flex-col items-center gap-4 pt-6 text-center">
              <p className="text-lg font-semibold text-slate-200">Know someone who reckons they can beat Wellington?</p>
              {shareButton("end")}
            </div>
          </>
        )}

        {s.missingDates.length > 0 ? (
          <p className="text-center text-xs text-slate-400 pt-6">
            {plural(s.missingDates.length, "day")} of {year} {s.missingDates.length === 1 ? "has" : "have"} no usable
            weather record, so {s.missingDates.length === 1 ? "it's" : "they're"} left out of every number above.
          </p>
        ) : null}

        {years.length > 1 ? (
          <nav aria-label="Other years" className="pt-8 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-slate-400 mb-3">More years</p>
            <div className="flex flex-wrap justify-center gap-2">
              {years.map((y) =>
                y === year ? (
                  <span key={y} aria-current="page" className="rounded-full bg-yellow-300 px-4 py-1.5 text-sm font-bold text-gray-900">
                    {y}
                  </span>
                ) : (
                  <Link key={y} href={`/wrapped/${y}`} className="rounded-full border border-slate-600 px-4 py-1.5 text-sm font-semibold text-slate-200 hover:bg-slate-800">
                    {y}
                  </Link>
                ),
              )}
            </div>
          </nav>
        ) : null}
      </main>
    </div>
  );
}
