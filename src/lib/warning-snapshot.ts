// The current Wellington warnings, kept in KV by the weather-warnings cron so
// the home page doesn't fetch and read every MetService alert in the country
// on each rebuild. The cron also uses it to skip all work when MetService's
// list of alerts hasn't changed since its last run.

import { createHash } from "node:crypto";
import { kv } from "@vercel/kv";
import { getWellingtonWarnings, type WeatherWarning } from "./weather-warnings";

const KEY = "cybw:warnings:wellington";

// Older than this and the home page fetches live instead. GitHub runs the
// 30-minute cron late on quiet repos (gaps of 2–6 hours have been seen),
// so this is generous.
const MAX_AGE_MS = 3 * 60 * 60 * 1000;

export interface WarningSnapshot {
  // Signature of the feed's alert list when the snapshot was taken. Empty
  // when that run didn't finish its work, so the next run redoes it.
  feedSignature: string;
  warnings: WeatherWarning[];
  checkedAt: string;
}

// Order-independent fingerprint of the feed's alert URLs.
export const feedSignature = (links: string[]): string =>
  createHash("sha1").update([...links].sort().join("\n")).digest("hex");

// Warnings still in force at `now`. A snapshot can outlive some of its
// warnings while the feed is unchanged.
export const inForce = (warnings: WeatherWarning[], now: Date): WeatherWarning[] =>
  warnings.filter((w) => new Date(w.expires) > now);

// Whether the set of warnings differs (by id; a reissue gets a new id).
export const warningIdsChanged = (before: WeatherWarning[], after: WeatherWarning[]): boolean =>
  [...new Set(before.map((w) => w.id))].sort().join("\n") !== [...new Set(after.map((w) => w.id))].sort().join("\n");

export async function readWarningSnapshot(): Promise<WarningSnapshot | null> {
  try {
    return (await kv.get<WarningSnapshot>(KEY)) ?? null;
  } catch (err) {
    console.error("Reading the warnings snapshot failed:", err);
    return null;
  }
}

export async function writeWarningSnapshot(snapshot: WarningSnapshot): Promise<void> {
  // A week, so a long cron outage ends in a live fetch, not stale data.
  await kv.set(KEY, snapshot, { ex: 7 * 24 * 60 * 60 });
}

// For the home page. Uses the cron's snapshot when it's recent, otherwise
// fetches live like before. Never throws.
export async function getCurrentWarnings(now = new Date()): Promise<WeatherWarning[]> {
  const snapshot = await readWarningSnapshot();
  if (snapshot && now.getTime() - new Date(snapshot.checkedAt).getTime() < MAX_AGE_MS) {
    return inForce(snapshot.warnings, now);
  }
  return getWellingtonWarnings(now);
}
