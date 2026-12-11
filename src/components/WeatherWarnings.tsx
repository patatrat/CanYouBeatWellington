import { AlertTriangle, ChevronDown, ExternalLink } from "lucide-react";
import { formatNZTime, type WeatherWarning } from "@/lib/weather-warnings";

// MetService watches/warnings covering Wellington. Its own white card so it
// stays readable on every home page background, special-date ones included.
// The colour bar uses MetService's own colour code for the alert.
//
// Collapsed by default to the headline and time window; a native <details>
// expands it to the full text, so this stays a server component with no
// client JS.
// Yellow is a MetService watch: shown as a slim one-line pill rather than a
// full card, since it's the most common alert and the least urgent. Orange
// and red warnings get the full card. Both expand to the full text.
export const isWatch = (w: WeatherWarning) => w.colourName === "Yellow";

// "until 11am Sat 12 Dec", or "from 8pm Fri 11 Dec" if it hasn't started.
const watchWhen = (w: WeatherWarning, now: Date) =>
  w.onset && new Date(w.onset) > now ? `from ${formatNZTime(w.onset)}` : `until ${formatNZTime(w.expires)}`;

const Details = ({ w }: { w: WeatherWarning }) => (
  <>
    <p className="text-sm">{w.description}</p>
    {w.instruction && <p className="text-sm">{w.instruction}</p>}
    <p className="text-xs text-gray-500 pt-1">
      <a href={w.web} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-gray-800">
        MetService <ExternalLink className="inline-block h-3 w-3" />
      </a>
      {" · "}
      <a href="https://getready.govt.nz/" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-gray-800">
        Preparedness advice from NEMA <ExternalLink className="inline-block h-3 w-3" />
      </a>
    </p>
  </>
);

// The CC BY credit for this data lives in the home page's footer line.

// Orange and red warnings: full cards above the verdict.
const WeatherWarnings = ({ warnings }: { warnings: WeatherWarning[] }) => {
  const full = warnings.filter((w) => !isWatch(w));
  if (full.length === 0) return null;

  return (
    <section aria-label="Severe weather warnings" className="w-full max-w-md md:max-w-2xl mb-5 flex flex-col gap-2">
      {full.map((w) => (
        <details
          key={w.id}
          className="group w-full rounded-lg border border-gray-200 bg-white/95 text-left text-gray-800 shadow-sm overflow-hidden"
          style={{ borderLeft: `6px solid ${w.colour}` }}
        >
          <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
            <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: w.colour }} aria-hidden="true" />
            <span className="flex flex-1 flex-col md:flex-row md:items-baseline md:gap-3">
              <span className="font-bold">{w.headline}</span>
              <span className="text-xs font-medium text-gray-500">
                {w.onset ? `${formatNZTime(w.onset)} – ${formatNZTime(w.expires)}` : `Until ${formatNZTime(w.expires)}`}
              </span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-gray-400 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="px-4 pb-3 space-y-1.5">
            <Details w={w} />
          </div>
        </details>
      ))}
    </section>
  );
};

// Yellow watches: slim pills, shown in the nav row (SiteNav's `aside`).
export const WatchPills = ({ warnings, now = new Date() }: { warnings: WeatherWarning[]; now?: Date }) => {
  const watches = warnings.filter(isWatch);
  if (watches.length === 0) return null;

  return (
    <section aria-label="Severe weather watches" className="flex flex-col items-center lg:items-start gap-2 max-w-full">
      {watches.map((w) => (
        <details key={w.id} className="group max-w-md text-gray-700">
          <summary className="mx-auto lg:mx-0 flex w-fit max-w-full cursor-pointer list-none items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-xs shadow-sm [&::-webkit-details-marker]:hidden">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
            <span>
              <span className="font-semibold">{w.headline}</span> {watchWhen(w, now)}
            </span>
            <ChevronDown className="h-3 w-3 shrink-0 text-gray-400 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div
            className="mt-2 rounded-lg border border-gray-200 bg-white/95 px-4 py-3 text-left space-y-1.5 shadow-sm"
            style={{ borderLeft: `6px solid ${w.colour}` }}
          >
            <Details w={w} />
          </div>
        </details>
      ))}
    </section>
  );
};

export default WeatherWarnings;
