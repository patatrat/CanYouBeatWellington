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
  return claim(KEY, VOTE_REFRESH_WINDOW_SECONDS);
}

// The home page can still show yesterday for up to an hour after midnight.
// The first person to vote from it refreshes it for everyone, once per day:
// tabs left open keep trying all day, and by then the page is already right.
export async function claimNewDayRefresh(today: string): Promise<boolean> {
  return claim(`cybw:new-day-refresh:${today}`, 24 * 60 * 60);
}

async function claim(key: string, seconds: number): Promise<boolean> {
  try {
    return Boolean(await kv.set(key, "1", { nx: true, ex: seconds }));
  } catch {
    return true;
  }
}
