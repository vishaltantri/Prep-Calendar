import { describe, expect, it } from "vitest";
import { computeStreak } from "@/lib/streak";

const ids = (entryIds: string[]) => new Set(entryIds);

describe("computeStreak", () => {
  it("returns 0 when there are no entries", () => {
    expect(computeStreak("2027-01-10", {}, new Set())).toBe(0);
  });

  it("counts consecutive fully completed days ending today", () => {
    const entries = {
      "2027-01-08": ["a"],
      "2027-01-09": ["b", "c"],
      "2027-01-10": ["d"],
    };
    expect(computeStreak("2027-01-10", entries, ids(["a", "b", "c", "d"]))).toBe(3);
  });

  it("skips days with no entries without breaking the streak", () => {
    const entries = {
      "2027-01-05": ["a"],
      "2027-01-08": ["b"],
      "2027-01-10": ["c"],
    };
    // Jan 6, 7 and 9 have no entries: do not break or extend.
    expect(computeStreak("2027-01-10", entries, ids(["a", "b", "c"]))).toBe(3);
  });

  it("breaks when a day has an incomplete entry", () => {
    const entries = {
      "2027-01-07": ["a"],
      "2027-01-08": ["b"],
      "2027-01-09": ["c"],
      "2027-01-10": ["d"],
    };
    expect(computeStreak("2027-01-10", entries, ids(["a", "d"]))).toBe(1);
  });

  it("breaks when today has entries and one is not done", () => {
    const entries = {
      "2027-01-09": ["a"],
      "2027-01-10": ["b", "c"],
    };
    expect(computeStreak("2027-01-10", entries, ids(["a", "b"]))).toBe(0);
  });

  it("still counts yesterday when today has no entries", () => {
    const entries = {
      "2027-01-08": ["a"],
      "2027-01-09": ["b"],
    };
    expect(computeStreak("2027-01-10", entries, ids(["a", "b"]))).toBe(2);
  });

  it("ignores future entries", () => {
    const entries = {
      "2027-01-09": ["a"],
      "2027-01-10": ["b"],
      "2027-01-11": ["c"],
    };
    expect(computeStreak("2027-01-10", entries, ids(["a", "b"]))).toBe(2);
  });

  it("counts only days before the first incomplete day going back", () => {
    const entries = {
      "2027-01-06": ["a"],
      "2027-01-07": ["b"],
      "2027-01-08": ["c"],
      "2027-01-09": ["d"],
      "2027-01-10": ["e"],
    };
    expect(computeStreak("2027-01-10", entries, ids(["b", "c", "d", "e"]))).toBe(4);
  });

  it("works across month and year boundaries", () => {
    const entries = {
      "2026-12-30": ["a"],
      "2026-12-31": ["b"],
      "2027-01-01": ["c"],
    };
    expect(computeStreak("2027-01-01", entries, ids(["a", "b", "c"]))).toBe(3);
  });
});
