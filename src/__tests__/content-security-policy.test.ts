import { describe, it, expect, vi, afterEach } from "vitest";
// @ts-expect-error -- untyped compiled module
import { pathToRegexp as untypedPathToRegexp } from "next/dist/compiled/path-to-regexp";
import nextConfig, { contentSecurityPolicy, WIDGET_CSP } from "../../next.config";
import vercel from "../../vercel.json";

const pathToRegexp = untypedPathToRegexp as (source: string) => RegExp;

afterEach(() => vi.unstubAllEnvs());

describe("Content-Security-Policy", () => {
  it("allows Vercel's toolbar on previews only", () => {
    expect(contentSecurityPolicy(false)).toMatch(/vercel\.live.*pusher/);
    expect(contentSecurityPolicy(true)).not.toMatch(/vercel|pusher/);
    expect(contentSecurityPolicy(true)).toContain("connect-src 'self' https://analytics.radomski.co.nz;");
  });

  // The values of one header on a path, from every rule that matches it.
  async function sent(key: string, path: string) {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_ENV", "production");
    return [...(await nextConfig.headers!()), ...vercel.headers]
      .filter((rule) => pathToRegexp(rule.source).test(path))
      .flatMap((rule) => rule.headers.filter((h) => h.key === key).map((h) => h.value));
  }

  it("stops other sites framing any page but the widget", async () => {
    expect(contentSecurityPolicy(true)).toContain("frame-ancestors 'self';");
    for (const path of ["/", "/about", "/embed", "/widgets", "/widget/x", "/x/widget", "/wrapped/2026", "/actor/inbox"]) {
      expect(await sent("Content-Security-Policy", path)).toEqual([contentSecurityPolicy(true)]);
      expect(await sent("X-Frame-Options", path)).toEqual(["SAMEORIGIN"]);
    }
  });

  it("lets any site frame the widget, which can run no scripts", async () => {
    expect(await sent("Content-Security-Policy", "/widget")).toEqual([WIDGET_CSP]);
    expect(await sent("X-Frame-Options", "/widget")).toEqual([]);
    expect(await sent("X-Content-Type-Options", "/widget")).toEqual(["nosniff"]);
    expect(WIDGET_CSP).toMatch(/^default-src 'none'.*frame-ancestors \*$/);
    expect(WIDGET_CSP).not.toContain("script-src");
  });
});
