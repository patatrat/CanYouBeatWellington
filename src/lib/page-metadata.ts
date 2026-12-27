import type { Metadata } from 'next';

export const SITE_URL = 'https://canyoubeatwellington.nz';
export const SITE_NAME = 'Can You Beat Wellington?';
export const OG_IMAGE = `${SITE_URL}/canyoubeatwellington_og_image.jpg`;

// Short enough (55 characters) for Google to show whole. The site's name isn't
// in it: Google normally shows that separately, from the WebSite JSON-LD.
// Its question has to be the one the page answers. There, NO means a good day,
// so a title asking "Is today one?" would read backwards.
export const HOME_TITLE = "You Can't Beat Wellington on a Good Day. Can You Today?";
// Deliberately apostrophe-free, unlike the title above — some link-unfurlers
// display the HTML-escaped &#x27; literally instead of decoding it back to
// an apostrophe, and this string is what most platforms fall back to for
// share-preview text when no explicit og:description is read correctly.
export const HOME_DESCRIPTION = "Can you beat Wellington today? A daily verdict on the weather in Wellington, New Zealand, judged against the six Wellington seasons, including Shitsville.";

interface PageMetadataInput {
  title: string;
  description: string;
  // Path from the site root, e.g. "/about". "/" for the home page.
  path: string;
  // Headline for link previews, if it should differ from the page title.
  shareTitle?: string;
  // Share picture (1200x630), if not the usual Wellington photo.
  image?: { url: string; alt: string };
}

// One page's full metadata: title, description, canonical, and matching
// Open Graph/Twitter tags. Next replaces a parent's `openGraph`/`twitter`
// object wholesale rather than merging it, so a page that set only its own
// title would otherwise keep the layout's share tags, and every page shared
// as if it were the home page (same og:title, og:url pointing at "/").
export function pageMetadata({ title, description, path, shareTitle = title, image }: PageMetadataInput): Metadata {
  const url = path === '/' ? SITE_URL : `${SITE_URL}${path}`;
  const picture = { url: OG_IMAGE, ...image };
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: shareTitle,
      description,
      url,
      siteName: SITE_NAME,
      images: [{ ...picture, width: 1200, height: 630 }],
      locale: 'en_NZ',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: shareTitle,
      description,
      images: [picture],
    },
  };
}
