import { describe, it, expect } from "vitest";
import { canViewWrapped, isWrappedReleased, viewableWrappedYears, wrappedReleaseDate } from "../wrapped-release";

const prod = { VERCEL_ENV: "production" };

describe("Wrapped release rules", () => {
  it("every year up to 2026 launches on 19 Dec 2026; later years on their own 31 Dec", () => {
    expect(wrappedReleaseDate(2020)).toBe("2026-12-19");
    expect(wrappedReleaseDate(2026)).toBe("2026-12-19");
    expect(wrappedReleaseDate(2027)).toBe("2027-12-31");
  });

  it("is hidden on production until the release date, then live", () => {
    expect(canViewWrapped(2023, "2026-12-18", prod)).toBe(false);
    expect(canViewWrapped(2026, "2026-12-18", prod)).toBe(false);
    expect(canViewWrapped(2023, "2026-12-19", prod)).toBe(true);
    expect(canViewWrapped(2026, "2026-12-19", prod)).toBe(true);
    expect(canViewWrapped(2027, "2027-12-30", prod)).toBe(false);
    expect(canViewWrapped(2027, "2027-12-31", prod)).toBe(true);
    expect(canViewWrapped(2027, "2027-06-01", prod)).toBe(false);
  });

  it("shows drafts everywhere except production", () => {
    expect(canViewWrapped(2026, "2026-12-06", { VERCEL_ENV: "preview" })).toBe(true);
    expect(canViewWrapped(2026, "2026-12-06", {})).toBe(true);
  });

  it("WRAPPED_RELEASED_YEARS forces a year live early", () => {
    expect(isWrappedReleased(2026, "2026-12-06", { WRAPPED_RELEASED_YEARS: "2025, 2026" })).toBe(true);
    expect(isWrappedReleased(2024, "2026-12-06", { WRAPPED_RELEASED_YEARS: "2025, 2026" })).toBe(false);
  });

  it("lists the years a visitor can open", () => {
    expect(viewableWrappedYears("2026-12-06", prod)).toEqual([]);
    expect(viewableWrappedYears("2027-01-15", prod)).toEqual([2020, 2021, 2022, 2023, 2024, 2025, 2026]);
    expect(viewableWrappedYears("2026-12-06", { VERCEL_ENV: "preview" })).toEqual([2020, 2021, 2022, 2023, 2024, 2025, 2026]);
  });
});
