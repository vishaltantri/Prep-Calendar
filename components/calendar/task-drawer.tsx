"use client";

import Link from "next/link";
import { Check, Loader2, Lock } from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { chipClass, colorClass } from "@/lib/colors";
import { formatFullDate } from "@/lib/dates";
import type { CalendarEntry } from "@/lib/types";
import { ResourceLink } from "./link-list";

export function TaskDrawer({
  entry,
  open,
  onOpenChange,
  isLoggedIn,
  completed,
  pending,
  onToggle,
}: {
  entry: CalendarEntry | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isLoggedIn: boolean;
  completed: boolean;
  pending: boolean;
  onToggle: (entry: CalendarEntry, next: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" title={entry?.task.title ?? "Task details"}>
        {entry && (
          <div className="flex h-full flex-col">
            <div className="space-y-4 p-4 sm:p-5">
              <div>
                <span
                  className={`${chipClass(entry.task.color)} rounded-full px-2.5 py-0.5 text-xs font-medium`}
                >
                  <span
                    className={`${colorClass(entry.task.color)} task-dot h-1.5 w-1.5 rounded-full`}
                  />
                  {entry.task.category || "Study task"}
                </span>
                <h2 className="mt-2 text-xl font-semibold tracking-tight">{entry.task.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatFullDate(entry.scheduled_date)}
                </p>
              </div>

              {(entry.task.description || entry.note) && (
                <div className="space-y-2 rounded-xl bg-muted/60 p-3 text-sm">
                  {entry.task.description && <p>{entry.task.description}</p>}
                  {entry.note && (
                    <p className="text-muted-foreground">
                      <span className="font-medium text-foreground">Note: </span>
                      {entry.note}
                    </p>
                  )}
                </div>
              )}

              <div>
                <h3 className="mb-2 text-sm font-semibold">
                  Resources{" "}
                  <span className="font-normal text-muted-foreground">
                    ({entry.resources.length})
                  </span>
                </h3>
                {entry.resources.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                    No links for this task yet.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {entry.resources.map((resource) => (
                      <li key={resource.id}>
                        <ResourceLink resource={resource} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="mt-auto border-t border-border bg-card/95 p-4 backdrop-blur sm:p-5">
              {isLoggedIn ? (
                <button
                  type="button"
                  role="switch"
                  aria-checked={completed}
                  disabled={pending}
                  onClick={() => onToggle(entry, !completed)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${
                    completed
                      ? "bg-success/15 text-success"
                      : "bg-muted text-foreground hover:bg-muted/70"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {pending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                          completed ? "border-success bg-success text-white" : "border-input"
                        }`}
                      >
                        {completed && <Check className="h-3.5 w-3.5" />}
                      </span>
                    )}
                    {completed ? "Completed" : "Mark as done"}
                  </span>
                  <span
                    className={`relative h-6 w-11 rounded-full transition ${
                      completed ? "bg-success" : "bg-input"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                        completed ? "left-[calc(100%-1.375rem)]" : "left-0.5"
                      }`}
                    />
                  </span>
                </button>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={false}
                    aria-disabled="true"
                    disabled
                    className="flex w-full items-center justify-between gap-3 rounded-xl bg-muted px-4 py-3 text-sm font-medium text-muted-foreground"
                  >
                    <span className="flex items-center gap-2">
                      <Lock className="h-4 w-4" />
                      Mark as done
                    </span>
                    <span className="relative h-6 w-11 rounded-full bg-input">
                      <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow" />
                    </span>
                  </button>
                  <p className="text-center text-xs text-muted-foreground">
                    <Link
                      href="/login?next=/calendar"
                      className="font-medium text-primary hover:underline"
                    >
                      Log in to track your progress
                    </Link>
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
