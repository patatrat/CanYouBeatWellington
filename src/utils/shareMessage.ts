import type { VerdictCard } from "@/lib/verdict-card";

// The date makes each day's link a new one to apps that remember link
// previews, so they fetch that day's picture. The page itself ignores it.
export const shareUrl = (siteUrl: string, date: string): string => `${siteUrl}/?d=${date}`;

const list = (items: string[]): string =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

// What someone sends along with the link, e.g. "Can you beat Wellington
// today? YES. Blame the wind and rain."
export function shareMessage({ isGood, stats }: Pick<VerdictCard, "isGood" | "stats">): string {
  const answer = `Can you beat Wellington today? ${isGood ? "NO" : "YES"}.`;
  const [temperature, wind, rain] = stats;
  const culprits = [
    !temperature.meets && "cold",
    !wind.meets && "wind",
    !rain.meets && "rain",
  ].filter((c): c is string => Boolean(c));

  if (isGood && culprits.length === 0) {
    return `${answer} ${temperature.value}, ${wind.value} wind and no rain.`;
  }
  if (!isGood && culprits.length > 0) return `${answer} Blame the ${list(culprits)}.`;
  // A special date has overruled the weather, so the figures don't explain it.
  return answer;
}

// The marker only lets Umami count visits from shared links.
export const wrappedShareUrl = (siteUrl: string, year: number): string => `${siteUrl}/wrapped/${year}?s=share`;

export const wrappedShareMessage = (year: number, goodDays: number, isPartialYear: boolean): string =>
  `Wellington Wrapped ${year}: you couldn't beat Wellington ${goodDays} ${goodDays === 1 ? "time" : "times"}${isPartialYear ? " so far" : ""}.`;
