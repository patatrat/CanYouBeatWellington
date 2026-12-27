import { describe, expect, it } from "vitest";
import { openedFromIcon } from "@/lib/home-screen";

// A browser reporting one display mode, and what iPhones add to `navigator`.
const browser = (displayMode: string, standalone?: boolean) =>
  ({
    matchMedia: (query: string) => ({ matches: query === `(display-mode: ${displayMode})` }),
    navigator: { standalone },
  }) as unknown as Window;

describe("openedFromIcon", () => {
  it("is true from an Android home screen or an app installed on a computer", () => {
    expect(openedFromIcon(browser("standalone"))).toBe(true);
  });

  it("is true from an iPhone home screen, whatever display mode it reports", () => {
    expect(openedFromIcon(browser("standalone", true))).toBe(true);
    expect(openedFromIcon(browser("browser", true))).toBe(true);
  });

  it("is false in an ordinary browser tab", () => {
    expect(openedFromIcon(browser("browser"))).toBe(false);
    expect(openedFromIcon(browser("browser", false))).toBe(false);
  });
});
