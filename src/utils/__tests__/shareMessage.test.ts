import { describe, it, expect } from "vitest";
import { shareMessage, shareUrl, wrappedShareMessage, wrappedShareUrl } from "../shareMessage";

const stats = (temp: boolean, wind: boolean, rain: boolean) => [
  { label: "Temperature", value: "22.4°C", meets: temp },
  { label: "Wind", value: "17.2 km/h", meets: wind },
  { label: "Rain", value: rain ? "0.0 mm" : "3.1 mm", meets: rain },
];
const Q = "Can you beat Wellington today?";

describe("shareMessage", () => {
  it("gives the figures on a good day", () => {
    expect(shareMessage({ isGood: true, stats: stats(true, true, true) })).toBe(
      `${Q} NO. 22.4°C, 17.2 km/h wind and no rain.`,
    );
  });

  it("blames whatever failed on a bad day", () => {
    const bad = (...s: [boolean, boolean, boolean]) => shareMessage({ isGood: false, stats: stats(...s) });
    expect(bad(true, false, true)).toBe(`${Q} YES. Blame the wind.`);
    expect(bad(true, false, false)).toBe(`${Q} YES. Blame the wind and rain.`);
    expect(bad(false, false, false)).toBe(`${Q} YES. Blame the cold, wind and rain.`);
  });

  it("leaves the weather out when a special date overruled it", () => {
    expect(shareMessage({ isGood: true, stats: stats(true, false, true) })).toBe(`${Q} NO.`);
    expect(shareMessage({ isGood: false, stats: stats(true, true, true) })).toBe(`${Q} YES.`);
  });

  it("dates the link", () => {
    expect(shareUrl("https://x.test", "2026-12-23")).toBe("https://x.test/?d=2026-12-23");
  });
});

describe("Wrapped sharing", () => {
  it("counts the good days, so far for an unfinished year", () => {
    expect(wrappedShareMessage(2026, 93, true)).toBe("Wellington Wrapped 2026: you couldn't beat Wellington 93 times so far.");
    expect(wrappedShareMessage(2025, 1, false)).toBe("Wellington Wrapped 2025: you couldn't beat Wellington 1 time.");
  });

  it("links to that year", () => {
    expect(wrappedShareUrl("https://x.test", 2024)).toBe("https://x.test/wrapped/2024?s=share");
  });
});
