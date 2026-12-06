import { describe, it, expect } from "vitest";
// The same path matcher Next.js compiles redirect sources with. It ships
// without type declarations.
// @ts-expect-error -- untyped compiled module
import { pathToRegexp as untypedPathToRegexp } from "next/dist/compiled/path-to-regexp";
import nextConfig, { OLD_DOMAIN, OLD_DOMAIN_SOURCE } from "../../next.config";

const pathToRegexp = untypedPathToRegexp as (source: string) => RegExp;
const matches = (path: string) => pathToRegexp(OLD_DOMAIN_SOURCE).test(path);

describe("old-domain redirect", () => {
  it("only applies to requests for the old domain", async () => {
    const [rule] = await nextConfig.redirects!();
    expect(rule.has).toEqual([{ type: "host", value: OLD_DOMAIN }]);
    expect(rule.destination).toBe("https://canyoubeatwellington.nz/:path");
    expect(rule.permanent).toBe(true);
  });

  it("redirects ordinary pages, including the root", () => {
    for (const path of ["/", "/about", "/history", "/wrapped/2026", "/some/deep/path"]) {
      expect(matches(path)).toBe(true);
    }
  });

  it("leaves the old ActivityPub actor's paths alone", () => {
    for (const path of [
      "/actor", "/actor/inbox", "/actor/outbox", "/actor/followers", "/actor/announces/abc",
      "/.well-known/webfinger", "/notes/12345", "/quote-authorizations", "/quote-authorizations/abc-123",
    ]) {
      expect(matches(path)).toBe(false);
    }
  });

  it("still redirects lookalike paths that only start with those words", () => {
    for (const path of ["/actorial", "/notesomething", "/quote-authorizationsomething"]) {
      expect(matches(path)).toBe(true);
    }
  });
});
