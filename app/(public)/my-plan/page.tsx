import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ENABLE_PERSONAL_TASKS } from "@/lib/config";
import { getPersonalEntriesForRange, getPersonalTasks } from "@/lib/data";
import { getWeekDays, getWeekStart, isValidDateString, todayString } from "@/lib/dates";
import { MyPlanView } from "@/components/personal/my-plan-view";
import type { AdminEntry, Task } from "@/lib/types";

export const metadata: Metadata = { title: "My Plan" };
export const dynamic = "force-dynamic";

export default async function MyPlanPage({
  searchParams,
}: {
  searchParams: Promise<{ w?: string; new?: string }>;
}) {
  if (!ENABLE_PERSONAL_TASKS) redirect("/calendar");

  const { supabase, user } = await getSession();
  if (!user) redirect("/login?next=/my-plan");

  const params = await searchParams;
  const today = todayString();
  const baseDate = params.w && isValidDateString(params.w) ? params.w : today;
  const weekStart = getWeekStart(baseDate);
  const days = getWeekDays(weekStart);

  const [weekEntries, tasks, entryCountRows] = await Promise.all([
    getPersonalEntriesForRange(supabase, days[0], days[6], user.id),
    getPersonalTasks(supabase, user.id),
    supabase.from("entries").select("task_id").eq("owner_id", user.id),
  ]);
  if (entryCountRows.error) {
    throw new Error(`Could not load your entries: ${entryCountRows.error.message}`);
  }

  const counts = new Map<string, number>();
  for (const row of entryCountRows.data ?? []) {
    const id = row.task_id as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  const entries: AdminEntry[] = weekEntries.map((e) => ({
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

  const tasksWithCounts = tasks.map((task: Task) => ({
    ...task,
    entryCount: counts.get(task.id) ?? 0,
  }));

  return (
    <MyPlanView
      weekStart={weekStart}
      days={days}
      entries={entries}
      tasks={tasksWithCounts}
      today={today}
      openNew={params.new === "1"}
    />
  );
}
