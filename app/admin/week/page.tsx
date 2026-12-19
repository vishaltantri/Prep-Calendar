import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { getEntriesForWeek } from "@/lib/data";
import { getWeekDays, getWeekStart, isValidDateString, todayString } from "@/lib/dates";
import { WeekPlanner } from "@/components/admin/week-planner";
import type { AdminEntry } from "@/lib/types";

export const metadata: Metadata = { title: "Weekly planner" };

export default async function AdminWeekPage({
  searchParams,
}: {
  searchParams: Promise<{ w?: string }>;
}) {
  const { supabase } = await requireAdmin();
  const params = await searchParams;
  const today = todayString();
  const baseDate = params.w && isValidDateString(params.w) ? params.w : today;
  const weekStart = getWeekStart(baseDate);
  const days = getWeekDays(weekStart);

  const calendarEntries = await getEntriesForWeek(supabase, weekStart);
  const entries: AdminEntry[] = calendarEntries.map((e) => ({
    id: e.id,
    task_id: e.task_id,
    scheduled_date: e.scheduled_date,
    note: e.note,
    owner_id: e.owner_id,
    task: {
      id: e.task.id,
      title: e.task.title,
      color: e.task.color,
      description: e.task.description,
    },
    resources: e.resources,
  }));

  return (
    <WeekPlanner weekStart={weekStart} days={days} entries={entries} today={today} />
  );
}
