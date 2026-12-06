// CDN cache headers for the bot's read-only ActivityPub responses. Other
// servers fetch the actor, collections and posts repeatedly; with these,
// Vercel's CDN answers repeats for a while instead of running the function.
// The cache key includes the host, so the old and new actors stay separate.
// Routes that serve HTML to browsers and JSON to servers from one URL also
// send `Vary: Accept`, which keeps those two versions apart in the cache.
// Only successful responses get these; errors stay uncached.
export const cdnCache = (seconds: number) => ({
  "Cache-Control": `public, s-maxage=${seconds}, stale-while-revalidate=${seconds}`,
});

// Profile and collections can change (follows, profile edits): a few minutes.
export const AP_SHORT = 300;
// WebFinger and posts rarely change: an hour.
export const AP_LONG = 3600;
// Announces and quote authorizations never change once made: a day.
export const AP_IMMUTABLE = 86400;
