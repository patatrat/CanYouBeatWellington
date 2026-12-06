// Totals for the History page's season and monthly charts, worked out on the
// server so the page ships a dozen numbers to the browser instead of every
// day on record. Pure, so it's unit tested.

import { getSeasonLabel, getThresholds } from "./rulesStorage";
import type { HistoryDay } from "@/types/db";

// Calendar order. Every label getSeasonLabel() can return must be here, or
// that season's days silently drop out of the chart.
const SEASON_ORDER = ["Summer", "Autumn", "Late Autumn", "Winter", "Spring 1", "Shitsville", "Spring 2"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface SeasonDatum {
  name: string;
  pct: number;
  good: number;
  total: number;
}

export interface MonthDatum {
  month: string;
  season: string;
  pct: number;
  good: number;
  total: number;
}

const isGood = (r: HistoryDay) => {
  const { minTemp, maxWind, maxRain } = getThresholds(r.date);
  return r.temperature >= minTemp && r.wind_speed < maxWind && r.rain <= maxRain;
};

export function seasonBreakdown(days: HistoryDay[]): SeasonDatum[] {
  const acc: Record<string, { good: number; total: number }> = {};
  for (const r of days) {
    const season = getSeasonLabel(r.date);
    acc[season] ??= { good: 0, total: 0 };
    acc[season].total++;
    if (isGood(r)) acc[season].good++;
  }
  return SEASON_ORDER.filter((s) => acc[s]).map((s) => ({
    name: s,
    pct: Math.round((acc[s].good / acc[s].total) * 100),
    good: acc[s].good,
    total: acc[s].total,
  }));
}

export function monthlyAverages(days: HistoryDay[]): MonthDatum[] {
  const months = Array.from({ length: 12 }, () => ({ good: 0, total: 0 }));
  for (const r of days) {
    // Read the month from the date string so no timezone can shift a day.
    const m = Number(r.date.slice(5, 7)) - 1;
    months[m].total++;
    if (isGood(r)) months[m].good++;
  }
  return months.map((m, i) => ({
    month: MONTHS[i],
    season: getSeasonLabel(`2001-${String(i + 1).padStart(2, "0")}-01`),
    pct: m.total > 0 ? Math.round((m.good / m.total) * 100) : 0,
    good: m.good,
    total: m.total,
  }));
}

export const bestSeason = (data: SeasonDatum[]) =>
  data.reduce<SeasonDatum | null>((top, d) => (!top || d.pct > top.pct ? d : top), null);

export const bestMonth = (data: MonthDatum[]) =>
  data.reduce<MonthDatum | null>((top, d) => (d.total && (!top || d.pct > top.pct) ? d : top), null);
