import { describe, it, expect } from "vitest";
import { assertPublicHttpsUrl } from "../http-signatures";
import { clientAddress } from "../vote-rate-limit";

describe("assertPublicHttpsUrl", () => {
  it("allows ordinary public https URLs", () => {
    expect(assertPublicHttpsUrl("https://mastodon.nz/users/Pat").host).toBe("mastodon.nz");
    expect(assertPublicHttpsUrl("https://bsky.brid.gy/bsky.brid.gy#main-key").hostname).toBe("bsky.brid.gy");
  });

  it.each([
    "http://mastodon.nz/users/Pat",
    "ftp://example.com/x",
    "https://localhost/actor",
    "https://127.0.0.1/actor",
    "https://169.254.169.254/latest/meta-data",
    "https://2130706433/",
    "https://0x7f.0.0.1/",
    "https://[::1]/actor",
    "https://metadata.internal/",
    "https://printer.local/",
    "https://intranet/",
    "https://localhost./",
    "https://metadata.internal./",
  ])("refuses %s", (url) => {
    expect(() => assertPublicHttpsUrl(url)).toThrow();
  });
});

describe("clientAddress", () => {
  it("prefers Vercel's x-real-ip, then the first forwarded address", () => {
    expect(clientAddress(new Headers({ "x-real-ip": "1.2.3.4", "x-forwarded-for": "5.6.7.8" }))).toBe("1.2.3.4");
    expect(clientAddress(new Headers({ "x-forwarded-for": "5.6.7.8, 10.0.0.1" }))).toBe("5.6.7.8");
    expect(clientAddress(new Headers())).toBeNull();
  });
});
