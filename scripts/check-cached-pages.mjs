// Fails if any page would be rendered again for every visitor instead of
// served from cache. Run after `npm run build`; reads what Next built.
//
// A [param] page needs generateStaticParams: without it Next ignores its
// `revalidate` and renders it on every request (Wrapped, Dec 2026).
import { readFileSync, readdirSync } from "node:fs";

const { routes, dynamicRoutes } = JSON.parse(readFileSync(".next/prerender-manifest.json", "utf8"));

const pages = readdirSync("src/app", { recursive: true })
  .map((f) => `/${f.replaceAll("\\", "/")}`)
  .filter((f) => f.endsWith("/page.tsx"))
  .map((f) => f.slice(0, -"/page.tsx".length) || "/")
  .sort();

// Embedded by other sites, so it has to be cached too.
pages.push("/widget");

const uncached = pages.filter((page) => !(page in (page.includes("[") ? dynamicRoutes : routes)));

for (const page of pages) console.log(`${uncached.includes(page) ? "FAIL " : "ok   "} ${page}`);
if (uncached.length) {
  console.error("\nThese pages run the server on every visit. See \"Hosting budget\" in CLAUDE.md.");
  process.exit(1);
}
