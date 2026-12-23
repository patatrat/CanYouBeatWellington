// The Wrapped pages' share picture: the year's good-day count and its grid of
// days. Works like the home page's (see verdict-card.ts): saved in KV under
// an id made from its contents, drawn by /og/wrapped/[id] when asked for.

import { createHash } from "node:crypto";
import { kv } from "@vercel/kv";
import { buildYearGrid } from "@/utils/yearGrid";
import type { HistoryDay } from "@/types/db";

export interface WrappedCard {
  year: number;
  goodDays: number;
  recordedDays: number;
  isPartialYear: boolean;
  // One character per day from 1 January: "g" good, "1"-"3" bad (how many of
  // the three checks failed), "-" no record or still to come.
  days: string;
}

const ID_PATTERN = /^\d{4}-[0-9a-f]{12}$/;
const key = (id: string) => `cybw:og:wrapped:${id}`;

export const isWrappedCardId = (id: string): boolean => ID_PATTERN.test(id);

export function buildWrappedCard(year: number, records: HistoryDay[], today: string, isPartialYear: boolean): WrappedCard {
  const { cells, stats } = buildYearGrid(year, records, {}, today);
  return {
    year,
    goodDays: stats.goodDays,
    recordedDays: stats.recordedDays,
    isPartialYear,
    days: cells.map((c) => (c.status === "empty" ? "-" : c.status === "good" ? "g" : String(c.failed))).join(""),
  };
}

export const wrappedCardId = (card: WrappedCard): string => {
  const content = JSON.stringify([card.year, card.goodDays, card.recordedDays, card.isPartialYear, card.days]);
  return `${card.year}-${createHash("sha256").update(content).digest("hex").slice(0, 12)}`;
};

export const wrappedCardAlt = (card: WrappedCard): string =>
  `Wellington Wrapped ${card.year}: ${card.goodDays} good ${card.goodDays === 1 ? "day" : "days"} out of ` +
  `${card.recordedDays}${card.isPartialYear ? " so far" : ""}, with a square for every day of the year.`;

// Returns the id, or null if storage is unavailable, in which case the page
// keeps the ordinary photo.
export async function saveWrappedCard(card: WrappedCard): Promise<string | null> {
  const id = wrappedCardId(card);
  try {
    await kv.set(key(id), card);
    return id;
  } catch (err) {
    console.error("Saving the Wrapped share picture failed:", err);
    return null;
  }
}

export const readWrappedCard = (id: string): Promise<WrappedCard | null> => kv.get<WrappedCard>(key(id));
