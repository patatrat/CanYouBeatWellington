import Link from "next/link";
import { Gift, Home, HelpCircle, History as HistoryIcon } from "lucide-react";

// "Wrapped" goes to /wrapped, which picks the latest year this deployment
// may show (or says when it arrives, before the first release). "seasons" is
// reached from the home page's season badge instead.
type Page = "home" | "about" | "history" | "wrapped" | "seasons";

interface SiteNavProps {
  current: Page;
  // Home is the only page whose background can switch to a dark special-date
  // gradient (matariki/rugby) — About/History are always light, so this
  // defaults to false and only Home ever passes it through.
  onDark?: boolean;
}

const LINKS: { key: Page; href: string; label: string; Icon: typeof Home }[] = [
  { key: "home", href: "/", label: "Home", Icon: Home },
  { key: "about", href: "/about", label: "Why though?", Icon: HelpCircle },
  { key: "history", href: "/history", label: "The record", Icon: HistoryIcon },
  { key: "wrapped", href: "/wrapped", label: "Wrapped", Icon: Gift },
];

// Same pill-button treatment on every page, always linking to the other pages
// — plain text links here got missed by a lot of first-time (mostly mobile)
// visitors, so every instance needs to read unambiguously as tappable UI.
const SiteNav = ({ current, onDark = false }: SiteNavProps) => {
  const navButton = onDark
    ? "border-slate-500 bg-slate-800/70 text-slate-100 hover:bg-slate-700"
    : "border-gray-300 bg-white/80 text-gray-700 hover:bg-white hover:border-gray-400";

  return (
    // One line on every phone: smaller pills below sm, Home shrinks to its
    // icon there and the others drop theirs, and the row scrolls sideways rather than wrapping on the
    // narrowest screens. `first:ml-auto` right-aligns the row while still
    // letting it scroll (justify-end would cut off the first pill instead).
    <nav className="flex flex-nowrap gap-2 sm:gap-3 overflow-x-auto px-3 sm:px-5 pt-5 pb-1">
      {LINKS.filter((link) => link.key !== current).map(({ key, href, label, Icon }) => (
        <Link
          key={key}
          href={href}
          aria-label={label}
          className={`first:ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5 whitespace-nowrap rounded-full border px-3 py-2 sm:px-4 sm:py-2.5 text-xs sm:text-sm font-semibold shadow-sm transition-colors ${navButton}`}
        >
          {/* Below sm only Home keeps its icon (it has no label there). */}
          <Icon className={key === "home" ? "h-4 w-4" : "hidden sm:block h-4 w-4"} aria-hidden />
          <span className={key === "home" ? "hidden sm:inline" : undefined}>{label}</span>
        </Link>
      ))}
    </nav>
  );
};

export default SiteNav;
