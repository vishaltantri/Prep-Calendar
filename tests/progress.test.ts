import { describe, expect, it } from "vitest";
import { completionPercent, computeProgress, type ProgressEntry } from "@/lib/progress";
import {
  filterEntriesByScope,
  isOwnEntry,
  isPersonalEntry,
  normalizeCalendarScope,
  normalizeScope,
} from "@/lib/scope";

describe("scope helpers", () => {
  it("normalizes the calendar scope", () => {
    expect(normalizeCalendarScope("team", true)).toBe("team");
    expect(normalizeCalendarScope("mine", true)).toBe("mine");
    expect(normalizeCalendarScope("mine", false)).toBe("all");
    expect(normalizeCalendarScope("all", true)).toBe("all");
    expect(normalizeCalendarScope(undefined, true)).toBe("all");
    expect(normalizeCalendarScope("unknown", true)).toBe("all");
    expect(normalizeCalendarScope(["mine", "team"], true)).toBe("mine");
  });

  it("normalizes the action scope", () => {
    expect(normalizeScope("personal")).toBe("personal");
    expect(normalizeScope("team")).toBe("team");
    expect(normalizeScope(undefined)).toBe("team");
    expect(normalizeScope("admin")).toBe("team");
  });

  it("detects personal and own entries", () => {
    expect(isPersonalEntry({ owner_id: null })).toBe(false);
    expect(isPersonalEntry({ owner_id: "u1" })).toBe(true);
    expect(isOwnEntry({ owner_id: "u1" }, "u1")).toBe(true);
    expect(isOwnEntry({ owner_id: "u1" }, "u2")).toBe(false);
    expect(isOwnEntry({ owner_id: null }, "u1")).toBe(false);
    expect(isOwnEntry({ owner_id: "u1" }, null)).toBe(false);
  });

  it("filters entries by scope", () => {
    const entries = [
      { id: "t", owner_id: null },
      { id: "a", owner_id: "u1" },
      { id: "b", owner_id: "u2" },
    ];
    expect(filterEntriesByScope(entries, "all", "u1").map((e) => e.id)).toEqual(["t", "a", "b"]);
    expect(filterEntriesByScope(entries, "team", "u1").map((e) => e.id)).toEqual(["t"]);
    expect(filterEntriesByScope(entries, "mine", "u1").map((e) => e.id)).toEqual(["a"]);
    expect(filterEntriesByScope(entries, "mine", "u2").map((e) => e.id)).toEqual(["b"]);
    expect(filterEntriesByScope(entries, "mine", null)).toEqual([]);
  });
});

describe("completionPercent", () => {
  it("rounds to a whole percentage", () => {
    expect(completionPercent(1, 3)).toBe(33);
    expect(completionPercent(2, 3)).toBe(67);
    expect(completionPercent(0, 4)).toBe(0);
    expect(completionPercent(4, 4)).toBe(100);
  });

  it("returns 0 when nothing is scheduled", () => {
    expect(completionPercent(0, 0)).toBe(0);
  });
});

const TODAY = "2027-01-13"; // Wednesday; the week is Mon Jan 11 - Sun Jan 17.

describe("computeProgress", () => {
  const entries: ProgressEntry[] = [
    { id: "t0", scheduled_date: "2027-01-05", owner_id: null }, // earlier this month
    { id: "t1", scheduled_date: "2027-01-11", owner_id: null },
    { id: "t2", scheduled_date: "2027-01-12", owner_id: null },
    { id: "p1", scheduled_date: "2027-01-12", owner_id: "u1" },
    { id: "t3", scheduled_date: "2027-01-13", owner_id: null },
    { id: "p2", scheduled_date: "2027-01-13", owner_id: "u1" },
  ];
  const completed = new Set(["t1", "t3", "p1", "p2"]);

  it("splits team and personal week, month and overall numbers", () => {
    const progress = computeProgress(entries, completed, TODAY);

    expect(progress.all.weekCompleted).toBe(4);
    expect(progress.all.weekTotal).toBe(5);
    expect(progress.all.monthCompleted).toBe(4);
    expect(progress.all.monthTotal).toBe(6);
    expect(progress.all.completionRate).toBe(67);
    expect(progress.all.overallCompleted).toBe(4);
    expect(progress.all.overallTotal).toBe(6);

    expect(progress.team.weekCompleted).toBe(2);
    expect(progress.team.weekTotal).toBe(3);
    expect(progress.team.monthCompleted).toBe(2);
    expect(progress.team.monthTotal).toBe(4);
    expect(progress.team.completionRate).toBe(50);
    expect(progress.team.overallCompleted).toBe(2);
    expect(progress.team.overallTotal).toBe(4);

    expect(progress.personal.weekCompleted).toBe(2);
    expect(progress.personal.weekTotal).toBe(2);
    expect(progress.personal.monthCompleted).toBe(2);
    expect(progress.personal.monthTotal).toBe(2);
    expect(progress.personal.completionRate).toBe(100);
    expect(progress.personal.overallCompleted).toBe(2);
    expect(progress.personal.overallTotal).toBe(2);
  });

  it("computes streaks with mixed team and personal entries", () => {
    const progress = computeProgress(entries, completed, TODAY);
    // Jan 13: t3 + p2 done. Jan 12: t2 is not done, so the combined streak stops at 1.
    expect(progress.all.streak).toBe(1);
    // Team: Jan 13 done, Jan 12 has t2 not done.
    expect(progress.team.streak).toBe(1);
    // Personal: Jan 13 and Jan 12 are done; Jan 11 has no personal entry.
    expect(progress.personal.streak).toBe(2);
  });

  it("returns zeroes when there are no entries", () => {
    const progress = computeProgress([], new Set(), TODAY);
    for (const scope of [progress.all, progress.team, progress.personal]) {
      expect(scope.weekTotal).toBe(0);
      expect(scope.monthTotal).toBe(0);
      expect(scope.completionRate).toBe(0);
      expect(scope.streak).toBe(0);
    }
  });
});
