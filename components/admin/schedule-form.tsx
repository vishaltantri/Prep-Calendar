"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Check } from "lucide-react";
import { toast } from "sonner";
import { scheduleTask } from "@/app/actions/planning";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { addDaysStr, getComingWeekRange, weekdayShort, formatShortDate } from "@/lib/dates";
import { expandRecurrence, WEEKDAY_OPTIONS } from "@/lib/recurrence";
import { chipClass } from "@/lib/colors";
import type { Scope, Task } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ScheduleForm({
  tasks,
  today,
  scope = "team",
}: {
  tasks: Task[];
  today: string;
  scope?: Scope;
}) {
  const router = useRouter();
  const defaults = React.useMemo(() => getComingWeekRange(today), [today]);

  const [taskId, setTaskId] = React.useState("");
  const [weekdays, setWeekdays] = React.useState<Set<number>>(new Set());
  const [start, setStart] = React.useState(defaults.start);
  const [end, setEnd] = React.useState(defaults.end);
  const [weeks, setWeeks] = React.useState(1);
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState<{
    created: number;
    skipped: number;
    dates: string[];
  } | null>(null);

  const weekdaysArray = React.useMemo(
    () => [...weekdays].sort((a, b) => a - b),
    [weekdays],
  );
  const preview = React.useMemo(
    () => expandRecurrence(weekdaysArray, start, end),
    [weekdaysArray, start, end],
  );

  function toggleWeekday(day: number) {
    setWeekdays((prev) => {
      const copy = new Set(prev);
      if (copy.has(day)) copy.delete(day);
      else copy.add(day);
      return copy;
    });
  }

  function applyWeeks(n: number) {
    const clamped = Math.min(Math.max(1, Math.floor(n) || 1), 52);
    setWeeks(clamped);
    if (start) setEnd(addDaysStr(start, clamped * 7 - 1));
  }

  function handleStartChange(value: string) {
    setStart(value);
    if (value) setEnd(addDaysStr(value, weeks * 7 - 1));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!taskId) {
      toast.error("Pick a task first.");
      return;
    }
    if (weekdays.size === 0) {
      toast.error("Pick at least one weekday.");
      return;
    }
    if (!start || !end || start > end) {
      toast.error("Pick a valid date range.");
      return;
    }
    setBusy(true);
    setResult(null);
    const res = await scheduleTask(scope, { taskId, weekdays: weekdaysArray, start, end });
    setBusy(false);
    if (res.ok) {
      toast.success(res.message);
      setResult({
        created: Number(res.created ?? 0),
        skipped: Number(res.skipped ?? 0),
        dates: Array.isArray(res.dates) ? (res.dates as string[]) : [],
      });
      router.refresh();
    } else {
      toast.error(res.message);
    }
  }

  const selectedTask = tasks.find((t) => t.id === taskId);

  if (tasks.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground sm:py-10">
          {scope === "personal"
            ? "Create a personal task first, then come back to schedule it."
            : "Create a task in the task library first, then come back to schedule it."}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
      <Card>
        <CardHeader>
          <CardTitle>Schedule a task</CardTitle>
        </CardHeader>
        <CardContent className="pt-0 sm:pt-0">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <Label htmlFor="task-pick">Task</Label>
              <Select
                id="task-pick"
                value={taskId}
                onChange={(e) => setTaskId(e.target.value)}
                required
              >
                <option value="">Pick a task...</option>
                {tasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                    {task.category ? ` (${task.category})` : ""}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <Label>Weekdays</Label>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Weekdays">
                {WEEKDAY_OPTIONS.map((day) => {
                  const active = weekdays.has(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      aria-pressed={active}
                      aria-label={day.long}
                      onClick={() => toggleWeekday(day.value)}
                      className={cn(
                        "inline-flex h-10 min-w-12 items-center justify-center gap-1 rounded-xl border px-3 text-sm font-medium transition",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card hover:bg-muted",
                      )}
                    >
                      {active && <Check className="h-3.5 w-3.5" />}
                      {day.short}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="start-date">Start date</Label>
                <Input
                  id="start-date"
                  type="date"
                  value={start}
                  onChange={(e) => handleStartChange(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="end-date">End date</Label>
                <Input
                  id="end-date"
                  type="date"
                  value={end}
                  min={start}
                  onChange={(e) => {
                    setEnd(e.target.value);
                    if (e.target.value && start) {
                      const diffDays =
                        (new Date(e.target.value).getTime() - new Date(start).getTime()) / 86400000;
                      setWeeks(Math.max(1, Math.ceil((diffDays + 1) / 7)));
                    }
                  }}
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="repeat-weeks">Repeat for N weeks</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="repeat-weeks"
                  type="number"
                  min={1}
                  max={52}
                  value={weeks}
                  onChange={(e) => applyWeeks(Number(e.target.value))}
                  className="w-28"
                />
                <span className="text-sm text-muted-foreground">
                  Sets the end date to {weeks} {weeks === 1 ? "week" : "weeks"} from the start
                </span>
              </div>
            </div>

            <Button type="submit" disabled={busy || preview.length === 0}>
              <CalendarPlus className="h-4 w-4" />
              {busy
                ? "Scheduling..."
                : `Confirm schedule${preview.length ? ` (${preview.length} ${preview.length === 1 ? "entry" : "entries"})` : ""}`}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Preview</CardTitle>
            <p className="text-sm text-muted-foreground">
              {preview.length === 0
                ? "Pick weekdays and a date range to see the dates."
                : `${preview.length} ${preview.length === 1 ? "date" : "dates"} will be created${
                    selectedTask ? ` for ${selectedTask.title}` : ""
                  }.`}
            </p>
          </CardHeader>
          <CardContent className="pt-0 sm:pt-0">
            {preview.length > 0 && (
              <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                {preview.map((date) => (
                  <li
                    key={date}
                    className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-1.5 text-sm"
                  >
                    <span className="font-medium">
                      {weekdayShort(date)}, {formatShortDate(date)}
                    </span>
                    <span className="text-xs text-muted-foreground">{date}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {result && (
          <Card className="border-success/40">
            <CardContent className="space-y-2 pt-5 sm:pt-5">
              <p className="text-sm font-medium text-success">Schedule complete</p>
              <p className="text-sm">
                Created <strong>{result.created}</strong>, skipped{" "}
                <strong>{result.skipped}</strong> that already existed.
              </p>
              {selectedTask && (
                <span className={`${chipClass(selectedTask.color)} rounded-lg px-2 py-0.5 text-xs`}>
                  {selectedTask.title}
                </span>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
