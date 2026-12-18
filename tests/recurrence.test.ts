import { describe, expect, it } from "vitest";
import { expandRecurrence } from "@/lib/recurrence";

describe("expandRecurrence", () => {
  it("returns Mon, Wed, Fri dates in a range", () => {
    // 2027-01-01 is a Friday.
    expect(expandRecurrence([1, 3, 5], "2027-01-01", "2027-01-10")).toEqual([
      "2027-01-01",
      "2027-01-04",
      "2027-01-06",
      "2027-01-08",
    ]);
  });

  it("sorts results even when weekdays are unsorted and duplicated", () => {
    expect(expandRecurrence([5, 1, 5, 3], "2027-01-04", "2027-01-10")).toEqual([
      "2027-01-04",
      "2027-01-06",
      "2027-01-08",
    ]);
  });

  it("handles a month boundary", () => {
    // Mondays between 2026-12-28 and 2027-01-04.
    expect(expandRecurrence([1], "2026-12-28", "2027-01-04")).toEqual([
      "2026-12-28",
      "2027-01-04",
    ]);
  });

  it("handles a year boundary", () => {
    // Fridays between 2026-12-28 and 2027-01-08: Jan 1 and Jan 8 2027.
    expect(expandRecurrence([5], "2026-12-28", "2027-01-08")).toEqual([
      "2027-01-01",
      "2027-01-08",
    ]);
  });

  it("handles a single-day range that matches", () => {
    // 2027-01-04 is a Monday.
    expect(expandRecurrence([1], "2027-01-04", "2027-01-04")).toEqual(["2027-01-04"]);
  });

  it("handles a single-day range that does not match", () => {
    expect(expandRecurrence([3], "2027-01-04", "2027-01-04")).toEqual([]);
  });

  it("supports Sunday as weekday 7", () => {
    expect(expandRecurrence([7], "2027-01-04", "2027-01-10")).toEqual(["2027-01-10"]);
  });

  it("returns an empty list for an inverted range", () => {
    expect(expandRecurrence([1, 3, 5], "2027-01-10", "2027-01-01")).toEqual([]);
  });

  it("returns an empty list for no weekdays or invalid weekdays", () => {
    expect(expandRecurrence([], "2027-01-01", "2027-01-10")).toEqual([]);
    expect(expandRecurrence([0, 8, 2.5], "2027-01-01", "2027-01-10")).toEqual([]);
  });

  it("returns an empty list for invalid dates", () => {
    expect(expandRecurrence([1], "not-a-date", "2027-01-10")).toEqual([]);
    expect(expandRecurrence([1], "2027-02-30", "2027-03-10")).toEqual([]);
    expect(expandRecurrence([1], "2027-03-01", "2027-13-01")).toEqual([]);
  });

  it("handles a leap-year February", () => {
    // Mondays in Feb 2028 (2028 is a leap year).
    expect(expandRecurrence([1], "2028-02-01", "2028-02-29")).toEqual([
      "2028-02-07",
      "2028-02-14",
      "2028-02-21",
      "2028-02-28",
    ]);
  });
});
