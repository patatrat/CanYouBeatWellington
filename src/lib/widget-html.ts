// The card other sites embed in an <iframe> (served by /widget, described on
// /embed). Plain HTML with no scripts: it loads fast, sets nothing on the
// host site's visitors, and embed views don't count as our page views.
import { format, parseISO } from "date-fns";
import { escapeHtml } from "@/lib/note-html";
import { SITE_URL } from "@/lib/page-metadata";
import type { VerdictCard } from "@/lib/verdict-card";

export const WIDGET_WIDTH = 320;
export const WIDGET_HEIGHT = 260;

// Pasted into other people's sites, so /widget has to keep working. The
// rounded corners go on the frame, not the page inside it: a host page in
// dark mode would show white behind transparent corners.
export const EMBED_CODE = `<iframe src="${SITE_URL}/widget" title="Can you beat Wellington today?" width="${WIDGET_WIDTH}" height="${WIDGET_HEIGHT}" loading="lazy" style="border:0;border-radius:12px;max-width:100%"></iframe>`;

// For sites that don't allow iframes.
export const LINK_CODE = `<a href="${SITE_URL}/?s=link">Can you beat Wellington today?</a>`;

// `s=widget` only lets Umami count visits that came from an embed.
export function renderWidgetHtml(card: VerdictCard, line: string): string {
  const stats = card.stats
    .map(
      (s) =>
        `<li class="${s.meets ? "ok" : "no"}"><b>${escapeHtml(s.value)}</b>${escapeHtml(s.label)}<i>${s.meets ? "OK" : "not good enough"}</i></li>`,
    )
    .join("");
  return `<!doctype html>
<html lang="en-NZ">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Can you beat Wellington today?</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html { height: 100%; }
  body { min-height: 100%; display: flex; flex-direction: column; padding: 12px 12px 8px; text-align: center; font-family: system-ui, sans-serif; line-height: 1.3; color: #374151; background: ${card.isGood ? "#fffbeb" : "#f1f5f9"}; }
  a { color: inherit; text-decoration: none; }
  a:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
  .card { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 6px; }
  .card:hover h1 { text-decoration: underline; }
  h1 { font-size: 15px; font-weight: 700; }
  .answer { font-size: 72px; line-height: 0.95; font-weight: 900; color: ${card.isGood ? "#15803d" : "#dc2626"}; }
  .line { font-size: 13px; font-style: italic; color: #4b5563; text-wrap: balance; }
  ul { list-style: none; display: flex; justify-content: center; gap: 14px; }
  li { font-size: 11px; color: #4b5563; }
  li b { display: block; font-size: 14px; white-space: nowrap; }
  .ok b { color: #15803d; }
  .no b { color: #dc2626; }
  i { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  footer { margin-top: 6px; font-size: 10px; color: #6b7280; }
  footer a { text-decoration: underline; white-space: nowrap; }
  /* Sidebars: the longest quip still fits the same height. */
  @media (max-width: 290px) {
    body { padding: 8px 6px 6px; }
    .card { gap: 4px; }
    h1 { font-size: 13px; }
    .answer { font-size: 52px; }
    .line { font-size: 12px; }
    ul { gap: 8px; }
    li { font-size: 10px; }
    li b { font-size: 12px; }
    footer { margin-top: 4px; font-size: 9px; }
  }
</style>
</head>
<body>
<a class="card" href="${SITE_URL}/?s=widget" target="_blank" rel="noopener">
<h1>Can you beat Wellington today?</h1>
<p class="answer">${card.isGood ? "NO" : "YES"}</p>
<p class="line">${escapeHtml(line)}</p>
<ul>${stats}</ul>
</a>
<footer>${format(parseISO(card.date), "EEEE d MMMM")} · Weather: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></footer>
</body>
</html>
`;
}
