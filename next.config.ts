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

const nextConfig: NextConfig = {
  // The site never uses next/image, so switch the optimiser off: its
  // /_next/image endpoint is on by default, costs CPU per call (and could be
  // abused to burn it), and has had several security advisories.
  images: { unoptimized: true },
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
