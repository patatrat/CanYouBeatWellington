// The home page's share picture: today's verdict and weather. Each distinct
// verdict gets its own address, /og/<id>, whose contents never change, so a
// link posted last week keeps last week's answer. The home page saves what it
// is showing on each rebuild; /og/[id] draws the picture when an app asks.
// Only saved ids are drawn, so nobody can make up a verdict (or run up our
// CPU) by editing the address.

import { createHash } from "node:crypto";
import { format, parseISO } from "date-fns";
import { kv } from "@vercel/kv";

export interface VerdictCard {
  date: string; // YYYY-MM-DD
  isGood: boolean;
  season: string;
  // Already formatted, exactly as the home page shows them.
  stats: { label: string; value: string; meets: boolean }[];
}

const ID_PATTERN = /^\d{4}-\d{2}-\d{2}-[0-9a-f]{12}$/;
const key = (id: string) => `cybw:og:${id}`;

export const isCardId = (id: string): boolean => ID_PATTERN.test(id);

// Same verdict and figures, same id, so rebuilds that change nothing reuse
// the picture that's already cached.
export const cardId = (card: VerdictCard): string => {
  const content = JSON.stringify([card.date, card.isGood, card.season, card.stats.map((s) => [s.label, s.value, s.meets])]);
  return `${card.date}-${createHash("sha256").update(content).digest("hex").slice(0, 12)}`;
};

export const cardDate = (card: VerdictCard): string => format(parseISO(card.date), "EEEE d MMMM yyyy");

export const cardAlt = (card: VerdictCard): string =>
  `Can you beat Wellington today? ${card.isGood ? "No" : "Yes"}. ${cardDate(card)}: ` +
  card.stats.map((s) => `${s.label.toLowerCase()} ${s.value}`).join(", ") +
  ".";

// Saves the card and returns its id, or null if storage is unavailable (CI
// builds have none), in which case the page keeps the ordinary photo. No
// expiry: old links should keep working, and a card is about 200 bytes.
export async function saveCard(card: VerdictCard): Promise<string | null> {
  const id = cardId(card);
  try {
    await kv.set(key(id), card);
    return id;
  } catch (err) {
    console.error("Saving the share picture's verdict failed:", err);
    return null;
  }
}

export const readCard = (id: string): Promise<VerdictCard | null> => kv.get<VerdictCard>(key(id));
