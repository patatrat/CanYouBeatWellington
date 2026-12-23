// Shared by the share pictures (/og/[id] and /og/wrapped/[id]).
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactElement } from "react";
import { ImageResponse } from "next/og";

// Inter (SIL Open Font License, see assets/fonts). The renderer can't read
// woff2 and only comes with a regular weight.
const loadFonts = async () => {
  const font = (weight: 500 | 900) => readFile(join(process.cwd(), `assets/fonts/inter-latin-${weight}-normal.woff`));
  const [medium, black] = await Promise.all([font(500), font(900)]);
  return [
    { name: "Inter", data: medium, weight: 500 as const, style: "normal" as const },
    { name: "Inter", data: black, weight: 900 as const, style: "normal" as const },
  ];
};
let fonts: ReturnType<typeof loadFonts> | undefined;

// A picture never changes under its address, so the CDN keeps it for as long
// as it can. It's drawn again only for a new region or after a deploy.
const CACHE = "public, max-age=31536000, s-maxage=31536000, immutable";

// Looks up what was saved under `id` and draws it. Only saved ids are drawn;
// errors aren't cached.
export async function drawSaved<T>(
  id: string,
  isValidId: (id: string) => boolean,
  read: (id: string) => Promise<T | null>,
  draw: (saved: T) => ReactElement,
): Promise<Response> {
  const notFound = () => new Response("Not found", { status: 404 });
  if (!isValidId(id)) return notFound();

  let saved: T | null;
  try {
    saved = await read(id);
  } catch {
    return new Response("Storage unavailable", { status: 503 });
  }
  if (!saved) return notFound();

  return new ImageResponse(draw(saved), {
    width: 1200,
    height: 630,
    fonts: await (fonts ??= loadFonts()),
    headers: { "Cache-Control": CACHE },
  });
}
