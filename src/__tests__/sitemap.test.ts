import { afterEach, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const pathsOn = (time: string) => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("WRAPPED_RELEASED_YEARS", "");
  vi.useFakeTimers();
  vi.setSystemTime(new Date(time));
  return sitemap().map(({ url }) => new URL(url).pathname);
};

describe("sitemap", () => {
  it("lists the main pages and every released Wrapped year", () => {
    expect(pathsOn("2026-12-24T00:00:00Z")).toEqual([
      "/", "/about", "/history", "/seasons", "/embed",
      ...[2020, 2021, 2022, 2023, 2024, 2025, 2026].map((y) => `/wrapped/${y}`),
    ]);
  });

  it("adds the next year only from its release on 31 December, NZ time", () => {
    expect(pathsOn("2027-12-30T10:59:00Z")).not.toContain("/wrapped/2027");
    expect(pathsOn("2027-12-30T11:01:00Z")).toContain("/wrapped/2027");
  });
});
