"use client";

import { ScheduleForm } from "@/components/admin/schedule-form";
import { TaskManager, type TaskWithCount } from "@/components/admin/task-manager";
import { WeekPlanner } from "@/components/admin/week-planner";
import type { AdminEntry } from "@/lib/types";

export function MyPlanView({
  weekStart,
  days,
  entries,
  tasks,
  today,
  openNew,
}: {
  weekStart: string;
  days: string[];
  entries: AdminEntry[];
  tasks: TaskWithCount[];
  today: string;
  openNew: boolean;
}) {
  const activeTasks = tasks.filter((t) => !t.archived);

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-3 py-6 sm:px-6 sm:py-10">
      <WeekPlanner
        weekStart={weekStart}
        days={days}
        entries={entries}
        today={today}
        scope="personal"
        heading="My plan"
        basePath="/my-plan"
        headingLevel="h1"
      />

      <section aria-label="Schedule a personal task" className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Schedule</h2>
          <p className="text-sm text-muted-foreground">
            Pick one of your tasks, its weekdays and a date range.
          </p>
        </div>
        <ScheduleForm tasks={activeTasks} today={today} scope="personal" />
      </section>

      <section aria-label="My tasks">
        <TaskManager
          tasks={tasks}
          scope="personal"
          heading="My tasks"
          headingLevel="h2"
          subheading="Your own tasks, with a maximum of 20 active tasks."
          emptyText="No personal tasks yet. Create your first one, like a side project or a book."
          autoOpenNew={openNew}
        />
      </section>
    </div>
  );
}
