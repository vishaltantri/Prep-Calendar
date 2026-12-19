import type { SupabaseClient } from "@supabase/supabase-js";
import { getWeekStart, addDaysStr, todayString, getWeekDays } from "./dates";
import { computeProgress, type ProgressBreakdown } from "./progress";
import type { CalendarEntry, LinkType, TaskColor, Task } from "./types";

interface EntryRow {
  id: string;
  task_id: string;
  scheduled_date: string;
  note: string | null;
  owner_id: string | null;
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
  id, task_id, scheduled_date, note, owner_id,
  tasks ( id, title, description, color, category ),
  resources ( id, entry_id, title, url, type, position )
`;

function mapRows(data: unknown): CalendarEntry[] {
  return ((data ?? []) as EntryRow[])
    .filter((row) => row.tasks)
    .map((row) => ({
      id: row.id,
      task_id: row.task_id,
      scheduled_date: row.scheduled_date,
      note: row.note,
      owner_id: row.owner_id ?? null,
      task: row.tasks!,
      resources: [...(row.resources ?? [])].sort((a, b) => a.position - b.position),
    }));
}

/** Team entries (owner_id null) only. Used by the landing page and admin pages. */
export async function getEntriesForRange(
  supabase: SupabaseClient,
  start: string,
  end: string,
): Promise<CalendarEntry[]> {
  const { data, error } = await supabase
    .from("entries")
    .select(ENTRY_SELECT)
    .is("owner_id", null)
    .gte("scheduled_date", start)
    .lte("scheduled_date", end)
    .order("scheduled_date", { ascending: true });

  if (error) throw new Error(`Could not load tasks: ${error.message}`);
  return mapRows(data);
}

/** Team entries plus one user's personal entries (two queries, never everyone's). */
export async function getCalendarEntriesForRange(
  supabase: SupabaseClient,
  start: string,
  end: string,
  userId: string | null,
): Promise<CalendarEntry[]> {
  const teamQuery = supabase
    .from("entries")
    .select(ENTRY_SELECT)
    .is("owner_id", null)
    .gte("scheduled_date", start)
    .lte("scheduled_date", end)
    .order("scheduled_date", { ascending: true });

  if (!userId) {
    const { data, error } = await teamQuery;
    if (error) throw new Error(`Could not load tasks: ${error.message}`);
    return mapRows(data);
  }

  const [teamRes, ownRes] = await Promise.all([
    teamQuery,
    supabase
      .from("entries")
      .select(ENTRY_SELECT)
      .eq("owner_id", userId)
      .gte("scheduled_date", start)
      .lte("scheduled_date", end)
      .order("scheduled_date", { ascending: true }),
  ]);
  if (teamRes.error) throw new Error(`Could not load tasks: ${teamRes.error.message}`);
  if (ownRes.error) throw new Error(`Could not load tasks: ${ownRes.error.message}`);

  return [...mapRows(teamRes.data), ...mapRows(ownRes.data)].sort((a, b) => {
    if (a.scheduled_date !== b.scheduled_date) {
      return a.scheduled_date < b.scheduled_date ? -1 : 1;
    }
    // Team tasks first, then personal tasks.
    const aPersonal = a.owner_id !== null ? 1 : 0;
    const bPersonal = b.owner_id !== null ? 1 : 0;
    return aPersonal - bPersonal;
  });
}

/** One user's personal entries for a range (explicit owner filter). */
export async function getPersonalEntriesForRange(
  supabase: SupabaseClient,
  start: string,
  end: string,
  ownerId: string,
): Promise<CalendarEntry[]> {
  const { data, error } = await supabase
    .from("entries")
    .select(ENTRY_SELECT)
    .eq("owner_id", ownerId)
    .gte("scheduled_date", start)
    .lte("scheduled_date", end)
    .order("scheduled_date", { ascending: true });
  if (error) throw new Error(`Could not load tasks: ${error.message}`);
  return mapRows(data);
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

/**
 * Entries that count for one user: team entries plus that user's own personal
 * entries. An explicit filter keeps an admin's view to their own personal rows.
 */
export async function getUserProgressData(
  supabase: SupabaseClient,
  userId: string,
  today: string = todayString(),
): Promise<{ progress: ProgressBreakdown; entries: { id: string; scheduled_date: string; owner_id: string | null }[]; completed: Set<string> }> {
  const [teamRes, ownRes, compRes] = await Promise.all([
    supabase.from("entries").select("id, scheduled_date, owner_id").is("owner_id", null),
    supabase.from("entries").select("id, scheduled_date, owner_id").eq("owner_id", userId),
    supabase.from("completions").select("entry_id").eq("user_id", userId),
  ]);
  if (teamRes.error) throw new Error(`Could not load progress: ${teamRes.error.message}`);
  if (ownRes.error) throw new Error(`Could not load progress: ${ownRes.error.message}`);
  if (compRes.error) throw new Error(`Could not load progress: ${compRes.error.message}`);

  const entries = [
    ...((teamRes.data ?? []) as { id: string; scheduled_date: string; owner_id: string | null }[]),
    ...((ownRes.data ?? []) as { id: string; scheduled_date: string; owner_id: string | null }[]),
  ];
  const completed = new Set((compRes.data ?? []).map((r) => r.entry_id as string));
  return { progress: computeProgress(entries, completed, today), entries, completed };
}

/** Week/month totals and current streak for a logged-in user (team + own personal). */
export async function getProgressSummary(
  supabase: SupabaseClient,
  userId: string,
  today: string = todayString(),
): Promise<ProgressSummary> {
  const { progress } = await getUserProgressData(supabase, userId, today);
  return {
    weekCompleted: progress.all.weekCompleted,
    weekTotal: progress.all.weekTotal,
    monthCompleted: progress.all.monthCompleted,
    monthTotal: progress.all.monthTotal,
    streak: progress.all.streak,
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

/** Team entries for a single day. */
export async function getEntriesForDay(supabase: SupabaseClient, date: string) {
  return getEntriesForRange(supabase, date, date);
}

/** Team entries for a full week starting on weekStart (Monday). */
export async function getEntriesForWeek(supabase: SupabaseClient, weekStart: string) {
  const days = getWeekDays(weekStart);
  return getEntriesForRange(supabase, days[0], days[6]);
}

/** Team tasks (owner_id null) for pickers and admin lists. */
export async function getTeamTasks(supabase: SupabaseClient): Promise<Task[]> {
  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .is("owner_id", null)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load tasks: ${error.message}`);
  return (data ?? []) as Task[];
}

/** One user's personal tasks. */
export async function getPersonalTasks(
  supabase: SupabaseClient,
  ownerId: string,
): Promise<Task[]> {
  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load tasks: ${error.message}`);
  return (data ?? []) as Task[];
}

/** Completions for a date range are not needed; keep helper exports above minimal. */
export { getWeekStart, addDaysStr };
