// Turns a typed message into the pieces of a fediverse post, for
// scripts/announce.js. Pure, so it can be tested without sending anything.
import { NEW_ACTOR, OLD_ACTOR } from "./ap-identity";

export interface PostImage {
  type: "Document";
  mediaType: string;
  url: string;
  /** Alt text. */
  name: string;
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Our own addresses, with or without https:// and a path. Not when preceded
// by "@", "." or a word character: that's a handle such as
// @CanYouBeat@canyoubeatwellington.nz, or part of a longer address.
const OWN_LINK = new RegExp(
  `(?<![@\\w./-])(?:https://)?((?:${[OLD_ACTOR.domain, NEW_ACTOR.domain].map(escapeRegExp).join("|")})(?![\\w-]|\\.\\w)(?:/[^\\s<]*)?)`,
  "g",
);

// Blank lines become paragraphs, single line breaks <br>. Escaping comes
// first, so the markup added afterwards isn't escaped too.
export function announcementHtml(text: string): string {
  return text
    .trim()
    .split(/\n\n+/)
    .map((paragraph) => {
      const html = paragraph
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\n/g, "<br>")
        .replace(OWN_LINK, (_, address: string) => {
          // Punctuation ending a sentence isn't part of the address.
          const link = address.replace(/[.,;:!?)]+$/, "");
          return `<a href="https://${link}" rel="noopener" target="_blank">${link}</a>${address.slice(link.length)}`;
        });
      return `<p>${html}</p>`;
    })
    .join("");
}

// "#Wellington" in the text → "Wellington". A "#" inside an address or word
// doesn't count, nor does a number such as "#1".
export function announcementHashtags(text: string): string[] {
  const tags = [...text.matchAll(/(?<![\w/&#])#(\w*[A-Za-z]\w*)/g)].map((m) => m[1]);
  return [...new Set(tags)];
}

const MEDIA_TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };

// `path` is a file in public/, e.g. /announce/wrapped-2026.png.
export function announcementImage(path: string, alt: string): PostImage {
  const mediaType = MEDIA_TYPES[path.split(".").pop()?.toLowerCase() ?? ""];
  if (!/^\/(?!\/)[\w./-]+$/.test(path) || !mediaType) {
    throw new Error(`Image must be a path on our site to a png, jpg or webp, like /announce/name.png (got "${path}")`);
  }
  if (!alt.trim()) throw new Error("An image needs alt text");
  return { type: "Document", mediaType, url: `${NEW_ACTOR.base}${path}`, name: alt.trim() };
}
