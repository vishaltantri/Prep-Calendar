import { describe, expect, it } from "vitest";
import {
  getComingWeekRange,
  getMonthGrid,
  getWeekStart,
  isValidDateString,
  parseMonthParam,
  shiftMonth,
  todayString,
} from "@/lib/dates";
import { detectLinkType, titleFromUrl } from "@/lib/linkType";
import { parseBulkPaste, normalizeUrl } from "@/lib/bulkPaste";
import { linkSchema } from "@/lib/validators";

describe("dates", () => {
  it("computes today in the configured time zone, not UTC", () => {
    // 20:00 UTC is already the next day in Asia/Kolkata (UTC+5:30).
    const eveningUtc = new Date("2026-12-18T20:00:00Z");
    expect(todayString(eveningUtc, "Asia/Kolkata")).toBe("2026-12-19");
    expect(todayString(eveningUtc, "UTC")).toBe("2026-12-18");
    // 18:29 UTC is 23:59 in Asia/Kolkata: still the same day.
    expect(todayString(new Date("2026-12-18T18:29:00Z"), "Asia/Kolkata")).toBe("2026-12-18");
  });

  it("builds a 6-week grid starting on Monday", () => {
    const grid = getMonthGrid("2027-01");
    expect(grid.days).toHaveLength(42);
    expect(grid.days[0]).toBe("2026-12-28"); // Monday before Jan 1
    expect(grid.days[41]).toBe("2027-02-07"); // Sunday
    expect(grid.monthStart).toBe("2027-01-01");
    expect(grid.monthEnd).toBe("2027-01-31");
  });

  it("pads months that need 6 weeks to exactly 42 days", () => {
    const grid = getMonthGrid("2027-08"); // Aug 1 2027 is a Sunday; ends on Tue Aug 31
    expect(grid.days).toHaveLength(42);
  });

  it("navigates months across year boundaries", () => {
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(parseMonthParam("2027-13", "2027-03-05")).toBe("2027-03");
    expect(parseMonthParam(undefined, "2027-03-05")).toBe("2027-03");
  });

  it("computes the coming week (Mon-Sun)", () => {
    // Sunday planning session: the coming week starts tomorrow (Monday).
    expect(getComingWeekRange("2027-01-03")).toEqual({ start: "2027-01-04", end: "2027-01-10" });
    // On Monday, the coming week is the current week.
    expect(getComingWeekRange("2027-01-04")).toEqual({ start: "2027-01-04", end: "2027-01-10" });
    // Mid-week: next Monday.
    expect(getComingWeekRange("2027-01-06")).toEqual({ start: "2027-01-11", end: "2027-01-17" });
  });

  it("finds the Monday of a date", () => {
    expect(getWeekStart("2027-01-06")).toBe("2027-01-04");
    expect(getWeekStart("2027-01-10")).toBe("2027-01-04");
  });

  it("validates date strings", () => {
    expect(isValidDateString("2027-01-05")).toBe(true);
    expect(isValidDateString("2027-02-30")).toBe(false);
    expect(isValidDateString("05-01-2027")).toBe(false);
  });
});

describe("link helpers", () => {
  it("detects link types from domains", () => {
    expect(detectLinkType("https://www.youtube.com/watch?v=abc")).toBe("video");
    expect(detectLinkType("https://youtu.be/abc")).toBe("video");
    expect(detectLinkType("https://leetcode.com/problems/two-sum/")).toBe("problem");
    expect(detectLinkType("https://codeforces.com/problemset/problem/1/A")).toBe("problem");
    expect(detectLinkType("https://medium.com/@me/post")).toBe("article");
    expect(detectLinkType("https://example.com/thing")).toBe("other");
  });

  it("makes a readable title from a URL", () => {
    expect(titleFromUrl("https://leetcode.com/problems/two-sum/")).toBe("two sum");
    expect(titleFromUrl("https://example.com/")).toBe("example.com");
  });

  it("rejects non-http schemes", () => {
    expect(normalizeUrl("  https://example.com/a  ")).toBe("https://example.com/a");
    expect(normalizeUrl("http://example.com")).toBe("http://example.com");
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeUrl("data:text/html,hi")).toBeNull();
    expect(normalizeUrl("example.com")).toBeNull();
    expect(normalizeUrl("")).toBeNull();
  });

  it("parses bulk paste lines with and without titles", () => {
    const parsed = parseBulkPaste(
      [
        "Two Sum | https://leetcode.com/problems/two-sum/",
        "https://www.youtube.com/watch?v=abc",
        "",
        "Bad | javascript:alert(1)",
        "No pipe https://example.com/x?y=1",
      ].join("\n"),
    );
    expect(parsed).toHaveLength(4);
    expect(parsed[0]).toMatchObject({
      title: "Two Sum",
      url: "https://leetcode.com/problems/two-sum/",
      type: "problem",
      valid: true,
    });
    expect(parsed[1]).toMatchObject({ type: "video", valid: true });
    expect(parsed[1].title).toBeTruthy();
    expect(parsed[2]).toMatchObject({ valid: false });
    expect(parsed[3]).toMatchObject({ valid: false });
  });

  it("rejects invalid URLs in the zod link schema", () => {
    const bad = linkSchema.safeParse({
      title: "X",
      url: "javascript:alert(1)",
      type: "article",
    });
    expect(bad.success).toBe(false);

    const good = linkSchema.safeParse({
      title: "  Two Sum  ",
      url: "  https://leetcode.com/problems/two-sum/  ",
      type: "problem",
    });
    expect(good.success).toBe(true);
    if (good.success) {
      expect(good.data.title).toBe("Two Sum");
      expect(good.data.url).toBe("https://leetcode.com/problems/two-sum/");
    }
  });
});
