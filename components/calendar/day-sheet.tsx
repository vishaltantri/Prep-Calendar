"use client";

import { Sheet, SheetContent } from "@/components/ui/sheet";
import { chipClass } from "@/lib/colors";
import { formatFullDate } from "@/lib/dates";
import type { CalendarEntry } from "@/lib/types";
import { Check, User } from "lucide-react";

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
  const groups: { label: string; items: CalendarEntry[] }[] = [
    { label: "Team", items: entries.filter((e) => e.owner_id === null) },
    { label: "Mine", items: entries.filter((e) => e.owner_id !== null) },
  ].filter((g) => g.items.length > 0);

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
                <div className="space-y-4">
                  {groups.map((group) => (
                    <div key={group.label}>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {group.label}
                      </h3>
                      <ul className="space-y-2">
                        {group.items.map((entry) => {
                          const done = completed.has(entry.id);
                          const personal = entry.owner_id !== null;
                          return (
                            <li key={entry.id}>
                              <button
                                type="button"
                                onClick={() => onOpenEntry(entry)}
                                className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3 text-left transition hover:bg-muted"
                              >
                                <span className="flex min-w-0 items-center gap-2">
                                  <span
                                    className={`${chipClass(entry.task.color)} ${personal ? "border-dashed" : ""} inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium`}
                                  >
                                    {personal && <User className="h-3 w-3" />}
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
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
