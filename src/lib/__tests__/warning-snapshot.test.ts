import { describe, it, expect, vi, beforeEach } from "vitest";
import type { WeatherWarning } from "../weather-warnings";

const store = new Map<string, unknown>();
vi.mock("@vercel/kv", () => ({
  kv: {
    get: vi.fn(async (k: string) => store.get(k) ?? null),
    set: vi.fn(async (k: string, v: unknown) => void store.set(k, v)),
  },
}));
const live = vi.fn(async () => [] as WeatherWarning[]);
vi.mock("../weather-warnings", () => ({ getWellingtonWarnings: () => live() }));

const { feedSignature, inForce, warningIdsChanged, getCurrentWarnings, writeWarningSnapshot } = await import("../warning-snapshot");

const warning = (id: string, expires: string) => ({ id, expires }) as WeatherWarning;
const now = new Date("2026-12-06T12:00:00Z");

beforeEach(() => {
  store.clear();
  live.mockClear();
});

describe("warning snapshot", () => {
  it("fingerprints the feed regardless of order", () => {
    expect(feedSignature(["a", "b"])).toBe(feedSignature(["b", "a"]));
    expect(feedSignature(["a", "b"])).not.toBe(feedSignature(["a", "c"]));
  });

  it("spots a changed set of warnings, ignoring order", () => {
    const a = warning("a", "x"), b = warning("b", "x"), c = warning("c", "x");
    expect(warningIdsChanged([a, b], [b, a])).toBe(false);
    expect(warningIdsChanged([a, b], [a, c])).toBe(true);
    expect(warningIdsChanged([], [a])).toBe(true);
    expect(warningIdsChanged([a], [])).toBe(true);
  });

  it("drops warnings that have expired", () => {
    const ws = [warning("old", "2026-12-06T11:00:00Z"), warning("now", "2026-12-06T13:00:00Z")];
    expect(inForce(ws, now).map((w) => w.id)).toEqual(["now"]);
  });

  it("uses a recent snapshot without fetching live", async () => {
    await writeWarningSnapshot({
      feedSignature: "x",
      warnings: [warning("w1", "2026-12-07T00:00:00Z")],
      checkedAt: "2026-12-06T11:30:00Z",
    });
    expect((await getCurrentWarnings(now)).map((w) => w.id)).toEqual(["w1"]);
    expect(live).not.toHaveBeenCalled();
  });

  it("fetches live when the snapshot is stale or missing", async () => {
    await getCurrentWarnings(now);
    await writeWarningSnapshot({ feedSignature: "x", warnings: [], checkedAt: "2026-12-06T06:00:00Z" });
    await getCurrentWarnings(now);
    expect(live).toHaveBeenCalledTimes(2);
  });
});
