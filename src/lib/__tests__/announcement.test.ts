import { describe, expect, it } from "vitest";
import { announcementHashtags, announcementHtml, announcementImage } from "../announcement";
import { renderNoteHtml } from "../note-html";

const link = (a: string) => `<a href="https://${a}" rel="noopener" target="_blank">${a}</a>`;

describe("announcementHtml", () => {
  it("links our full address, path included", () => {
    expect(announcementHtml("https://canyoubeatwellington.nz/wrapped/2026")).toBe(
      `<p>${link("canyoubeatwellington.nz/wrapped/2026")}</p>`,
    );
  });

  it("links a bare domain and leaves sentence punctuation outside", () => {
    expect(announcementHtml("See canyoubeatwellington.nz.")).toBe(`<p>See ${link("canyoubeatwellington.nz")}.</p>`);
    expect(announcementHtml("(canyoubeatwellington.nz/about)")).toBe(`<p>(${link("canyoubeatwellington.nz/about")})</p>`);
  });

  it("doesn't link handles or other sites", () => {
    for (const text of [
      "@CanYouBeat@canyoubeatwellington.nz",
      "https://example.com/canyoubeatwellington.nz",
      "canyoubeatwellington.nz.example.com",
    ]) {
      expect(announcementHtml(text)).toBe(`<p>${text}</p>`);
    }
  });

  it("escapes text and keeps paragraphs and line breaks", () => {
    expect(announcementHtml("a < b & c\nnext\n\nlast\n")).toBe("<p>a &lt; b &amp; c<br>next</p><p>last</p>");
  });
});

describe("announcementHashtags", () => {
  it("finds each tag once, ignoring numbers and address fragments", () => {
    expect(announcementHashtags("#Wellington #WellingtonWrapped, #Wellington is #1 canyoubeatwellington.nz/#top")).toEqual([
      "Wellington",
      "WellingtonWrapped",
    ]);
  });
});

describe("announcementImage", () => {
  it("builds an attachment on our own site", () => {
    expect(announcementImage("/announce/wrapped-2026.png", " A grid. ")).toEqual({
      type: "Document",
      mediaType: "image/png",
      url: "https://canyoubeatwellington.nz/announce/wrapped-2026.png",
      name: "A grid.",
    });
  });

  it("refuses other sites, other file types and missing alt text", () => {
    expect(() => announcementImage("https://example.com/a.png", "x")).toThrow();
    expect(() => announcementImage("//example.com/a.png", "x")).toThrow();
    expect(() => announcementImage("/a.svg", "x")).toThrow();
    expect(() => announcementImage("/a.png", " ")).toThrow("alt text");
  });

  it("shows on the post's own page, with its alt text escaped", () => {
    const html = renderNoteHtml({
      id: "https://canyoubeatwellington.nz/notes/x",
      content: "<p>Hi</p>",
      attachment: [announcementImage("/announce/a.png", 'A "grid"')],
    });
    expect(html).toContain('src="https://canyoubeatwellington.nz/announce/a.png" alt="A &quot;grid&quot;"');
    expect(html).toContain('og:image" content="https://canyoubeatwellington.nz/announce/a.png"');
  });
});
