import { describe, it, expect, vi, beforeEach } from "vitest";

const held = new Set<string>();
let failing = false;
vi.mock("@vercel/kv", () => ({
  kv: {
    set: vi.fn(async (k: string, _v: string, opts: { nx?: boolean }) => {
      if (failing) throw new Error("KV down");
      if (opts.nx && held.has(k)) return null;
      held.add(k);
      return "OK";
    }),
  },
}));

const { claimNewDayRefresh, claimVoteRefresh } = await import("../vote-refresh");

beforeEach(() => {
  held.clear();
  failing = false;
});

describe("vote refresh throttle", () => {
  it("lets the first vote in a window refresh, and not the next ones", async () => {
    expect(await claimVoteRefresh()).toBe(true);
    expect(await claimVoteRefresh()).toBe(false);
    expect(await claimVoteRefresh()).toBe(false);
  });

  it("refreshes anyway if KV is unavailable", async () => {
    failing = true;
    expect(await claimVoteRefresh()).toBe(true);
    expect(await claimNewDayRefresh("2026-12-30")).toBe(true);
  });

  it("refreshes for a new day once per day, whatever votes have done", async () => {
    await claimVoteRefresh();
    expect(await claimNewDayRefresh("2026-12-30")).toBe(true);
    expect(await claimNewDayRefresh("2026-12-30")).toBe(false);
    expect(await claimNewDayRefresh("2026-12-31")).toBe(true);
  });
});
