import { describe, it, expect, vi, beforeEach } from "vitest";

let held = false;
let failing = false;
vi.mock("@vercel/kv", () => ({
  kv: {
    set: vi.fn(async (_k: string, _v: string, opts: { nx?: boolean }) => {
      if (failing) throw new Error("KV down");
      if (opts.nx && held) return null;
      held = true;
      return "OK";
    }),
  },
}));

const { claimVoteRefresh } = await import("../vote-refresh");

beforeEach(() => {
  held = false;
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
  });
});
