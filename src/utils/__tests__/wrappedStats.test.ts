import { describe, it, expect } from 'vitest';
import { computeWrapped, isPlaceholderRecord } from '../wrappedStats';
import type { DailyWeatherRecord } from '@/types/db';

// Summer (Jan–Mar) rules: temp >= 19, wind < 30, rain <= 0.1.
const GOOD = { temperature: 22, wind_speed: 10, rain: 0 };
const BAD = { temperature: 15, wind_speed: 45, rain: 6 };

const rec = (date: string, weather: Partial<DailyWeatherRecord>, votes: [number, number] = [0, 0]): DailyWeatherRecord => ({
  date,
  temperature: 0,
  wind_speed: 0,
  rain: 0,
  feels_like: null,
  wind_direction: null,
  feels_like_max: null,
  snowfall: null,
  sunniness: null,
  agree_count: votes[0],
  disagree_count: votes[1],
  created_at: '',
  ...weather,
});


describe('computeWrapped', () => {
  const records = [
    rec('2026-01-01', GOOD, [3, 1]),
    rec('2026-01-02', GOOD, [2, 0]),
    rec('2026-01-03', GOOD),
    rec('2026-01-04', BAD, [1, 3]),
    // 2026-01-05 missing entirely
    rec('2026-01-06', BAD),
    rec('2026-01-07', { temperature: 0, wind_speed: 0, rain: 0 }), // zeroed placeholder
    rec('2026-01-08', BAD),
    rec('2025-12-31', GOOD), // outside the year, ignored
  ];

  it('counts good/bad days and treats placeholders and gaps as missing', () => {
    const s = computeWrapped(2026, records, '2026-01-08');
    expect(s.isPartialYear).toBe(true);
    expect(s.daysElapsed).toBe(8);
    expect(s.recordedDays).toBe(6);
    expect(s.missingDates).toEqual(['2026-01-05', '2026-01-07']);
    expect(s.goodDays).toBe(3);
    expect(s.badDays).toBe(3);
  });

  it('finds the longest run of rainy days', () => {
    const s = computeWrapped(2026, records, '2026-01-08');
    // BAD days have rain; 01-04 is cut off from 01-06 by the missing 01-05,
    // and 01-07 is a placeholder, so no run is longer than one day.
    expect(s.longestRainStreak?.length).toBe(1);
    const wet = computeWrapped(2026, [
      rec('2026-03-01', BAD), rec('2026-03-02', { ...BAD, rain: 0.2 }), rec('2026-03-03', BAD), rec('2026-03-04', GOOD),
    ], '2026-12-31');
    expect(wet.longestRainStreak).toEqual({ length: 3, start: '2026-03-01', end: '2026-03-03' });
  });

  it('finds the day closest to the yearly averages on all three measures', () => {
    const s = computeWrapped(2026, [
      rec('2026-03-01', { temperature: 10, wind_speed: 10, rain: 0 }),
      rec('2026-03-02', { temperature: 30, wind_speed: 50, rain: 20 }),
      rec('2026-03-03', { temperature: 20, wind_speed: 30, rain: 10 }), // exactly the mean
      rec('2026-03-04', { temperature: 20, wind_speed: 10, rain: 10 }), // average temp and rain only
    ], '2026-12-31');
    expect(s.averages).toEqual({ temperature: 20, windSpeed: 25, rain: 10 });
    expect(s.mostAverageDay?.date).toBe('2026-03-03');
    expect(s.mostAverageDay?.good).toBe(false);
  });

  it('has no most average day without data', () => {
    const s = computeWrapped(2026, [], '2026-12-31');
    expect(s.averages).toBeNull();
    expect(s.mostAverageDay).toBeNull();
  });

  it('judges days on the weather alone, ignoring special-date overrides', () => {
    // Bad weather stays bad even on a day the site forced good (e.g. a Hurricanes win).
    const s = computeWrapped(2026, [rec('2026-01-01', BAD)], '2026-12-31');
    expect(s.goodDays).toBe(0);
  });

  it('breaks streaks across missing days', () => {
    const s = computeWrapped(2026, records, '2026-01-08');
    expect(s.longestGoodStreak).toEqual({ length: 3, start: '2026-01-01', end: '2026-01-03' });
    // 01-04 bad, 01-05 missing, 01-06 bad: the gap stops the run at 1.
    expect(s.longestBadStreak?.length).toBe(1);
  });

  it('compares disagreement on good vs bad days', () => {
    const s = computeWrapped(2026, records, '2026-01-08');
    expect(s.votes.agree).toBe(6);
    expect(s.votes.disagree).toBe(4);
    expect(s.votes.firstVoteDate).toBe('2026-01-01');
    expect(s.votes.onGoodDays.disagreeRate).toBeCloseTo(1 / 6);
    expect(s.votes.onBadDays.disagreeRate).toBeCloseTo(3 / 4);
  });

  it('bins wind speeds with the lower bound inclusive', () => {
    const s = computeWrapped(2026, [
      rec('2026-01-01', { ...GOOD, wind_speed: 9.99 }),
      rec('2026-01-02', { ...GOOD, wind_speed: 10 }),
      rec('2026-01-03', { ...GOOD, wind_speed: 30 }),
      rec('2026-01-04', { ...GOOD, wind_speed: 72 }),
    ], '2026-12-31');
    expect(s.windBins.map((b) => b.count)).toEqual([1, 1, 0, 1, 1]);
  });

  it('ranks seasons by share of good days and finds the extremes', () => {
    const s = computeWrapped(2026, [
      rec('2026-01-10', GOOD),
      rec('2026-07-10', { temperature: 14, wind_speed: 5, rain: 0 }), // good Winter day
      rec('2026-07-11', { temperature: 14, wind_speed: 5, rain: 0 }),
      rec('2026-07-12', { temperature: 9, wind_speed: 50, rain: 22, snowfall: 0.7 }),
    ], '2026-12-31');
    expect(s.isPartialYear).toBe(false);
    // Summer 1 of 1 (100%) beats Winter 2 of 3 (67%) despite fewer good days.
    expect(s.seasons.map((x) => x.label)).toEqual(['Summer', 'Winter']);
    expect(s.rainiestDay).toEqual({ date: '2026-07-12', rain: 22 });
    expect(s.snowDays).toEqual([{ date: '2026-07-12', snowfall: 0.7 }]);
    expect(s.rainDays).toBe(1);
    expect(s.hottestDay).toEqual({ date: '2026-01-10', temperature: 22 });
    expect(s.coldestDay).toEqual({ date: '2026-07-12', temperature: 9 });
    expect(s.windiestDay).toEqual({ date: '2026-07-12', windSpeed: 50 });
    expect(s.stillestDay).toEqual({ date: '2026-07-10', windSpeed: 5 });
  });
});

describe('vote insights', () => {
  // Winter (Jul–Aug) rules: temp >= 13, wind < 30, rain <= 0.1.
  const COLD_CALM_DRY = { temperature: 11, wind_speed: 10, rain: 0 };
  const WINDY_WET = { temperature: 11, wind_speed: 50, rain: 8 };
  const WINTER_GOOD = { temperature: 15, wind_speed: 10, rain: 0 };
  const records = [
    rec('2026-07-01', COLD_CALM_DRY, [6, 6]), // 50% disagree
    rec('2026-07-02', COLD_CALM_DRY, [2, 1]), // below the per-day floor
    rec('2026-07-03', WINDY_WET, [12, 0]),
    rec('2026-07-04', WINTER_GOOD, [9, 1]),
    rec('2026-07-05', WINTER_GOOD, [1, 0]),
  ];
  const s = computeWrapped(2026, records, '2026-12-31');

  it('groups votes by why a day failed, most disputed first', () => {
    expect(s.votes.byReason.map((g) => g.reason)).toEqual(['cold', 'good', 'wind', 'rain']);
    const cold = s.votes.byReason[0];
    expect(cold.days).toBe(2);
    expect(cold.disagreeRate).toBeCloseTo(7 / 15);
    // A windy, wet day counts under both reasons.
    expect(s.votes.byReason.find((g) => g.reason === 'wind')?.days).toBe(1);
    expect(s.votes.byReason.find((g) => g.reason === 'rain')?.days).toBe(1);
  });

  it('drops reason groups below the vote floor', () => {
    const thin = computeWrapped(2026, [rec('2026-07-01', COLD_CALM_DRY, [3, 3])], '2026-12-31');
    expect(thin.votes.byReason).toEqual([]);
  });

  it('picks the most contested, most unanimous and busiest days', () => {
    expect(s.votes.mostContested?.date).toBe('2026-07-01');
    // 07-03 (12-0) beats 07-05 (1-0), which is under the per-day floor.
    expect(s.votes.mostUnanimous?.date).toBe('2026-07-03');
    expect(s.votes.busiest?.date).toBe('2026-07-01');
  });
});

describe('isPlaceholderRecord', () => {
  it('only flags rows that are zero on all three measures', () => {
    expect(isPlaceholderRecord({ temperature: 0, wind_speed: 0, rain: 0 })).toBe(true);
    expect(isPlaceholderRecord({ temperature: 0, wind_speed: 12, rain: 0 })).toBe(false);
  });
});

describe('feels-like extremes and wind rose', () => {
  const days = [
    rec('2026-07-01', { temperature: 10, wind_speed: 40, rain: 0, feels_like: -2, feels_like_max: 8, wind_direction: 180 }),
    rec('2026-07-02', { temperature: 12, wind_speed: 10, rain: 0, feels_like: 6, feels_like_max: 14, wind_direction: 350 }),
    rec('2026-07-03', { temperature: 14, wind_speed: 35, rain: 0, feels_like: 4, feels_like_max: 18, wind_direction: 10 }),
  ];

  it('finds the coldest and hottest it felt', () => {
    const s = computeWrapped(2026, days, '2026-12-31');
    expect(s.coldestFelt).toEqual({ date: '2026-07-01', feelsLike: -2 });
    expect(s.hottestFelt).toEqual({ date: '2026-07-03', feelsLike: 18 });
  });

  it('counts days and windy days per compass point', () => {
    const rose = computeWrapped(2026, days, '2026-12-31').windRose!;
    expect(rose.find((r) => r.point === 'N')).toEqual({ point: 'N', days: 2, windyDays: 1 });
    expect(rose.find((r) => r.point === 'S')).toEqual({ point: 'S', days: 1, windyDays: 1 });
  });

  it('leaves the rose out when too few days have a direction', () => {
    const sparse = days.map((d, i) => (i ? { ...d, wind_direction: null } : d));
    expect(computeWrapped(2026, sparse, '2026-12-31').windRose).toBeNull();
  });
});
