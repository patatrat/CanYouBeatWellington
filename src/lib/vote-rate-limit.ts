// A per-address cap on votes. Each browser gets one vote a day through its
// token, but a script can mint new tokens freely, and every vote is a Neon
// write. High enough for phones, since a mobile network can put many customers
// behind one address, and a news story sends a lot of them. A flood stops here
// after a couple of KV commands instead of reaching the database.

import { createHash } from "node:crypto";
import { kv } from "@vercel/kv";

export const VOTES_PER_ADDRESS_PER_HOUR = 200;

// Votes and disagree reasons are counted separately, so answering the
// follow-up question never uses up someone's votes.
export type RateLimited = "vote" | "reason";

// The client's address as Vercel reports it.
export function clientAddress(headers: Headers): string | null {
  return headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
}

// Keyed by a hash, so KV never holds raw IP addresses. Lets the vote
// through if there's no address or KV is down.
export async function allowVoteFrom(address: string | null, kind: RateLimited = "vote"): Promise<boolean> {
  if (!address) return true;
  const key = `cybw:${kind}-rate:${createHash("sha256").update(address).digest("hex").slice(0, 32)}`;
  try {
    const count = await kv.incr(key);
    if (count === 1) await kv.expire(key, 60 * 60);
    return count <= VOTES_PER_ADDRESS_PER_HOUR;
  } catch (err) {
    console.error("Vote rate limit check failed, allowing:", err);
    return true;
  }
}
