// Release rules for /wrapped/[year].
//
// Wrapped launches on New Year's Eve 2026 with every year on record at once
// (2020–2026). After that, each year goes live on its own 31 December, NZ
// time, with no manual step. Until a year is live it 404s on Vercel
// production exactly like a URL that doesn't exist; locally and on preview
// deployments (the `staging` branch) every year renders as a draft, so it
// can be reviewed first.
//
// WRAPPED_RELEASED_YEARS (comma-separated, Vercel env) still forces a year
// live early, e.g. to release ahead of the date. Env var changes only apply
// to new deployments.

// Stored history starts here.
export const FIRST_WRAPPED_YEAR = 2020;
export const WRAPPED_LAUNCH_DATE = "2026-12-31";

type Env = Record<string, string | undefined>;

// `today` is an NZ calendar date, YYYY-MM-DD (getTodaysNZTDate()).
export function wrappedReleaseDate(year: number): string {
  const yearEnd = `${year}-12-31`;
  return yearEnd > WRAPPED_LAUNCH_DATE ? yearEnd : WRAPPED_LAUNCH_DATE;
}

export function isWrappedReleased(year: number, today: string, env: Env = process.env): boolean {
  const forced = (env.WRAPPED_RELEASED_YEARS ?? "")
    .split(",")
    .map((s) => s.trim())
    .includes(String(year));
  return forced || today >= wrappedReleaseDate(year);
}

export function canViewWrapped(year: number, today: string, env: Env = process.env): boolean {
  return env.VERCEL_ENV !== "production" || isWrappedReleased(year, today, env);
}

// Years a visitor can open, oldest first: up to this year, released or (off
// production) in draft.
export function viewableWrappedYears(today: string, env: Env = process.env): number[] {
  const currentYear = Number(today.slice(0, 4));
  const years: number[] = [];
  for (let y = FIRST_WRAPPED_YEAR; y <= currentYear; y++) if (canViewWrapped(y, today, env)) years.push(y);
  return years;
}
