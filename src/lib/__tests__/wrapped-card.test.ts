import { describe, it, expect, vi, beforeEach } from "vitest";

const store = new Map<string, unknown>();
let failing = false;
vi.mock("@vercel/kv", () => ({
  kv: {
    set: vi.fn(async (k: string, v: unknown) => {
      if (failing) throw new Error("KV down");
      store.set(k, v);
    }),
    get: vi.fn(async (k: string) => store.get(k) ?? null),
  },
}));

const { buildWrappedCard, isWrappedCardId, saveWrappedCard, wrappedCardAlt, wrappedCardId } = await import("../wrapped-card");
const { GET } = await import("@/app/og/wrapped/[id]/route");

const day = (date: string, temperature: number, wind_speed: number, rain: number) => ({
  date, temperature, wind_speed, rain, agree_count: 0, disagree_count: 0,
});
const records = [day("2026-01-01", 22, 10, 0), day("2026-01-02", 22, 40, 0), day("2026-01-04", 12, 40, 5)];
const card = buildWrappedCard(2026, records, "2026-01-04", true);
const get = (id: string) => GET(new Request(`https://x.test/og/wrapped/${id}`), { params: Promise.resolve({ id }) });

beforeEach(() => {
  store.clear();
  failing = false;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("Wrapped share picture", () => {
  it("records each day of the year as good, bad by degree, or blank", () => {
    expect(card).toMatchObject({ goodDays: 1, recordedDays: 3 });
    expect(card.days).toHaveLength(365);
    expect(card.days.slice(0, 5)).toBe("g1-3-");
    expect(buildWrappedCard(2024, [], "2026-01-04", false).days).toHaveLength(366);
  });

  it("gets a new address only when the days change", () => {
    const id = wrappedCardId(card);
    expect(isWrappedCardId(id)).toBe(true);
    expect(wrappedCardId(buildWrappedCard(2026, records, "2026-01-05", true))).toBe(id);
    expect(wrappedCardId(buildWrappedCard(2026, [...records, day("2026-01-05", 22, 10, 0)], "2026-01-05", true))).not.toBe(id);
  });

  it("describes the picture in words", () => {
    expect(wrappedCardAlt(card)).toBe(
      "Wellington Wrapped 2026: 1 good day out of 3 so far, with a square for every day of the year.",
    );
  });

  it("draws only saved pictures", async () => {
    const res = await get((await saveWrappedCard(card))!);
    expect(res.status).toBe(200);
    const png = Buffer.from(await res.arrayBuffer());
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    expect((await get("2026-0123456789ab")).status).toBe(404);
    expect((await get("2026")).status).toBe(404);
  });

  it("falls back to the photo when storage is down", async () => {
    failing = true;
    expect(await saveWrappedCard(card)).toBeNull();
  });
});
