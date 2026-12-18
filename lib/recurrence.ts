import { addDays, format, getISODay, parseISO } from "date-fns";

/**
 * Expand weekdays into concrete dates inside an inclusive range.
 *
 * @param weekdays ISO weekdays: 1 = Monday ... 7 = Sunday
 * @param start inclusive start date (yyyy-MM-dd)
 * @param end inclusive end date (yyyy-MM-dd)
 * @returns sorted date strings (yyyy-MM-dd) matching any weekday
 */
export function expandRecurrence(weekdays: number[], start: string, end: string): string[] {
  const unique = new Set(weekdays.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7));
  if (unique.size === 0) return [];

  const startDate = parseISO(start);
  const endDate = parseISO(end);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return [];
  if (startDate > endDate) return [];

  // Guard against accidental huge ranges.
  const MAX_DAYS = 366 * 3;
  const out: string[] = [];
  let cursor = startDate;
  for (let i = 0; cursor <= endDate && i < MAX_DAYS; i++) {
    if (unique.has(getISODay(cursor))) out.push(format(cursor, "yyyy-MM-dd"));
    cursor = addDays(cursor, 1);
  }
  return out;
}

/** ISO weekday numbers for the "Mon to Sun" toggle buttons. */
export const WEEKDAY_OPTIONS: { value: number; short: string; long: string }[] = [
  { value: 1, short: "Mon", long: "Monday" },
  { value: 2, short: "Tue", long: "Tuesday" },
  { value: 3, short: "Wed", long: "Wednesday" },
  { value: 4, short: "Thu", long: "Thursday" },
  { value: 5, short: "Fri", long: "Friday" },
  { value: 6, short: "Sat", long: "Saturday" },
  { value: 7, short: "Sun", long: "Sunday" },
];
