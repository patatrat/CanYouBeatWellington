import { describe, it, expect } from "vitest";
import { bestMonth, bestSeason, monthlyAverages, seasonBreakdown } from "../historyCharts";
import type { HistoryDay } from "@/types/db";

const day = (date: string, good: boolean): HistoryDay => ({
  date,
  // January rules: 19°C, wind < 30, rain ≤ 0.1. July: 13°C.
  temperature: good ? 25 : 5,
  wind_speed: 10,
  rain: 0,
  agree_count: 0,
  disagree_count: 0,
});

const days = [day("2026-01-10", true), day("2026-01-11", false), day("2026-07-01", true), day("2026-07-02", true)];

describe("History chart totals", () => {
  it("totals good days by season, in calendar order", () => {
    expect(seasonBreakdown(days)).toEqual([
      { name: "Summer", pct: 50, good: 1, total: 2 },
      { name: "Winter", pct: 100, good: 2, total: 2 },
    ]);
    expect(bestSeason(seasonBreakdown(days))?.name).toBe("Winter");
  });

  it("totals good days by month, with empty months at zero", () => {
    const months = monthlyAverages(days);
    expect(months).toHaveLength(12);
    expect(months[0]).toMatchObject({ month: "Jan", season: "Summer", pct: 50, good: 1, total: 2 });
    expect(months[1]).toMatchObject({ month: "Feb", pct: 0, total: 0 });
    expect(bestMonth(months)?.month).toBe("Jul");
  });
});
