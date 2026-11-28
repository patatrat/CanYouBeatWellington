// The daily fediverse post's text. Pure, so it can be unit tested; the
// daily cron decides whether to post at all (see shouldPostToday()).
//
// Two kinds of day post:
// - a good day (weather or special-date override), as it always has;
// - the first day of a season (a season-start-* special date), good or bad,
//   leading with that season's quip for today's weather.
// A season start that's also a good day gets one post with both.

import { getThresholds } from "@/utils/rulesStorage";
import {
  getSpecialDayQuip,
  isQuipOnlySpecialDate,
  type ActiveSpecialDate,
} from "@/lib/special-dates-logic";

export const SITE_URL = "https://canyoubeatwellington.nz";
export const DAILY_HASHTAGS = ["Wellington", "CYBW", "YCBWOAGD"];

const SEASON_EMOJI: Record<string, string> = {
  "season-start-autumn": "🍂",
  "season-start-late-autumn": "🍁",
  "season-start-winter": "❄️",
  "season-start-spring-1": "🌱",
  "season-start-shitsville": "💩",
  "season-start-spring-2": "🌸",
};

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export interface DailyWeather {
  temperature: number;
  windSpeed: number;
  rain: number;
}

// The season start active today, if any. Looked for among all of today's
// special dates, not just the primary one, since another occasion on the
// same day outranks it for the home page.
export const findSeasonStart = (dates: ActiveSpecialDate[]): ActiveSpecialDate | null =>
  dates.find(isQuipOnlySpecialDate) ?? null;

export const shouldPostToday = (isGood: boolean, seasonStart: ActiveSpecialDate | null): boolean =>
  isGood || seasonStart !== null;

export function buildDailyPostHtml(opts: {
  date: string;
  weather: DailyWeather;
  isGood: boolean;
  // Today's primary special date, for its title line (not for season starts).
  special: ActiveSpecialDate | null;
  seasonStart: ActiveSpecialDate | null;
}): string {
  const { date, weather, isGood, special, seasonStart } = opts;
  const parts: string[] = [];

  if (seasonStart) {
    const emoji = SEASON_EMOJI[seasonStart.slug] ?? "📅";
    parts.push(`<p>${emoji} ${escapeHtml(seasonStart.title)}</p>`);
    const quip = getSpecialDayQuip(seasonStart, weather, getThresholds(date));
    if (quip) parts.push(`<p>${escapeHtml(quip)}</p>`);
    if (isGood) parts.push(`<p>You can&#39;t beat Wellington on a good day! And today is a good day!</p>`);
  } else {
    parts.push(`<p>You can&#39;t beat Wellington on a good day! And today is a good day!</p>`);
  }

  if (special && !isQuipOnlySpecialDate(special)) {
    parts.push(`<p>${escapeHtml(special.title)}${special.outcome_note ? ` — ${escapeHtml(special.outcome_note)}` : ""}</p>`);
  }

  parts.push(
    `<p>🌡️ ${weather.temperature.toFixed(1)}°C  ` +
      `💨 ${weather.windSpeed.toFixed(1)} km/h  ` +
      `🌧️ ${weather.rain.toFixed(1)} mm rain</p>`,
    `<p><a href="${SITE_URL}">${SITE_URL}</a></p>`,
    `<p>${DAILY_HASHTAGS.map((t) => `#${t}`).join(" ")}</p>`,
  );
  return parts.join("");
}
