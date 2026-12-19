import { addDaysStr, getWeekStart, monthBounds } from "./dates";
import { computeStreak } from "./streak";

export interface ProgressEntry {
  id: string;
  scheduled_date: string;
  owner_id: string | null;
}

export interface ScopeProgress {
  weekCompleted: number;
  weekTotal: number;
  monthCompleted: number;
  monthTotal: number;
  /** All completed entries / all scheduled entries, as a 0-100 percentage. */
  completionRate: number;
  overallTotal: number;
  overallCompleted: number;
  /** Consecutive fully completed days for this scope. */
  streak: number;
}

export interface ProgressBreakdown {
  all: ScopeProgress;
  team: ScopeProgress;
  personal: ScopeProgress;
}

/** Rounded percentage (0-100). Returns 0 when there is nothing scheduled. */
export function completionPercent(completed: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((completed / total) * 100);
}

function summarize(
  entries: ProgressEntry[],
  completed: Set<string>,
  today: string,
): ScopeProgress {
  const weekStart = getWeekStart(today);
  const weekEnd = addDaysStr(weekStart, 6);
  const month = monthBounds(today);

  let weekTotal = 0;
  let weekCompleted = 0;
  let monthTotal = 0;
  let monthCompleted = 0;
  let total = 0;
  let totalCompleted = 0;
  const entriesByDate: Record<string, string[]> = {};

  for (const entry of entries) {
    const d = entry.scheduled_date;
    const done = completed.has(entry.id);
    (entriesByDate[d] ??= []).push(entry.id);
    total++;
    if (done) totalCompleted++;
    if (d >= weekStart && d <= weekEnd) {
      weekTotal++;
      if (done) weekCompleted++;
    }
    if (d >= month.start && d <= month.end) {
      monthTotal++;
      if (done) monthCompleted++;
    }
  }

  return {
    weekCompleted,
    weekTotal,
    monthCompleted,
    monthTotal,
    completionRate: completionPercent(totalCompleted, total),
    overallTotal: total,
    overallCompleted: totalCompleted,
    streak: computeStreak(today, entriesByDate, completed),
  };
}

/**
 * Week, month, overall completion rate and streak.
 * `entries` may mix team entries (owner_id null) and personal entries; the
 * breakdown reports both together ("all") and each kind separately.
 */
export function computeProgress(
  entries: ProgressEntry[],
  completed: Set<string>,
  today: string,
): ProgressBreakdown {
  const team = entries.filter((e) => e.owner_id === null);
  const personal = entries.filter((e) => e.owner_id !== null);
  return {
    all: summarize(entries, completed, today),
    team: summarize(team, completed, today),
    personal: summarize(personal, completed, today),
  };
}
