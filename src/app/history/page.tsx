import type { Metadata } from "next";
import { getAllHistoricalRecords, getTodaysNZTDate } from "@/lib/weather";
import { getSpecialDatesForRange } from "@/lib/special-dates";
import { getRecordedWarnings } from "@/lib/warning-history";
import { warningsByDay } from "@/lib/weather-warnings";
import FunFacts from "@/components/FunFacts";
import { calculateFunFacts, calculateNotSoFunFacts } from "@/utils/weatherFunFacts";
import { MonthlyGoodDaysChart, SeasonBreakdown, MonthlyAveragesChart } from "@/components/HistoryCharts";
import PanelHeader from "@/components/PanelHeader";
import { bestMonth, bestSeason, monthlyAverages, seasonBreakdown } from "@/utils/historyCharts";
import { isPlaceholderRecord } from "@/utils/wrappedStats";
import type { HistoryDay } from "@/types/db";
import CalendarHistory from "@/components/CalendarHistory";
import YearGrid from "@/components/YearGrid";
import { openingYear } from "@/utils/yearGrid";
import SiteNav from "@/components/SiteNav";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata: Metadata = pageMetadata({
  title: "How Often Is It a Good Day in Wellington? The Record Since 2020",
  description: "Every Wellington day since 2020, judged good or bad: good days by month and season, monthly weather averages, fun facts and a full calendar of the record.",
  path: "/history",
});

// Rebuilt once a day: the daily weather cron (~10am NZT) calls
// revalidatePath("/history") after storing the day's data, and the next visit
// rebuilds it. The 24-hour window is only a fallback in case the cron fails.
// It's a history page, so the day's vote counts showing up the next morning
// is fine, and each rebuild costs about a second of CPU (December 2026).
export const revalidate = 86400;

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const PANEL = "rounded-2xl bg-white/80 p-4 sm:p-6 shadow-sm";

// Sections sit on one white panel unless `bare`, for sections that lay out
// their own panels.
const Section = ({ title, subtitle, bare, children }: { title: string; subtitle?: string; bare?: boolean; children: React.ReactNode }) => (
  <section className="mb-14">
    <h2 className="text-lg font-bold uppercase tracking-widest text-gray-400 mb-1">{title}</h2>
    {subtitle ? <p className="text-sm text-gray-400 mb-5">{subtitle}</p> : <div className="mb-5" />}
    {bare ? children : <div className={PANEL}>{children}</div>}
  </section>
);

export default async function HistoryPage() {
  const history = await getAllHistoricalRecords();

  // The special_dates table will only ever have tens of rows, so fetching
  // the whole history-spanning range in one shot is cheap — same pattern
  // as getAllHistoricalRecords() above.
  const today = getTodaysNZTDate();
  const earliestDate = history.at(-1)?.date ?? today;
  const [specialDates, recordedWarnings] = await Promise.all([
    getSpecialDatesForRange(earliestDate, today),
    getRecordedWarnings(),
  ]);
  const warningDays = warningsByDay(recordedWarnings);

  // What the browser-side components get: placeholders dropped, and only the
  // fields they use. The season and month charts get server-side totals.
  const days: HistoryDay[] = history
    .filter((r) => !isPlaceholderRecord(r))
    .map(({ date, temperature, wind_speed, rain, agree_count, disagree_count }) => ({
      date, temperature, wind_speed, rain, agree_count, disagree_count,
    }));
  const seasons = seasonBreakdown(days);
  const months = monthlyAverages(days);
  const topSeason = bestSeason(seasons);
  const topMonth = bestMonth(months);

  // Compute NZT date server-side and pass to CalendarHistory so the client
  // initialises state with the same year/month as the SSR output, avoiding
  // hydration mismatches from new Date() running at different wall-clock times.
  const nztNow = new Date(new Date().toLocaleString("en-US", { timeZone: "Pacific/Auckland" }));
  const todayYear = nztNow.getFullYear();
  const todayMonth = nztNow.getMonth();
  const firstYear = Number(earliestDate.slice(0, 4));
  const gridYears = Array.from({ length: todayYear - firstYear + 1 }, (_, i) => firstYear + i);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-gray-100 to-slate-200">
      <SiteNav current="history" />

      <div className="max-w-3xl mx-auto px-6 py-14">
        <header className="text-center mb-12">
          <h1 className="text-4xl font-black text-gray-800 mb-2">The record.</h1>
          <p className="text-gray-500">Every Wellington day, judged.</p>
        </header>

        <Section title="Did you know" bare>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={PANEL}>
              <FunFacts title="Fun facts" card="fun" facts={calculateFunFacts(history, today)} />
            </div>
            {/* The gloomy twin: same panel, a shade darker. */}
            <div className="rounded-2xl bg-slate-200/90 p-4 sm:p-6 shadow-sm">
              <FunFacts title="Not so fun facts" card="not_so_fun" facts={calculateNotSoFunFacts(history, today)} />
            </div>
          </div>
        </Section>

        <Section title="Last 12 months" subtitle="Good days per month. Navigate with the arrows to go further back.">
          <MonthlyGoodDaysChart history={days} />
        </Section>

        <Section title="Season breakdown" subtitle="Percentage of good days per season, across all years of data.">
          {topSeason ? <PanelHeader title={`${topSeason.name} has the best odds: ${topSeason.pct}% good days`} /> : null}
          <SeasonBreakdown data={seasons} />
        </Section>

        <Section title="Monthly patterns" subtitle="Which months typically deliver? Aggregated across all years.">
          {topMonth ? (
            <PanelHeader title={`${MONTH_NAMES[months.indexOf(topMonth)]} delivers most often: ${topMonth.pct}% good days`} />
          ) : null}
          <MonthlyAveragesChart data={months} />
        </Section>

        <Section title="Calendar">
          <CalendarHistory
            history={days}
            specialDates={specialDates}
            warningDays={warningDays}
            initialYear={todayYear}
            initialMonth={todayMonth}
          />
        </Section>

        <Section title="The year at a glance" subtitle="Every day of the year, judged on the weather alone.">
          <YearGrid
            records={days}
            warningDays={warningDays}
            today={today}
            initialYear={openingYear(today, firstYear)}
            years={gridYears}
          />
        </Section>
      </div>
    </div>
  );
}
