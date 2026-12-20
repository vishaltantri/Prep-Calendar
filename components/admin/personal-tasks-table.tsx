"use client";

import * as React from "react";
import { ChevronRight, Link2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ResourceLink } from "@/components/calendar/link-list";
import { colorClass } from "@/lib/colors";
import { formatFullDate, formatShortDate, weekdayShort } from "@/lib/dates";
import type { Resource, TaskColor } from "@/lib/types";

export interface AdminPersonalTaskEntry {
  id: string;
  scheduled_date: string;
  resources: Resource[];
  completed: boolean;
}

export interface AdminPersonalTask {
  id: string;
  title: string;
  description: string | null;
  color: TaskColor;
  category: string | null;
  archived: boolean;
  entries: AdminPersonalTaskEntry[];
}

function rangeLabel(entries: AdminPersonalTaskEntry[]): string {
  if (entries.length === 0) return "No days scheduled";
  const sorted = [...entries].sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
  const first = sorted[0].scheduled_date;
  const last = sorted[sorted.length - 1].scheduled_date;
  if (first === last) return `${weekdayShort(first)} ${formatShortDate(first)}`;
  return `${formatShortDate(first)} - ${formatShortDate(last)} (${sorted.length} ${
    sorted.length === 1 ? "day" : "days"
  })`;
}

const GRID = "md:grid-cols-[minmax(0,1fr)_190px_70px_90px_24px]";

export function PersonalTasksTable({ tasks }: { tasks: AdminPersonalTask[] }) {
  const [openTaskId, setOpenTaskId] = React.useState<string | null>(null);
  const openTask = openTaskId ? (tasks.find((t) => t.id === openTaskId) ?? null) : null;

  if (tasks.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground sm:py-10">
          No personal tasks yet.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-2">
      <div
        className={`hidden ${GRID} gap-3 px-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:grid`}
      >
        <span>Task</span>
        <span className="whitespace-nowrap">Scheduled days</span>
        <span>Links</span>
        <span>Status</span>
        <span />
      </div>

      <ul className="space-y-2">
        {tasks.map((task) => {
          const entries = [...task.entries].sort((a, b) =>
            a.scheduled_date.localeCompare(b.scheduled_date),
          );
          const linkCount = entries.reduce((sum, e) => sum + e.resources.length, 0);
          return (
            <li key={task.id}>
              <Card>
                <CardContent className="p-0 sm:p-0">
                  <button
                    type="button"
                    onClick={() => setOpenTaskId(task.id)}
                    aria-label={`View entries for ${task.title}`}
                    className={`grid w-full gap-2 p-4 text-left transition hover:bg-muted/40 sm:gap-3 ${GRID} md:items-center`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={`${colorClass(task.color)} task-dot h-2 w-2 shrink-0 rounded-full`}
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{task.title}</span>
                        {task.category && (
                          <span className="block truncate text-xs text-muted-foreground">
                            {task.category}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="min-w-0 text-xs text-muted-foreground">
                      <span className="mr-1 md:hidden">Days: </span>
                      {rangeLabel(entries)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Link2 className="h-3.5 w-3.5" />
                      <span className="mr-1 md:hidden">Links: </span>
                      {linkCount}
                    </span>
                    <span className="text-xs">
                      {task.archived ? (
                        <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground">
                          Archived
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Active</span>
                      )}
                    </span>
                    <ChevronRight className="hidden h-4 w-4 text-muted-foreground md:block" />
                  </button>
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ul>

      <Sheet
        open={openTask !== null}
        onOpenChange={(open) => {
          if (!open) setOpenTaskId(null);
        }}
      >
        <SheetContent side="right" title={openTask?.title ?? "Personal task"}>
          {openTask && (
            <div className="space-y-4 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-1.5">
                {openTask.category && (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                    {openTask.category}
                  </span>
                )}
                {openTask.archived && (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                    Archived
                  </span>
                )}
              </div>
              {openTask.description && (
                <p className="text-sm text-muted-foreground">{openTask.description}</p>
              )}

              {openTask.entries.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                  No scheduled days yet.
                </p>
              ) : (
                <ul className="space-y-3">
                  {[...openTask.entries]
                    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date))
                    .map((entry) => (
                      <li key={entry.id} className="rounded-xl border border-border p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium">
                            {formatFullDate(entry.scheduled_date)}
                          </p>
                          <span className="text-xs text-muted-foreground">
                            {entry.completed ? "Done" : "Not done"}
                          </span>
                        </div>
                        {entry.resources.length === 0 ? (
                          <p className="mt-2 text-xs text-muted-foreground">No links.</p>
                        ) : (
                          <ul className="mt-2 space-y-2">
                            {entry.resources.map((resource) => (
                              <li key={resource.id}>
                                <ResourceLink resource={resource} />
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    ))}
                </ul>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
