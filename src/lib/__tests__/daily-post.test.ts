import { describe, it, expect } from "vitest";
import { buildDailyPostHtml, findSeasonStart, shouldPostToday } from "../daily-post";
import type { ActiveSpecialDate } from "../special-dates-logic";

const stub = (overrides: Partial<ActiveSpecialDate>): ActiveSpecialDate => ({
  def_id: 1, slug: "x", title: "X", kind: "fixed_rule", recurrence_rule: null, recurring: true,
  quip_override: null, scenario_quips: null, background_key: null, effect: "none",
  link_url: null, link_label: null, active: true, occurrence_id: 1,
  start_date: "2026-12-01", end_date: "2026-12-01", status: "confirmed",
  verdict_override: null, outcome_note: null, ...overrides,
});

const spring2 = stub({
  slug: "season-start-spring-2",
  title: "First day of Spring 2",
  scenario_quips: {
    good: "Shitsville is over! Spring 2 is starting the way we'd hoped.",
    rain: "Shitsville's officially over. Someone tell the rain.",
  },
});

// December rules: minTemp 18, wind < 30, rain ≤ 0.1.
const goodWeather = { temperature: 19, windSpeed: 15, rain: 0 }; // good, not "great"
const wetWeather = { temperature: 21, windSpeed: 15, rain: 8 };

describe("daily post", () => {
  it("posts on a good day or a season start, otherwise not", () => {
    expect(shouldPostToday(true, null)).toBe(true);
    expect(shouldPostToday(false, spring2)).toBe(true);
    expect(shouldPostToday(false, null)).toBe(false);
  });

  it("finds the season start even when another occasion is primary", () => {
    expect(findSeasonStart([stub({ slug: "wow" }), spring2])?.slug).toBe("season-start-spring-2");
    expect(findSeasonStart([stub({ slug: "wow" })])).toBeNull();
  });

  it("a bad season start leads with the season and its weather quip, no good-day line", () => {
    const html = buildDailyPostHtml({ date: "2026-12-01", weather: wetWeather, isGood: false, special: spring2, seasonStart: spring2 });
    expect(html).toContain("🌸 First day of Spring 2");
    expect(html).toContain("Someone tell the rain.");
    expect(html).not.toContain("today is a good day");
    // The season's title isn't repeated as a special-date line.
    expect(html.match(/First day of Spring 2/g)).toHaveLength(1);
  });

  it("a good season start has both, with the quip escaped", () => {
    const html = buildDailyPostHtml({ date: "2026-12-01", weather: goodWeather, isGood: true, special: spring2, seasonStart: spring2 });
    expect(html).toContain("the way we&#39;d hoped.");
    expect(html).toContain("And today is a good day!");
  });

  it("an ordinary good day is unchanged apart from escaping", () => {
    const special = stub({ slug: "new-years-day", title: "New Year's Day" });
    const html = buildDailyPostHtml({ date: "2027-01-01", weather: goodWeather, isGood: true, special, seasonStart: null });
    expect(html.startsWith("<p>You can&#39;t beat Wellington on a good day! And today is a good day!</p>")).toBe(true);
    expect(html).toContain("<p>New Year&#39;s Day</p>");
    expect(html).toContain("#Wellington #CYBW #YCBWOAGD");
  });
});
