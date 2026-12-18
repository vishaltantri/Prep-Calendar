"use client";

import { Sheet, SheetContent } from "@/components/ui/sheet";
import { chipClass } from "@/lib/colors";
import { formatFullDate } from "@/lib/dates";
import type { CalendarEntry } from "@/lib/types";
import { Check } from "lucide-react";

export function DaySheet({
  date,
  entries,
  completed,
  open,
  onOpenChange,
  onOpenEntry,
}: {
  date: string | null;
  entries: CalendarEntry[];
  completed: Set<string>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenEntry: (entry: CalendarEntry) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" title={date ? formatFullDate(date) : "Day tasks"}>
        <div className="p-4">
          {date && (
            <>
              <p className="mb-3 text-sm text-muted-foreground">{formatFullDate(date)}</p>
              {entries.length === 0 ? (
                <p className="rounded-xl bg-muted px-4 py-8 text-center text-sm text-muted-foreground">
                  No tasks scheduled for this day. Enjoy the rest, or check another day.
                </p>
              ) : (
                <ul className="space-y-2">
                  {entries.map((entry) => {
                    const done = completed.has(entry.id);
                    return (
                      <li key={entry.id}>
                        <button
                          type="button"
                          onClick={() => onOpenEntry(entry)}
                          className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3 text-left transition hover:bg-muted"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              className={`${chipClass(entry.task.color)} inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium`}
                            >
                              {done && <Check className="h-3 w-3" />}
                              <span className={done ? "line-through" : undefined}>
                                {entry.task.title}
                              </span>
                            </span>
                          </span>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {entry.resources.length}{" "}
                            {entry.resources.length === 1 ? "link" : "links"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
