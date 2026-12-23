import { describe, it, expect } from "vitest";
import { pageMetadata } from "../page-metadata";

const page = { title: "Long search title", description: "About it", path: "/x" };

describe("pageMetadata", () => {
  it("uses the page title in link previews by default", () => {
    const m = pageMetadata(page);
    expect([m.title, m.openGraph?.title, m.twitter?.title]).toEqual(Array(3).fill("Long search title"));
  });

  it("lets previews have their own headline without changing the page title", () => {
    const m = pageMetadata({ ...page, shareTitle: "Short" });
    expect([m.title, m.openGraph?.title, m.twitter?.title]).toEqual(["Long search title", "Short", "Short"]);
  });
});
