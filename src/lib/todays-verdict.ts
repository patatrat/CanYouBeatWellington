import { cache } from "react";
import {
  getTodaysRecord,
  fetchLiveWeather,
  isBeforeDailyUpdate,
  getTodaysNZTDate,
} from "@/lib/weather";
import { getActiveSpecialDates, pickPrimarySpecialDate, resolveVerdict } from "@/lib/special-dates";
import { getThresholds, getSeasonLabel, isGoodWeatherDay } from "@/utils/rulesStorage";
import type { VerdictCard } from "@/lib/verdict-card";

// Today's weather and verdict, as the home page shows them. Shared by the
// page and its share-picture tags; cache() means both use one set of queries
// per rebuild and can't disagree.
export const getTodaysVerdict = cache(async () => {
  const today = getTodaysNZTDate();
  const [todaysRecord, liveWeather, activeSpecialDates] = await Promise.all([
    getTodaysRecord(),
    fetchLiveWeather(),
    getActiveSpecialDates(today),
  ]);
  const special = pickPrimarySpecialDate(activeSpecialDates);

  // Until the daily cron runs, the page shows the live forecast.
  const showLive =
    liveWeather.timestamp === today && (todaysRecord === null || isBeforeDailyUpdate(today));

  // Once the cron has written today's row, that's the day's answer: it's what
  // was posted, and it doesn't change again until tomorrow's run. feels_like
  // and snowfall are nullable; 0 just means "no extra chill" / "no snow".
  const effectiveWeather =
    todaysRecord && !showLive
      ? {
          temperature: todaysRecord.temperature,
          windSpeed: todaysRecord.wind_speed,
          rain: todaysRecord.rain,
          feelsLike: todaysRecord.feels_like ?? 0,
          snowfall: todaysRecord.snowfall ?? 0,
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
  const tempMet = effectiveWeather.temperature >= rules.minTemp;
  const windMet = effectiveWeather.windSpeed < rules.maxWind;
  const rainMet = effectiveWeather.rain <= rules.maxRain;
  const weatherIsGood = isGoodWeatherDay(effectiveWeather, weatherDate);
  // A non-null verdict_override from an active special date wins over the
  // weather-computed verdict — e.g. a Wellington team winning can force a
  // good day regardless of temperature/wind/rain. The three stats still show
  // the real per-criterion facts unchanged either way.
  const isGood = resolveVerdict(weatherIsGood, special?.verdict_override ?? null);

  const card: VerdictCard = {
    date: today,
    isGood,
    season: seasonLabel,
    stats: [
      { label: "Temperature", value: `${effectiveWeather.temperature.toFixed(1)}°C`, meets: tempMet },
      { label: "Wind", value: `${effectiveWeather.windSpeed.toFixed(1)} km/h`, meets: windMet },
      { label: "Rain", value: `${(rainMet ? 0 : effectiveWeather.rain).toFixed(1)} mm`, meets: rainMet },
    ],
  };

  return {
    today, todaysRecord, liveWeather, special, showLive, effectiveWeather,
    rules, seasonLabel, tempMet, windMet, rainMet, weatherIsGood, isGood, card,
  };
});
