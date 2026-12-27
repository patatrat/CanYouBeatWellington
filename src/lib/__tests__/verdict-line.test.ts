import { describe, it, expect, vi, beforeEach } from "vitest";
import { addDays, format, parseISO, subDays } from "date-fns";
import { getThresholds, isGoodWeatherDay } from "@/utils/rulesStorage";
import { CLOSE_CALL_QUIPS, DEAD_CALM_QUIPS } from "@/utils/quips";
import type { getTodaysVerdict } from "../todays-verdict";

type Day = { temperature: number; windSpeed: number; rain: number };
type Verdict = Awaited<ReturnType<typeof getTodaysVerdict>>;

const getHistoricalRecords = vi.fn();
// No special dates in the lookback.
vi.mock("../db", () => ({ sql: Object.assign(async () => [], { unsafe: (s: string) => s }) }));
vi.mock("../weather", () => ({ getHistoricalRecords }));
const { getVerdictLine } = await import("../verdict-line");

const TODAY = "2026-12-09"; // a Wednesday in Spring 2, which needs 18°C
const GOOD: Day = { temperature: 21, windSpeed: 12, rain: 0 };
const BAD: Day = { temperature: 12, windSpeed: 45, rain: 8 };

const iso = (d: Date) => format(d, "yyyy-MM-dd");

// before: the days leading up to today, oldest first.
const line = (weather: Day, { before = [BAD], tomorrow = BAD, special = null, isGood }: {
  before?: Day[]; tomorrow?: Day; special?: Partial<Verdict["special"]> | null; isGood?: boolean;
} = {}) => {
  getHistoricalRecords.mockResolvedValue(before.map((d, i) => ({
    date: iso(subDays(parseISO(TODAY), before.length - i)),
    temperature: d.temperature, wind_speed: d.windSpeed, rain: d.rain,
  })));
  const rules = getThresholds(TODAY);
  const weatherIsGood = isGoodWeatherDay(weather, TODAY);
  return getVerdictLine({
    today: TODAY, special, rules, weatherIsGood, isGood: isGood ?? weatherIsGood,
    effectiveWeather: { ...weather, feelsLike: 12, snowfall: 0 },
    liveWeather: { windDirection: 0, forecast: [{ ...tomorrow, date: iso(addDays(parseISO(TODAY), 1)) }] },
    tempMet: weather.temperature >= rules.minTemp,
    windMet: weather.windSpeed < rules.maxWind,
    rainMet: weather.rain <= rules.maxRain,
  } as unknown as Verdict);
};

// Most pools pick at random, so ask often enough to see past a lucky draw.
const lines = async (...args: Parameters<typeof line>) => {
  const seen = new Set<string>();
  for (let i = 0; i < 60; i++) seen.add(await line(...args));
  return [...seen];
};

const closeCallLines: string[] = Object.values(CLOSE_CALL_QUIPS).flat();

beforeEach(() => getHistoricalRecords.mockReset());

describe("getVerdictLine: close calls", () => {
  const closeCalls: [string, Day][] = [
    ["a bit too cold", { temperature: 17.4, windSpeed: 12, rain: 0 }],
    ["a bit too windy", { temperature: 20, windSpeed: 31.9, rain: 0 }],
    ["a bit of rain", { temperature: 20, windSpeed: 12, rain: 0.4 }],
    ["a bit too cold with a bit of rain", { temperature: 17.9, windSpeed: 21, rain: 0.2 }],
  ];
  const situations: [string, Parameters<typeof line>[1]][] = [
    ["on an ordinary day", {}],
    ["after a run of good days", { before: [GOOD, GOOD, GOOD] }],
    ["in a long run of bad days", { before: Array(16).fill(BAD) }],
    ["with a good day tomorrow", { tomorrow: GOOD }],
  ];

  describe.each(closeCalls)("%s", (_, weather) => {
    it.each(situations)("always says so %s", async (_, situation) => {
      for (const seen of await lines(weather, situation)) expect(closeCallLines).toContain(seen);
    });
  });

  it("beats dead calm", async () => {
    for (const seen of await lines({ temperature: 17.4, windSpeed: 3, rain: 0 })) expect(closeCallLines).toContain(seen);
  });

  it("gives way to a special date's own line", async () => {
    const special = { scenario_quips: { cold: "A chilly Christmas." } } as Partial<Verdict["special"]>;
    expect(await lines(closeCalls[0][1], { special })).toEqual(["A chilly Christmas."]);
  });

  it("isn't used when a special date makes it a good day", async () => {
    for (const seen of await lines(closeCalls[0][1], { isGood: true })) expect(closeCallLines).not.toContain(seen);
  });
});

describe("getVerdictLine: days that weren't close", () => {
  it.each<[string, Day]>([
    ["too cold", { temperature: 14, windSpeed: 12, rain: 0 }],
    ["too windy", { temperature: 20, windSpeed: 37, rain: 0 }],
    ["wet", { temperature: 20, windSpeed: 12, rain: 4 }],
  ])("never claims a %s day was", async (_, weather) => {
    for (const before of [[BAD], [GOOD, GOOD], Array(16).fill(BAD)]) {
      for (const seen of await lines(weather, { before })) expect(closeCallLines).not.toContain(seen);
    }
  });

  it("still calls dead calm", async () => {
    for (const seen of await lines({ temperature: 14, windSpeed: 3, rain: 0 })) expect(DEAD_CALM_QUIPS).toContain(seen);
  });
});
