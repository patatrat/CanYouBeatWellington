import { addDays, format, parseISO, subDays } from "date-fns";
import { isGoodWeatherDay } from "@/utils/rulesStorage";
import {
  getScenario,
  pickQuip,
  pickSeverityQuip,
  isGreatDay,
  pickGreatDayQuip,
  pickCloseCallQuip,
  pickStreakQuip,
  pickStreakBrokenQuip,
  pickDeadCalmQuip,
  pickDroughtQuip,
  pickDroughtOverQuip,
  pickTomorrowQuip,
  pickDayOfWeekGoodQuip,
} from "@/utils/quips";
import { getHistoricalRecords } from "@/lib/weather";
import {
  getSpecialDatesForRange,
  getSpecialDayQuip,
  countRecentGoodDayStreak,
  countRecentBadDayRun,
} from "@/lib/special-dates";
import type { getTodaysVerdict } from "@/lib/todays-verdict";

// The cheeky line under today's verdict, on the home page and the widget
// other sites embed. Many pools pick at random, so the two can differ.
export async function getVerdictLine({
  today, liveWeather, special, effectiveWeather,
  rules, tempMet, windMet, rainMet, weatherIsGood, isGood,
}: Awaited<ReturnType<typeof getTodaysVerdict>>): Promise<string> {
  // Lookback for the streak and long-bad-run quips. 90 days covers the
  // longest bad run on record (48 days) with room to spare, and the rows
  // are tiny.
  const streakFrom = format(subDays(parseISO(today), 90), "yyyy-MM-dd");
  const streakTo = format(subDays(parseISO(today), 1), "yyyy-MM-dd");
  const [precedingRecords, precedingSpecialDates] = await Promise.all([
    getHistoricalRecords(streakFrom, streakTo),
    getSpecialDatesForRange(streakFrom, streakTo),
  ]);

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
  // wind/rain reading; then dead calm (under 5 km/h, rarer still); then a
  // special date's own scenario-specific line (e.g. Christmas Day's rainy-day
  // quip), if it has one for today's scenario. A bad day that only just
  // missed comes next, ahead of everything else a bad day could say (dead calm
  // included), so a close call is always called one. Then a multi-day good
  // streak (a bigger surprise than today alone being extra good). After that,
  // a good day that ends a run of 7+ bad ones gets a drought-over line; a bad
  // day gets, in order, a line about the good run it just ended, the bad run
  // it extends (7+ days), or tomorrow looking good. Then a day that clears
  // the good-day bar by a wide margin; a good weekend day or Monday;
  // otherwise the standard scenario quip.
  const closeCall = isGood ? null : pickCloseCallQuip(effectiveWeather, rules);
  return (
    special?.quip_override ??
    pickSeverityQuip({ ...effectiveWeather, windDirection: liveWeather.windDirection }) ??
    (closeCall ? null : pickDeadCalmQuip(effectiveWeather.windSpeed)) ??
    (special ? getSpecialDayQuip(special, effectiveWeather, rules) : null) ??
    closeCall ??
    pickStreakQuip(streak) ??
    (isGood
      ? (weatherIsGood ? pickDroughtOverQuip(priorBadRun) : null)
      : pickStreakBrokenQuip(priorStreak, tempMet, windMet, rainMet, dayOfWeek === 6) ??
        pickDroughtQuip(priorBadRun + 1) ??
        pickTomorrowQuip(tomorrowLooksGood, (dayOfWeek + 1) % 7)) ??
    (isGreatDay(effectiveWeather, rules.minTemp) ? pickGreatDayQuip() : null) ??
    (isGood && weatherIsGood ? pickDayOfWeekGoodQuip(dayOfWeek) : null) ??
    pickQuip(getScenario(tempMet, windMet, rainMet), {
      windDirection: liveWeather.windDirection,
      month: Number(today.slice(5, 7)),
      dayOfWeek,
    })
  );
}
