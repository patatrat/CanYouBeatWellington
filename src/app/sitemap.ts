import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/page-metadata';
import { getTodaysNZTDate } from '@/lib/weather';
import { viewableWrappedYears } from '@/lib/wrapped-release';

// Just the URLs. No lastmod: Google ignores it unless it's reliably accurate,
// and the hand-written file this replaces had dates months out of date.
// changefreq/priority are ignored by Google altogether. Each Wrapped year
// joins once it's released; the daily cron's revalidatePath picks it up.
export default function sitemap(): MetadataRoute.Sitemap {
  const wrapped = viewableWrappedYears(getTodaysNZTDate()).map((year) => `/wrapped/${year}`);
  return ['/', '/about', '/history', '/seasons', '/embed', ...wrapped].map((path) => ({
    url: `${SITE_URL}${path}`,
  }));
}
