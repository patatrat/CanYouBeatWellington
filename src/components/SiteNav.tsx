import Link from "next/link";
import type { ReactNode } from "react";
import { Home, HelpCircle, History as HistoryIcon, Sparkles } from "lucide-react";
import { getTodaysNZTDate } from "@/lib/weather";
import { viewableWrappedYears } from "@/lib/wrapped-release";

// "Wrapped" goes to /wrapped, which picks the latest year this deployment
// may show (or says when it arrives, before the first release). "seasons" is
// reached from the home page's season badge instead, "embed" from About.
type Page = "home" | "about" | "history" | "wrapped" | "seasons" | "embed";

interface SiteNavProps {
  current: Page;
  // Home is the only page whose background can switch to a dark special-date
  // gradient (matariki/rugby) — About/History are always light, so this
  // defaults to false and only Home ever passes it through.
  onDark?: boolean;
  // Extra content for the nav row (the home page's weather watches): centred
  // on the same line as the pills on wide screens (xl, where both fit
  // without touching), centred below them on narrower ones.
  aside?: ReactNode;
}

const LINKS: { key: Page; href: string; label: string; Icon: typeof Home }[] = [
  { key: "home", href: "/", label: "Home", Icon: Home },
  { key: "about", href: "/about", label: "Why though?", Icon: HelpCircle },
  { key: "history", href: "/history", label: "The record", Icon: HistoryIcon },
  { key: "wrapped", href: "/wrapped", label: "Wrapped", Icon: Sparkles },
];

// Same pill-button treatment on every page, always linking to the other pages
// — plain text links here got missed by a lot of first-time (mostly mobile)
// visitors, so every instance needs to read unambiguously as tappable UI.
const SiteNav = ({ current, onDark = false, aside }: SiteNavProps) => {
  const navButton = onDark
    ? "border-slate-500 bg-slate-800/70 text-slate-100 hover:bg-slate-700"
    : "border-gray-300 bg-white/80 text-gray-700 hover:bg-white hover:border-gray-400";

  // Wrapped only appears once a year of it can be opened here: on production
  // from its release date, on previews and locally always (as a draft). The
  // pages are cached, so on production it appears with each page's next
  // rebuild; the daily cron rebuilds them all.
  const showWrapped = viewableWrappedYears(getTodaysNZTDate()).length > 0;
  const links = LINKS.filter((link) => link.key !== current && (link.key !== "wrapped" || showWrapped));

  return (
    // One line on every phone: smaller pills below sm, Home shrinks to its
    // icon there and the others drop theirs, and the row scrolls sideways rather than wrapping on the
    // narrowest screens. `first:ml-auto` right-aligns the row while still
    // letting it scroll (justify-end would cut off the first pill instead).
    <div
      className={`flex flex-col gap-3 px-3 sm:px-5 pt-5 ${aside ? "xl:grid xl:grid-cols-[1fr_auto_1fr] xl:items-start" : ""}`}
    >
      <nav className="flex flex-nowrap gap-2 sm:gap-3 overflow-x-auto pb-1 xl:col-start-3 xl:row-start-1 xl:justify-self-end">
        {links.map(({ key, href, label, Icon }) => (
          <Link
            key={key}
            href={href}
            // Loading these in advance took 6 of the 27 requests in a first
            // visit, and Vercel's free plan caps requests. They're cached
            // pages, so they open quickly without it.
            prefetch={false}
            aria-label={label}
            className={`first:ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5 whitespace-nowrap rounded-full border px-3 py-2 sm:px-4 sm:py-2.5 text-xs sm:text-sm font-semibold shadow-sm transition-colors ${
              key === "wrapped" ? "wrapped-pill border-transparent text-white" : navButton
            }`}
          >
            {/* Below sm only Home keeps its icon (it has no label there). */}
            <Icon
              className={`${key === "home" ? "h-4 w-4" : "hidden sm:block h-4 w-4"} ${key === "wrapped" ? "wrapped-sparkle" : ""}`}
              aria-hidden
            />
            <span className={key === "home" ? "hidden sm:inline" : undefined}>{label}</span>
          </Link>
        ))}
      </nav>
      {aside && <div className="xl:col-start-2 xl:row-start-1 xl:pt-1.5">{aside}</div>}
    </div>
  );
};

export default SiteNav;
