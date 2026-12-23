import { describe, it, expect, vi, beforeEach } from "vitest";

const store = new Map<string, unknown>();
let failing = false;
vi.mock("@vercel/kv", () => ({
  kv: {
    set: vi.fn(async (k: string, v: unknown) => {
      if (failing) throw new Error("KV down");
      store.set(k, v);
      return "OK";
    }),
    get: vi.fn(async (k: string) => {
      if (failing) throw new Error("KV down");
      return store.get(k) ?? null;
    }),
  },
}));

const { cardAlt, cardId, isCardId, saveCard } = await import("../verdict-card");
const { GET } = await import("@/app/og/[id]/route");

const good = {
  date: "2026-12-23",
  isGood: true,
  season: "Spring 2",
  stats: [
    { label: "Temperature", value: "19.4°C", meets: true },
    { label: "Wind", value: "17.2 km/h", meets: true },
    { label: "Rain", value: "0.0 mm", meets: true },
  ],
};
const get = (id: string) => GET(new Request(`https://x.test/og/${id}`), { params: Promise.resolve({ id }) });

beforeEach(() => {
  store.clear();
  failing = false;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("share picture ids", () => {
  it("is dated and the same for the same verdict", () => {
    expect(cardId(good)).toMatch(/^2026-12-23-[0-9a-f]{12}$/);
    expect(cardId({ ...good })).toBe(cardId(good));
    expect(isCardId(cardId(good))).toBe(true);
  });

  it("changes when the verdict, a figure or the day changes", () => {
    const ids = [
      good,
      { ...good, isGood: false },
      { ...good, date: "2026-12-24" },
      { ...good, stats: [{ ...good.stats[0], value: "19.5°C" }, ...good.stats.slice(1)] },
    ].map(cardId);
    expect(new Set(ids).size).toBe(4);
  });

  it("describes the picture in words", () => {
    expect(cardAlt(good)).toBe(
      "Can you beat Wellington today? No. Wednesday 23 December 2026: temperature 19.4°C, wind 17.2 km/h, rain 0.0 mm.",
    );
  });
});

describe("GET /og/[id]", () => {
  it("draws a saved verdict as a long-cached 1200x630 PNG", async () => {
    const res = await get((await saveCard(good))!);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toContain("s-maxage=31536000");
    const png = Buffer.from(await res.arrayBuffer());
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  });

  it("keeps an earlier verdict after a newer one is saved", async () => {
    const earlier = (await saveCard(good))!;
    await saveCard({ ...good, isGood: false });
    expect(store.get(`cybw:og:${earlier}`)).toEqual(good);
  });

  it("refuses ids nobody saved, and malformed ones, without caching", async () => {
    for (const id of ["2026-12-23-0123456789ab", "NO", "2026-12-23"]) {
      const res = await get(id);
      expect(res.status).toBe(404);
      expect(res.headers.get("cache-control")).toBeNull();
    }
  });

  it("falls back to no picture id, and a 503, when storage is down", async () => {
    failing = true;
    expect(await saveCard(good)).toBeNull();
    expect((await get(cardId(good))).status).toBe(503);
  });
});
