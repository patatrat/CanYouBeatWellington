import { describe, it, expect } from "vitest";
import { EMBED_CODE, LINK_CODE, renderWidgetHtml } from "@/lib/widget-html";
import type { VerdictCard } from "@/lib/verdict-card";

const card: VerdictCard = {
  date: "2026-12-23",
  isGood: false,
  season: "Spring 2",
  stats: [
    { label: "Temperature", value: "18.4°C", meets: true },
    { label: "Wind", value: "41.0 km/h", meets: false },
    { label: "Rain", value: "0.0 mm", meets: true },
  ],
};

describe("renderWidgetHtml", () => {
  it("shows the verdict, figures and date", () => {
    const html = renderWidgetHtml(card, "Hold on to your hat.");
    expect(html).toContain('<p class="answer">YES</p>');
    expect(html).toContain("Hold on to your hat.");
    expect(html).toContain('<li class="no"><b>41.0 km/h</b>Wind');
    expect(html).toContain("Wednesday 23 December");
    expect(renderWidgetHtml({ ...card, isGood: true }, "")).toContain('<p class="answer">NO</p>');
  });

  it("escapes the line and has no scripts", () => {
    const html = renderWidgetHtml(card, "<script>x</script> & so on");
    expect(html).toContain("&lt;script&gt;x&lt;/script&gt; &amp; so on");
    expect(html).not.toContain("<script");
  });

  it("opens links outside the frame", () => {
    const links = renderWidgetHtml(card, "").match(/<a [^>]*>/g)!;
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toContain('target="_blank" rel="noopener"');
  });
});

// Already pasted into other people's sites: don't change this address.
it("the embed code points at the live widget", () => {
  expect(EMBED_CODE).toContain('src="https://canyoubeatwellington.nz/widget"');
  expect(LINK_CODE).toContain('href="https://canyoubeatwellington.nz/?s=link"');
});
