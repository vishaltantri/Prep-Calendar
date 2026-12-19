import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { TaskManager, type TaskWithCount } from "@/components/admin/task-manager";
import type { Task } from "@/lib/types";

export const metadata: Metadata = { title: "Tasks" };

export default async function AdminTasksPage() {
  const { supabase } = await requireAdmin();

  const [{ data: taskRows, error: taskError }, { data: entryRows, error: entryError }] =
    await Promise.all([
      supabase
        .from("tasks")
        .select("*")
        .is("owner_id", null)
        .order("created_at", { ascending: true }),
      supabase.from("entries").select("task_id").is("owner_id", null),
    ]);

  if (taskError) throw new Error(`Could not load tasks: ${taskError.message}`);
  if (entryError) throw new Error(`Could not load entries: ${entryError.message}`);

  const counts = new Map<string, number>();
  for (const row of entryRows ?? []) {
    const id = row.task_id as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  const tasks: TaskWithCount[] = ((taskRows ?? []) as Task[]).map((task) => ({
    ...task,
    entryCount: counts.get(task.id) ?? 0,
  }));

  return <TaskManager tasks={tasks} />;
}
