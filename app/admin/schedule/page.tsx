import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { todayString } from "@/lib/dates";
import { ScheduleForm } from "@/components/admin/schedule-form";
import type { Task } from "@/lib/types";

export const metadata: Metadata = { title: "Schedule" };

export default async function AdminSchedulePage() {
  const { supabase } = await requireAdmin();
  const today = todayString();

  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .is("owner_id", null)
    .eq("archived", false)
    .order("title", { ascending: true });
  if (error) throw new Error(`Could not load tasks: ${error.message}`);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Schedule a task</h1>
        <p className="text-sm text-muted-foreground">
          Pick a task, its weekdays, and a date range. Check the preview, then confirm.
        </p>
      </div>
      <ScheduleForm tasks={(data ?? []) as Task[]} today={today} />
    </div>
  );
}
