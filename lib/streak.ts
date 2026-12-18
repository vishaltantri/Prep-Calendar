import { addDays, format, parseISO } from "date-fns";
import { compareDateStr } from "./dates";

/**
 * Current streak: count back from today through days that have at least one
 * scheduled entry where every entry is completed.
 * - Days with no entries neither break nor extend the streak.
 * - The first day (starting at today) that has entries and is not fully
 *   completed ends the streak.
 *
 * @param today yyyy-MM-dd in the configured app time zone
 * @param entriesByDate map from yyyy-MM-dd to entry ids scheduled that day
 * @param completed set of entry ids the user completed
 */
export function computeStreak(
  today: string,
  entriesByDate: Record<string, string[]>,
  completed: Set<string>,
): number {
  const entryDates = Object.keys(entriesByDate)
    .filter((d) => (entriesByDate[d]?.length ?? 0) > 0)
    .sort(compareDateStr);
  if (entryDates.length === 0) return 0;

  const earliest = entryDates[0];
  let streak = 0;
  let cursor = today;
  const MAX_DAYS = 3660;

  for (let i = 0; i < MAX_DAYS && compareDateStr(cursor, earliest) >= 0; i++) {
    const ids = entriesByDate[cursor];
    if (ids && ids.length > 0) {
      if (ids.every((id) => completed.has(id))) streak++;
      else break;
    }
    cursor = format(addDays(parseISO(cursor), -1), "yyyy-MM-dd");
  }
  return streak;
}
