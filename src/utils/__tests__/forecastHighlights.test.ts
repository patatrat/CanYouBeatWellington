import { describe, it, expect } from "vitest";
import { badDayWords, forecastHighlightsByDate, pickForecastHighlightLine } from "../forecastHighlights";

const occ = (slug: string, date: string) => ({ slug, start_date: date, end_date: date });

describe("forecastHighlightsByDate", () => {
  it("marks Christmas and New Year, and ignores other special dates", () => {
    const highlights = forecastHighlightsByDate(
      [occ("christmas-day", "2026-12-25"), occ("boxing-day", "2026-12-26"), occ("new-years-eve", "2026-12-31")],
      ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-31"],
    );
    expect(Object.keys(highlights)).toEqual(["2026-12-25", "2026-12-31"]);
    expect(highlights["2026-12-25"]).toMatchObject({ icon: "🎁", name: "Christmas Day" });
    expect(highlights["2026-12-31"]).toMatchObject({ icon: "🎆", name: "New Year's Eve" });
  });

  it("leaves solemn holidays alone", () => {
    expect(forecastHighlightsByDate([occ("anzac-day", "2027-04-25")], ["2027-04-25"])).toEqual({});
  });
});

describe("badDayWords", () => {
  it("names what fails, in a readable list", () => {
    expect(badDayWords({ tempMet: false, windMet: true, rainMet: true })).toBe("cold");
    expect(badDayWords({ tempMet: true, windMet: false, rainMet: false })).toBe("windy and wet");
    expect(badDayWords({ tempMet: false, windMet: false, rainMet: false })).toBe("cold, windy and wet");
  });
});

describe("pickForecastHighlightLine", () => {
  const xmas = { slug: "christmas-day", icon: "🎁", name: "Christmas Day" };
  const allMet = { tempMet: true, windMet: true, rainMet: true };

  it("fills in the day's name and what fails", () => {
    for (let i = 0; i < 30; i++) {
      const bad = pickForecastHighlightLine(xmas, false, { tempMet: true, windMet: false, rainMet: false });
      expect(bad).toContain("Christmas Day");
      expect(bad).toContain("windy and wet");
      expect(bad).not.toMatch(/[{}]/);
      const good = pickForecastHighlightLine(xmas, true, allMet);
      expect(good).toContain("Christmas Day");
      expect(good).not.toMatch(/[{}]/);
    }
  });
});
