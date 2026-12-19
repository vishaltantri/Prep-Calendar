"use client";

import * as React from "react";
import { Check, User } from "lucide-react";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { chipClass, colorClass } from "@/lib/colors";
import { dayAriaLabel, dayOfMonth, formatShortDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { CalendarEntry } from "@/lib/types";

function EntryList({
  entries,
  completed,
  onSelect,
}: {
  entries: CalendarEntry[];
  completed: Set<string>;
  onSelect: (entry: CalendarEntry) => void;
}) {
  const groups: { label: string; items: CalendarEntry[] }[] = [
    { label: "Team", items: entries.filter((e) => e.owner_id === null) },
    { label: "Mine", items: entries.filter((e) => e.owner_id !== null) },
  ].filter((g) => g.items.length > 0);

  return (
    <div className="space-y-2">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {group.label}
          </p>
          <ul className="space-y-1.5">
            {group.items.map((entry) => {
              const done = completed.has(entry.id);
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(entry)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-muted"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          "h-2 w-2 shrink-0 rounded-full",
                          colorClass(entry.task.color),
                          "task-dot",
                        )}
                      />
                      <span
                        className={cn(
                          "truncate text-sm font-medium",
                          done && "line-through opacity-70",
                        )}
                      >
                        {entry.task.title}
                      </span>
                      {done && <Check className="h-3.5 w-3.5 shrink-0 text-success" />}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {entry.resources.length} {entry.resources.length === 1 ? "link" : "links"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function DayCell({
  date,
  inMonth,
  isToday,
  entries,
  completed,
  onOpenDay,
  onOpenEntry,
}: {
  date: string;
  inMonth: boolean;
  isToday: boolean;
  entries: CalendarEntry[];
  completed: Set<string>;
  onOpenDay: (date: string) => void;
  onOpenEntry: (entry: CalendarEntry) => void;
}) {
  const [hoverOpen, setHoverOpen] = React.useState(false);
  const hoverTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const hasHover = () =>
    typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function clearHoverTimer() {
    if (hoverTimer.current) {
      clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
  }

  function handleMouseEnter() {
    if (!hasHover() || entries.length === 0) return;
    clearHoverTimer();
    setHoverOpen(true);
  }

  function handleMouseLeave() {
    if (!hasHover()) return;
    clearHoverTimer();
    hoverTimer.current = setTimeout(() => setHoverOpen(false), 120);
  }

  function handleCellClick() {
    if (!hasHover()) onOpenDay(date);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpenDay(date);
    }
  }

  React.useEffect(() => () => clearHoverTimer(), []);

  const visibleChips = entries.slice(0, 2);
  const moreCount = Math.max(0, entries.length - 2);

  return (
    <Popover open={hoverOpen} onOpenChange={setHoverOpen}>
      <PopoverAnchor asChild>
        <div
          role="gridcell"
          tabIndex={0}
          data-date={date}
          aria-label={dayAriaLabel(date, entries.length)}
          aria-current={isToday ? "date" : undefined}
          onClick={handleCellClick}
          onKeyDown={handleKeyDown}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          className={cn(
            "relative flex min-h-14 cursor-pointer flex-col gap-1 rounded-lg border border-transparent p-1 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ring)] sm:min-h-28 sm:rounded-xl sm:p-1.5",
            inMonth ? "bg-card" : "bg-muted/40",
            "hover:bg-muted/60",
            isToday && "border-primary/40 bg-accent/50 hover:bg-accent/60",
          )}
        >
          <div className="flex items-center justify-between">
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium sm:h-7 sm:w-7 sm:text-sm",
                !inMonth && "text-muted-foreground",
                isToday && "bg-primary text-primary-foreground",
              )}
            >
              {dayOfMonth(date)}
            </span>
            {entries.length > 0 && (
              <span className="text-[10px] text-muted-foreground sm:hidden">
                {entries.length}
              </span>
            )}
          </div>

          {/* Mobile: coloured dots */}
          <div className="flex flex-wrap items-center gap-1 sm:hidden">
            {entries.slice(0, 4).map((entry) => (
              <span
                key={entry.id}
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  colorClass(entry.task.color),
                  "task-dot",
                  completed.has(entry.id) && "opacity-50",
                )}
              />
            ))}
            {entries.length > 4 && (
              <span className="text-[10px] text-muted-foreground">+{entries.length - 4}</span>
            )}
          </div>

          {/* Desktop: task chips */}
          <div className="hidden min-w-0 flex-col gap-1 sm:flex">
            {visibleChips.map((entry) => {
              const done = completed.has(entry.id);
              const personal = entry.owner_id !== null;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setHoverOpen(false);
                    onOpenEntry(entry);
                  }}
                  className={cn(
                    chipClass(entry.task.color),
                    personal && "border-dashed",
                    "w-full min-w-0 items-center rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium leading-tight transition hover:brightness-95",
                    done && "opacity-70",
                  )}
                  title={personal ? `${entry.task.title} · Mine` : entry.task.title}
                >
                  {personal ? (
                    <User className="h-3 w-3 shrink-0" aria-hidden="true" />
                  ) : (
                    done && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                  )}
                  <span className={cn("truncate", done && "line-through")}>{entry.task.title}</span>
                  {personal && done && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
                </button>
              );
            })}
            {moreCount > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setHoverOpen(false);
                  onOpenDay(date);
                }}
                className="rounded-md px-1 text-left text-[11px] font-medium text-muted-foreground hover:text-foreground"
              >
                +{moreCount} more
              </button>
            )}
          </div>
        </div>
      </PopoverAnchor>

      <PopoverContent
        align="start"
        className="w-72 p-3"
        onMouseEnter={clearHoverTimer}
        onMouseLeave={handleMouseLeave}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {formatShortDate(date)}
        </p>
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">No tasks scheduled.</p>
        ) : (
          <EntryList
            entries={entries}
            completed={completed}
            onSelect={(entry) => {
              setHoverOpen(false);
              onOpenEntry(entry);
            }}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}
