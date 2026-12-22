import { describe, it, expect, vi, beforeEach } from "vitest";

const counts = new Map<string, number>();
vi.mock("@vercel/kv", () => ({
  kv: {
    incr: async (k: string) => {
      counts.set(k, (counts.get(k) ?? 0) + 1);
      return counts.get(k);
    },
    expire: async () => 1,
  },
}));

const { allowVoteFrom, VOTES_PER_ADDRESS_PER_HOUR } = await import("../vote-rate-limit");

beforeEach(() => counts.clear());

describe("allowVoteFrom", () => {
  it("stops an address at the limit, counting votes and reasons separately", async () => {
    for (let i = 0; i < VOTES_PER_ADDRESS_PER_HOUR; i++) {
      expect(await allowVoteFrom("1.2.3.4", "reason")).toBe(true);
    }
    expect(await allowVoteFrom("1.2.3.4", "reason")).toBe(false);
    expect(await allowVoteFrom("1.2.3.4")).toBe(true);
    expect(await allowVoteFrom("5.6.7.8", "reason")).toBe(true);
  });
});
