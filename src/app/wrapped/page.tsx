import { redirect } from "next/navigation";
import { getTodaysNZTDate } from "@/lib/weather";
import { viewableWrappedYears } from "@/lib/wrapped-release";
import SiteNav from "@/components/SiteNav";

// Cached for an hour rather than run on every nav click. The answer only
// changes on a release day, and the daily cron refreshes it then too.
export const revalidate = 3600;

// /wrapped is what the nav links to. It goes to the most recent year this
// deployment may show: on production the latest released year, on previews
// and locally the current year's draft. Before the first release it says
// "coming soon", rather than 404ing a link in the nav.
export default function WrappedIndex() {
  const years = viewableWrappedYears(getTodaysNZTDate());
  if (years.length) redirect(`/wrapped/${years[years.length - 1]}`);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white">
      <SiteNav current="wrapped" onDark />
      <main className="max-w-xl mx-auto px-6 py-24 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-yellow-300 mb-4">Can You Beat Wellington</p>
        <h1 className="text-5xl font-black tracking-tight mb-6">Wellington Wrapped</h1>
        <p className="text-lg text-slate-300">
          A year of Wellington weather, judged. Coming soon.
        </p>
      </main>
    </div>
  );
}
