import type { NextConfig } from "next";

// The old domain stays live only for the original ActivityPub actor (id,
// WebFinger, inbox/outbox/followers, notes, quote authorizations), whose URLs
// followers' servers have cached. Everything else on it 308s to the new
// domain. Done as a config redirect, not middleware: Vercel applies these in
// its routing layer, so they cost no function CPU. The middleware version ran
// on every page view of the real site too, and was ~40% of the account's
// Fluid Active CPU (see CLAUDE.md, 2026-12-06).
export const OLD_DOMAIN = "canyoubeatwellington.radomski.co.nz";
export const NEW_DOMAIN = "canyoubeatwellington.nz";
// Any path except these prefixes (each matched as a whole segment, so
// /actorial still redirects but /actor/inbox doesn't).
export const OLD_DOMAIN_SOURCE =
  "/:path((?!(?:actor|\\.well-known/webfinger|notes|quote-authorizations)(?:/|$)).*)";

// The Content-Security-Policy. It lives here rather than in vercel.json
// because it depends on the environment: Vercel's preview toolbar
// (vercel.live, Pusher) is only allowed off production.
export function contentSecurityPolicy(production: boolean): string {
  const toolbar = (...sources: string[]) => (production ? [] : sources);
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", "https://analytics.radomski.co.nz", ...toolbar("https://vercel.live")],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", ...toolbar("https://vercel.live")],
    "font-src": ["'self'", ...toolbar("https://vercel.live")],
    "connect-src": [
      "'self'",
      "https://analytics.radomski.co.nz",
      ...toolbar("wss://ws-us3.pusher.com", "https://sockjs-us3.pusher.com"),
    ],
    // 'self' is for /embed, which shows the widget.
    "frame-src": ["'self'", ...toolbar("https://vercel.live")],
    "frame-ancestors": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
  };
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}

// /widget is the one page other sites may put in a frame. It's a card and two
// links: no scripts, forms or votes, so there's nothing to clickjack. Every
// other page keeps frame-ancestors 'self' (and X-Frame-Options, vercel.json).
export const WIDGET_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors *";
export const NOT_WIDGET_SOURCE = "/:path((?!widget$).*)";

const nextConfig: NextConfig = {
  // The site never uses next/image, so switch the optimiser off: its
  // /_next/image endpoint is on by default, costs CPU per call (and could be
  // abused to burn it), and has had several security advisories.
  images: { unoptimized: true },
  async headers() {
    // Only on Vercel, as when this was in vercel.json: `next dev` needs eval.
    if (!process.env.VERCEL) return [];
    const value = contentSecurityPolicy(process.env.VERCEL_ENV === "production");
    const csp = (source: string, value: string) => ({ source, headers: [{ key: "Content-Security-Policy", value }] });
    return [csp(NOT_WIDGET_SOURCE, value), csp("/widget", WIDGET_CSP)];
  },
  async redirects() {
    return [
      {
        source: OLD_DOMAIN_SOURCE,
        has: [{ type: "host", value: OLD_DOMAIN }],
        destination: `https://${NEW_DOMAIN}/:path`,
        permanent: true, // 308
      },
    ];
  },
};

export default nextConfig;
