import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  getISODay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { APP_TIMEZONE, WEEK_START } from "./config";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Today's date (yyyy-MM-dd) in the configured time zone. */
export function todayString(now: Date = new Date(), timeZone: string = APP_TIMEZONE): string {
  // en-CA formats dates as yyyy-MM-dd
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function isValidDateString(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const d = parseISO(value);
  return !Number.isNaN(d.getTime()) && format(d, "yyyy-MM-dd") === value;
}

export function toDateString(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function addDaysStr(dateStr: string, days: number): string {
  return toDateString(addDays(parseISO(dateStr), days));
}

export function weekdayOf(dateStr: string): number {
  return getISODay(parseISO(dateStr));
}

export function compareDateStr(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** First day of the week that contains dateStr. */
export function getWeekStart(dateStr: string): string {
  return toDateString(startOfWeek(parseISO(dateStr), { weekStartsOn: WEEK_START }));
}

export function getWeekDays(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysStr(weekStart, i));
}

export function shiftWeek(weekStart: string, weeks: number): string {
  return addDaysStr(weekStart, weeks * 7);
}

/** Default range for the Sunday planning session: the coming Monday to Sunday. */
export function getComingWeekRange(today: string): { start: string; end: string } {
  const ws = getWeekStart(today);
  const start = ws === today ? ws : addDaysStr(ws, 7);
  return { start, end: addDaysStr(start, 6) };
}

/** Month param for a date, e.g. 2027-01. */
export function monthParamOf(dateStr: string): string {
  return dateStr.slice(0, 7);
}

/** Validates ?m=yyyy-MM; falls back to the month of `today`. */
export function parseMonthParam(value: string | undefined, today: string): string {
  if (value && MONTH_RE.test(value)) return value;
  return monthParamOf(today);
}

export function shiftMonth(month: string, delta: number): string {
  const d = parseISO(`${month}-01`);
  const next = new Date(d.getFullYear(), d.getMonth() + delta, 1);
  return format(next, "yyyy-MM");
}

export function monthLabel(month: string): string {
  return format(parseISO(`${month}-01`), "MMMM yyyy");
}

export interface MonthGrid {
  month: string;
  /** 42 date strings (6 weeks, padded at the end if needed). */
  days: string[];
  rangeStart: string;
  rangeEnd: string;
  monthStart: string;
  monthEnd: string;
}

/** Visible 6-week grid for a month, including leading/trailing days. */
export function getMonthGrid(month: string): MonthGrid {
  const first = parseISO(`${month}-01`);
  const monthStartDate = startOfMonth(first);
  const monthEndDate = endOfMonth(first);
  const gridStart = startOfWeek(monthStartDate, { weekStartsOn: WEEK_START });
  let gridEnd = endOfWeek(monthEndDate, { weekStartsOn: WEEK_START });
  // Pad to exactly 6 weeks (42 days)
  while (eachDayOfInterval({ start: gridStart, end: gridEnd }).length < 42) {
    gridEnd = addDays(gridEnd, 1);
  }
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd }).map(toDateString);
  return {
    month,
    days,
    rangeStart: days[0],
    rangeEnd: days[days.length - 1],
    monthStart: toDateString(monthStartDate),
    monthEnd: toDateString(monthEndDate),
  };
}

/** Weekday header labels, starting on WEEK_START. */
export function weekdayLabels(): { short: string; long: string }[] {
  const base = [
    { short: "Mon", long: "Monday" },
    { short: "Tue", long: "Tuesday" },
    { short: "Wed", long: "Wednesday" },
    { short: "Thu", long: "Thursday" },
    { short: "Fri", long: "Friday" },
    { short: "Sat", long: "Saturday" },
    { short: "Sun", long: "Sunday" },
  ];
  return WEEK_START === 1 ? base : [base[6], ...base.slice(0, 6)];
}

/** Weekday label for a date (yyyy-MM-dd). */
export function weekdayShort(dateStr: string): string {
  const names = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return names[getISODay(parseISO(dateStr))];
}

export function dayOfMonth(dateStr: string): string {
  return dateStr.slice(8, 10);
}

export function isSameMonthStr(dateStr: string, month: string): boolean {
  return isSameMonth(parseISO(dateStr), parseISO(`${month}-01`));
}

/** Human date, e.g. "Mon, Jan 5, 2027". */
export function formatFullDate(dateStr: string): string {
  return format(parseISO(dateStr), "EEE, MMM d, yyyy");
}

/** Short date, e.g. "Jan 5". */
export function formatShortDate(dateStr: string): string {
  return format(parseISO(dateStr), "MMM d");
}

/** Aria label, e.g. "January 5, 2 tasks". */
export function dayAriaLabel(dateStr: string, taskCount: number): string {
  const label = format(parseISO(dateStr), "MMMM d");
  const tasks = taskCount === 1 ? "1 task" : `${taskCount} tasks`;
  return `${label}, ${tasks}`;
}

/** Start and end of the calendar month that contains dateStr. */
export function monthBounds(dateStr: string): { start: string; end: string } {
  const d = parseISO(dateStr);
  return { start: toDateString(startOfMonth(d)), end: toDateString(endOfMonth(d)) };
}
