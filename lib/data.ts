import type { SupabaseClient } from "@supabase/supabase-js";
import { monthBounds, getWeekStart, addDaysStr, todayString, getWeekDays } from "./dates";
import { computeStreak } from "./streak";
import type { CalendarEntry, LinkType, TaskColor } from "./types";

interface EntryRow {
  id: string;
  task_id: string;
  scheduled_date: string;
  note: string | null;
  tasks:
    | {
        id: string;
        title: string;
        description: string | null;
        color: TaskColor;
        category: string | null;
      }
    | null;
  resources:
    | {
        id: string;
        entry_id: string;
        title: string;
        url: string;
        type: LinkType;
        position: number;
      }[]
    | null;
}

const ENTRY_SELECT = `
  id, task_id, scheduled_date, note,
  tasks ( id, title, description, color, category ),
  resources ( id, entry_id, title, url, type, position )
`;

/** Fetch entries with task and resources for an inclusive date range. */
export async function getEntriesForRange(
  supabase: SupabaseClient,
  start: string,
  end: string,
): Promise<CalendarEntry[]> {
  const { data, error } = await supabase
    .from("entries")
    .select(ENTRY_SELECT)
    .gte("scheduled_date", start)
    .lte("scheduled_date", end)
    .order("scheduled_date", { ascending: true });

  if (error) throw new Error(`Could not load tasks: ${error.message}`);

  return ((data ?? []) as unknown as EntryRow[])
    .filter((row) => row.tasks)
    .map((row) => ({
      id: row.id,
      task_id: row.task_id,
      scheduled_date: row.scheduled_date,
      note: row.note,
      task: row.tasks!,
      resources: [...(row.resources ?? [])].sort((a, b) => a.position - b.position),
    }));
}

/** Entry ids the user completed among the given entries. */
export async function getCompletedEntryIds(
  supabase: SupabaseClient,
  userId: string | null,
  entryIds: string[],
): Promise<Set<string>> {
  if (!userId || entryIds.length === 0) return new Set();
  const { data, error } = await supabase
    .from("completions")
    .select("entry_id")
    .eq("user_id", userId)
    .in("entry_id", entryIds);
  if (error) throw new Error(`Could not load progress: ${error.message}`);
  return new Set((data ?? []).map((row) => row.entry_id as string));
}

export interface ProgressSummary {
  weekCompleted: number;
  weekTotal: number;
  monthCompleted: number;
  monthTotal: number;
  streak: number;
}

/** Week/month totals and current streak for a logged-in user. */
export async function getProgressSummary(
  supabase: SupabaseClient,
  userId: string,
  today: string = todayString(),
): Promise<ProgressSummary> {
  const [{ data: entryRows, error: entryError }, { data: completionRows, error: compError }] =
    await Promise.all([
      supabase.from("entries").select("id, scheduled_date"),
      supabase.from("completions").select("entry_id").eq("user_id", userId),
    ]);

  if (entryError) throw new Error(`Could not load progress: ${entryError.message}`);
  if (compError) throw new Error(`Could not load progress: ${compError.message}`);

  const entries = (entryRows ?? []) as { id: string; scheduled_date: string }[];
  const completed = new Set((completionRows ?? []).map((r) => r.entry_id as string));

  const weekStart = getWeekStart(today);
  const weekEnd = addDaysStr(weekStart, 6);
  const month = monthBounds(today);

  let weekTotal = 0;
  let weekCompleted = 0;
  let monthTotal = 0;
  let monthCompleted = 0;
  const entriesByDate: Record<string, string[]> = {};

  for (const entry of entries) {
    const d = entry.scheduled_date;
    const done = completed.has(entry.id);
    (entriesByDate[d] ??= []).push(entry.id);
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
    streak: computeStreak(today, entriesByDate, completed),
  };
}

/** Group entries by date. */
export function groupByDate(entries: CalendarEntry[]): Record<string, CalendarEntry[]> {
  const map: Record<string, CalendarEntry[]> = {};
  for (const entry of entries) {
    (map[entry.scheduled_date] ??= []).push(entry);
  }
  return map;
}

/** Fetch entries for a single day. */
export async function getEntriesForDay(supabase: SupabaseClient, date: string) {
  return getEntriesForRange(supabase, date, date);
}

/** Fetch entries for a full week starting on weekStart (Monday). */
export async function getEntriesForWeek(supabase: SupabaseClient, weekStart: string) {
  const days = getWeekDays(weekStart);
  return getEntriesForRange(supabase, days[0], days[6]);
}
