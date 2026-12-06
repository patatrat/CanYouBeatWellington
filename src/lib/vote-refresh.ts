import { kv } from "@vercel/kv";

// Each refresh after a vote re-renders the home page (~0.4s CPU). On a busy
// day (Reddit) that added up, so only the first new vote in each 10-minute
// window refreshes it for everyone. The voter always sees their own vote at
// once (VotingButtons counts it locally); other visitors' counts can lag
// after a burst until the next window's first vote or the hourly rebuild.
const KEY = "cybw:vote-refresh";
export const VOTE_REFRESH_WINDOW_SECONDS = 600;

// True for the first caller in each window. If KV is unavailable, refresh
// anyway, as before this throttle existed.
export async function claimVoteRefresh(): Promise<boolean> {
  try {
    return Boolean(await kv.set(KEY, "1", { nx: true, ex: VOTE_REFRESH_WINDOW_SECONDS }));
  } catch {
    return true;
  }
}
