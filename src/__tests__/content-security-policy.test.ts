import { describe, it, expect, vi, afterEach } from "vitest";
import nextConfig, { contentSecurityPolicy } from "../../next.config";

afterEach(() => vi.unstubAllEnvs());

describe("Content-Security-Policy", () => {
  it("allows Vercel's toolbar on previews only", () => {
    expect(contentSecurityPolicy(false)).toMatch(/vercel\.live.*pusher/);
    expect(contentSecurityPolicy(true)).not.toMatch(/vercel|pusher/);
    expect(contentSecurityPolicy(true)).toContain("connect-src 'self' https://analytics.radomski.co.nz;");
  });

  it("is sent on every path on Vercel", async () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(await nextConfig.headers!()).toEqual([
      { source: "/:path*", headers: [{ key: "Content-Security-Policy", value: contentSecurityPolicy(true) }] },
    ]);
  });
});
