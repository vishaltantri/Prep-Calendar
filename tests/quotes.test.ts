import { describe, expect, it } from "vitest";
import { QUOTES, QUOTE_START_DATE, getQuoteForDate } from "@/lib/quotes";

const IST = "Asia/Kolkata";

describe("getQuoteForDate", () => {
  it("returns the same quote for the same date", () => {
    const a = getQuoteForDate(new Date("2027-03-15T06:00:00Z"), IST);
    const b = getQuoteForDate(new Date("2027-03-15T18:00:00Z"), IST);
    expect(a).toBe(b);
    expect(QUOTES).toContain(a);
  });

  it("returns the next quote on the next day", () => {
    const day1 = getQuoteForDate(new Date("2027-03-15T06:00:00Z"), IST);
    const day2 = getQuoteForDate(new Date("2027-03-16T06:00:00Z"), IST);
    expect(day2).toBe(QUOTES[(QUOTES.indexOf(day1) + 1) % QUOTES.length]);
  });

  it("uses the start date as index 0 and wraps after the last quote", () => {
    // 2027-01-01 12:00 IST
    expect(getQuoteForDate(new Date(`${QUOTE_START_DATE}T06:30:00Z`), IST)).toBe(QUOTES[0]);
    const lastDay = new Date("2027-01-01T06:30:00Z");
    lastDay.setUTCDate(lastDay.getUTCDate() + QUOTES.length - 1);
    const nextDay = new Date(lastDay);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    expect(getQuoteForDate(lastDay, IST)).toBe(QUOTES[QUOTES.length - 1]);
    expect(getQuoteForDate(nextDay, IST)).toBe(QUOTES[0]);
  });

  it("changes at midnight in the given time zone, not at UTC midnight", () => {
    // 23:30 IST on 2027-01-10 and 00:30 IST on 2027-01-11
    const lateIst = new Date("2027-01-10T18:00:00Z"); // 23:30 IST
    const earlyIst = new Date("2027-01-10T19:00:00Z"); // 00:30 IST next day
    expect(getQuoteForDate(lateIst, IST)).toBe(QUOTES[9]);
    expect(getQuoteForDate(earlyIst, IST)).toBe(QUOTES[10]);
    // The same two moments are still the same day in UTC.
    expect(getQuoteForDate(lateIst, "UTC")).toBe(QUOTES[9]);
    expect(getQuoteForDate(earlyIst, "UTC")).toBe(QUOTES[9]);
  });
});
