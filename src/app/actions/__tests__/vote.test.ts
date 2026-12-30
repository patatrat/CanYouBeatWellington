import { describe, it, expect, vi, beforeEach } from "vitest";

const revalidatePath = vi.fn();
const castVote = vi.fn(async () => ({ alreadyVoted: false }));
const claimNewDayRefresh = vi.fn(async () => true);
const allowVoteFrom = vi.fn(async () => true);
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/votes", () => ({ castVote }));
vi.mock("@/lib/vote-reasons", () => ({ recordDisagreeReason: vi.fn() }));
vi.mock("@/lib/vote-refresh", () => ({ claimNewDayRefresh, claimVoteRefresh: async () => false }));
vi.mock("@/lib/vote-rate-limit", () => ({ allowVoteFrom, clientAddress: () => null }));
vi.mock("@/lib/weather", () => ({ getTodaysNZTDate: () => "2027-01-01" }));

const { castVoteAction } = await import("../vote");
const TOKEN = "00000000-0000-4000-8000-000000000000";

beforeEach(() => vi.clearAllMocks());

describe("castVoteAction", () => {
  it("counts a vote for today", async () => {
    expect(await castVoteAction("2027-01-01", "agree", TOKEN)).toEqual({ alreadyVoted: false });
    expect(castVote).toHaveBeenCalledWith("2027-01-01", "agree", TOKEN);
    expect(claimNewDayRefresh).not.toHaveBeenCalled();
  });

  it("refreshes the page instead of counting a vote from yesterday's", async () => {
    expect(await castVoteAction("2026-12-31", "agree", TOKEN)).toEqual({ alreadyVoted: false, newDay: true });
    expect(castVote).not.toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });

  it("doesn't refresh again once the day's refresh is used", async () => {
    claimNewDayRefresh.mockResolvedValueOnce(false);
    expect((await castVoteAction("2026-12-31", "agree", TOKEN)).newDay).toBe(true);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses future and malformed dates, and addresses over the limit", async () => {
    for (const date of ["2027-01-02", "", "2026", "1; drop table", null as unknown as string]) {
      await expect(castVoteAction(date, "agree", TOKEN)).rejects.toThrow("only be cast for today");
    }
    allowVoteFrom.mockResolvedValueOnce(false);
    await expect(castVoteAction("2026-12-31", "agree", TOKEN)).rejects.toThrow("Too many votes");
    expect(castVote).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
