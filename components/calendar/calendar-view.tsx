"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { toggleCompletion } from "@/app/actions/completion";
import { Button } from "@/components/ui/button";
import { addDaysStr, monthParamOf, shiftMonth, weekdayLabels } from "@/lib/dates";
import type { CalendarEntry } from "@/lib/types";
import { DayCell } from "./day-cell";
import { DaySheet } from "./day-sheet";
import { TaskDrawer } from "./task-drawer";

export function CalendarView({
  month,
  days,
  entries,
  completedIds,
  today,
  isLoggedIn,
}: {
  month: string;
  days: string[];
  entries: CalendarEntry[];
  completedIds: string[];
  today: string;
  isLoggedIn: boolean;
}) {
  const router = useRouter();
  const [completed, setCompleted] = React.useState<Set<string>>(() => new Set(completedIds));
  const [prevCompletedIds, setPrevCompletedIds] = React.useState(completedIds);
  if (prevCompletedIds !== completedIds) {
    // Server data changed (after router.refresh): keep local state in sync.
    setPrevCompletedIds(completedIds);
    setCompleted(new Set(completedIds));
  }
  const [pending, setPending] = React.useState<Set<string>>(new Set());
  const [sheetDate, setSheetDate] = React.useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [drawerEntryId, setDrawerEntryId] = React.useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const gridRef = React.useRef<HTMLDivElement>(null);

  const entriesByDate = React.useMemo(() => {
    const map: Record<string, CalendarEntry[]> = {};
    for (const entry of entries) (map[entry.scheduled_date] ??= []).push(entry);
    return map;
  }, [entries]);

  const selectedEntry = React.useMemo(
    () => entries.find((e) => e.id === drawerEntryId) ?? null,
    [entries, drawerEntryId],
  );

  const headers = weekdayLabels();

  function openDay(date: string) {
    setSheetDate(date);
    setSheetOpen(true);
  }

  function openEntry(entry: CalendarEntry) {
    setSheetOpen(false);
    setDrawerEntryId(entry.id);
    setDrawerOpen(true);
  }

  async function handleToggle(entry: CalendarEntry, next: boolean) {
    if (!isLoggedIn) {
      toast.error("Log in to track your progress.");
      return;
    }
    if (pending.has(entry.id)) return;

    // Optimistic update
    setCompleted((prev) => {
      const copy = new Set(prev);
      if (next) copy.add(entry.id);
      else copy.delete(entry.id);
      return copy;
    });
    setPending((prev) => new Set(prev).add(entry.id));

    try {
      const res = await toggleCompletion({ entryId: entry.id, completed: next });
      if (!res.ok) {
        // Rollback
        setCompleted((prev) => {
          const copy = new Set(prev);
          if (next) copy.delete(entry.id);
          else copy.add(entry.id);
          return copy;
        });
        toast.error(res.message);
      } else {
        toast.success(res.message);
        router.refresh();
      }
    } catch {
      setCompleted((prev) => {
        const copy = new Set(prev);
        if (next) copy.delete(entry.id);
        else copy.add(entry.id);
        return copy;
      });
      toast.error("Could not save your progress. Try again.");
    } finally {
      setPending((prev) => {
        const copy = new Set(prev);
        copy.delete(entry.id);
        return copy;
      });
    }
  }

  function handleGridKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement;
    const currentDate = target?.getAttribute?.("data-date");
    if (!currentDate) return;

    let delta: number | null = null;
    if (e.key === "ArrowLeft") delta = -1;
    else if (e.key === "ArrowRight") delta = 1;
    else if (e.key === "ArrowUp") delta = -7;
    else if (e.key === "ArrowDown") delta = 7;
    if (delta === null) return;

    e.preventDefault();
    const nextDate = addDaysStr(currentDate, delta);
    const nextEl = gridRef.current?.querySelector<HTMLElement>(`[data-date="${nextDate}"]`);
    nextEl?.focus();
  }

  const todayMonth = monthParamOf(today);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button asChild variant="outline" size="icon" aria-label="Previous month">
            <Link href={`/calendar?m=${shiftMonth(month, -1)}`}>
              <ChevronLeft className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="icon" aria-label="Next month">
            <Link href={`/calendar?m=${shiftMonth(month, 1)}`}>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant={month === todayMonth ? "default" : "outline"} size="sm">
            <Link href={`/calendar?m=${todayMonth}`}>Today</Link>
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Tap a day for details · Use arrow keys to move
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card p-1.5 shadow-sm sm:p-3">
        <div className="grid grid-cols-7 gap-1 pb-1">
          {headers.map((h) => (
            <div
              key={h.long}
              role="columnheader"
              className="px-1.5 py-1 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-xs"
            >
              <span className="sm:hidden">{h.short.slice(0, 1)}</span>
              <span className="hidden sm:inline">{h.short}</span>
            </div>
          ))}
        </div>
        <div
          ref={gridRef}
          role="grid"
          aria-label="Calendar days"
          className="grid grid-cols-7 gap-1"
          onKeyDown={handleGridKeyDown}
        >
          {days.map((date) => (
            <DayCell
              key={date}
              date={date}
              inMonth={date.slice(0, 7) === month}
              isToday={date === today}
              entries={entriesByDate[date] ?? []}
              completed={completed}
              onOpenDay={openDay}
              onOpenEntry={openEntry}
            />
          ))}
        </div>
      </div>

      <DaySheet
        date={sheetDate}
        entries={sheetDate ? entriesByDate[sheetDate] ?? [] : []}
        completed={completed}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        onOpenEntry={openEntry}
      />

      <TaskDrawer
        entry={selectedEntry}
        open={drawerOpen}
        onOpenChange={(open) => {
          setDrawerOpen(open);
          if (!open) setDrawerEntryId(null);
        }}
        isLoggedIn={isLoggedIn}
        completed={selectedEntry ? completed.has(selectedEntry.id) : false}
        pending={selectedEntry ? pending.has(selectedEntry.id) : false}
        onToggle={handleToggle}
      />
    </div>
  );
}
