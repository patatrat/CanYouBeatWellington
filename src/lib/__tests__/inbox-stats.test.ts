import { describe, it, expect } from "vitest";
import { inboxStatField, summariseInboxStats } from "../inbox-stats";

describe("inbox stats", () => {
  it("labels by claimed sender host, activity type and outcome", () => {
    expect(inboxStatField({ type: "Delete", actor: "https://spam.example/users/x" }, "deleted-account")).toBe(
      "spam.example|Delete|deleted-account",
    );
    expect(inboxStatField({ type: "Follow", actor: { id: "https://mastodon.nz/users/a" } }, "ok")).toBe(
      "mastodon.nz|Follow|ok",
    );
  });

  it("copes with junk bodies", () => {
    expect(inboxStatField(null, "bad-json")).toBe("unknown|unknown|bad-json");
    expect(inboxStatField({ type: "<script>|x", actor: "not a url" }, "bad-signature")).toBe(
      "unknown|scriptx|bad-signature",
    );
  });

  it("merges days, biggest first", () => {
    const rows = summariseInboxStats([{ "a|Delete|deleted-account": 3, "b|Follow|ok": 1 }, null, { "a|Delete|deleted-account": "2" }]);
    expect(rows).toEqual([
      { host: "a", type: "Delete", outcome: "deleted-account", count: 5 },
      { host: "b", type: "Follow", outcome: "ok", count: 1 },
    ]);
  });
});
