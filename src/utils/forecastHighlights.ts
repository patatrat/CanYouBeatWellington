// Festive days in the forecast strip: an icon in place of the weekday, and a
// line under the strip saying how the day is looking. Which days are festive
// is decided here by special-date slug, not by every special date: solemn
// holidays (ANZAC Day, Waitangi Day...) should not get a party icon. The
// dates themselves come from special_date_occurrences.

import type { ActiveSpecialDate } from "@/lib/special-dates-logic";

export interface ForecastHighlight {
  slug: string;
  icon: string;
  name: string;
}

const HIGHLIGHTS: Record<string, Omit<ForecastHighlight, "slug">> = {
  "christmas-day": { icon: "🎁", name: "Christmas Day" },
  "new-years-eve": { icon: "🎆", name: "New Year's Eve" },
  "new-years-day": { icon: "🎉", name: "New Year's Day" },
};

// Date (YYYY-MM-DD) → highlight, for each requested date covered by a festive
// special date.
export function forecastHighlightsByDate(
  specialDates: Pick<ActiveSpecialDate, "slug" | "start_date" | "end_date">[],
  dates: string[],
): Record<string, ForecastHighlight> {
  const out: Record<string, ForecastHighlight> = {};
  for (const date of dates) {
    const match = specialDates.find(
      (d) => HIGHLIGHTS[d.slug] && d.start_date.slice(0, 10) <= date && d.end_date.slice(0, 10) >= date,
    );
    if (match) out[date] = { slug: match.slug, ...HIGHLIGHTS[match.slug] };
  }
  return out;
}

export interface ForecastCheck {
  tempMet: boolean;
  windMet: boolean;
  rainMet: boolean;
}

// "cold", "windy and wet", "cold, windy and wet".
export function badDayWords({ tempMet, windMet, rainMet }: ForecastCheck): string {
  const words = [!tempMet && "cold", !windMet && "windy", !rainMet && "wet"].filter(
    (w): w is string => Boolean(w),
  );
  if (words.length <= 1) return words[0] ?? "";
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

const pick = (arr: readonly string[]): string => arr[Math.floor(Math.random() * arr.length)];

const GOOD_LINES = [
  "{name} is looking good. Fingers crossed.",
  "{name} is looking good, if the forecast holds.",
  "The forecast says {name} will be a good one.",
] as const;

const BAD_LINES = [
  "{name} is looking {words}. Still time for that to change.",
  "{name} is looking {words}, for now.",
  "The forecast says {name} will be {words}. Forecasts have been wrong before.",
] as const;

const CHRISTMAS_GOOD_LINES = ["Christmas Day is looking good. Santa's sorted the weather 🎄"] as const;
const CHRISTMAS_BAD_LINES = ["Christmas Day is looking {words}. Pack the jandals and a jacket."] as const;

export function pickForecastHighlightLine(highlight: ForecastHighlight, good: boolean, check: ForecastCheck): string {
  const christmas = highlight.slug === "christmas-day";
  const pool = good
    ? [...GOOD_LINES, ...(christmas ? CHRISTMAS_GOOD_LINES : [])]
    : [...BAD_LINES, ...(christmas ? CHRISTMAS_BAD_LINES : [])];
  // The line can open a sentence, so "the" in a name stays as written.
  return pick(pool).replaceAll("{name}", highlight.name).replaceAll("{words}", badDayWords(check));
}
