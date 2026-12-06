// A daily tally of who sends what to the bot's inbox, kept so we can see
// whether junk comes from a few servers that Vercel's firewall could block
// before any function runs. Vercel keeps only an hour of logs on Hobby, so
// the counts live in KV: one hash per NZ day, field "host|type|outcome",
// kept 14 days. Read with GET /api/admin/inbox-stats.

import { kv } from "@vercel/kv";

export type InboxOutcome = "deleted-account" | "bad-signature" | "bad-json" | "ok" | "error";

const KEY_PREFIX = "cybw:ap:inbox-stats:";
const TTL_SECONDS = 14 * 24 * 60 * 60;

export const inboxStatsKey = (date: string) => `${KEY_PREFIX}${date}`;

// Host of the actor the body claims (unverified: it's for counting only),
// and the activity type. Both trimmed so junk can't make huge fields.
export function inboxStatField(activity: unknown, outcome: InboxOutcome): string {
  const a = (activity && typeof activity === "object" ? activity : {}) as Record<string, unknown>;
  const actor = typeof a.actor === "string" ? a.actor : (a.actor as { id?: unknown } | undefined)?.id;
  let host = "unknown";
  try {
    if (typeof actor === "string") host = new URL(actor).host.slice(0, 100);
  } catch {
    // Not a URL; leave as unknown.
  }
  const type = typeof a.type === "string" ? a.type.replace(/[^A-Za-z]/g, "").slice(0, 30) || "unknown" : "unknown";
  return `${host}|${type}|${outcome}`;
}

// Never throws: counting must not affect the inbox.
export async function countInbox(date: string, activity: unknown, outcome: InboxOutcome): Promise<void> {
  try {
    const key = inboxStatsKey(date);
    await kv.hincrby(key, inboxStatField(activity, outcome), 1);
    await kv.expire(key, TTL_SECONDS);
  } catch {
    // Ignore.
  }
}

export interface InboxStatRow {
  host: string;
  type: string;
  outcome: string;
  count: number;
}

// Merges daily hashes into rows, biggest first.
export function summariseInboxStats(days: (Record<string, number | string> | null)[]): InboxStatRow[] {
  const totals = new Map<string, number>();
  for (const day of days) {
    for (const [field, n] of Object.entries(day ?? {})) totals.set(field, (totals.get(field) ?? 0) + Number(n));
  }
  return [...totals.entries()]
    .map(([field, count]) => {
      const [host, type, outcome] = field.split("|");
      return { host, type, outcome, count };
    })
    .sort((a, b) => b.count - a.count);
}
