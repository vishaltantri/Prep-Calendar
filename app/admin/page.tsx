import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Link2,
  ListTodo,
  Users,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getEntriesForWeek } from "@/lib/data";
import {
  addDaysStr,
  formatShortDate,
  getWeekDays,
  getWeekStart,
  todayString,
  weekdayShort,
} from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { chipClass } from "@/lib/colors";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHomePage() {
  const { supabase } = await requireAdmin();
  const today = todayString();
  const weekStart = getWeekStart(today);
  const days = getWeekDays(weekStart);
  const entries = await getEntriesForWeek(supabase, weekStart);

  const entriesByDate: Record<string, typeof entries> = {};
  for (const entry of entries) (entriesByDate[entry.scheduled_date] ??= []).push(entry);

  const linkCount = entries.reduce((sum, e) => sum + e.resources.length, 0);
  const entryCount = entries.length;
  const missedDays = days.filter((d) => d >= today && (entriesByDate[d] ?? []).length === 0).length;

  const shortcuts = [
    {
      href: "/admin/week",
      title: "Weekly planner",
      desc: "Add links, reorder, move and copy entries.",
      icon: CalendarDays,
    },
    {
      href: "/admin/schedule",
      title: "Schedule a task",
      desc: "Pick weekdays and dates for a task.",
      icon: CalendarPlus,
    },
    {
      href: "/admin/tasks",
      title: "Task library",
      desc: "Create and edit reusable tasks.",
      icon: ListTodo,
    },
    {
      href: "/admin/users",
      title: "Users",
      desc: "Promote or demote admins.",
      icon: Users,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Admin overview</h1>
          <p className="text-sm text-muted-foreground">
            Plan the week ahead. Week of {formatShortDate(days[0])} – {formatShortDate(days[6])}.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/week">
            Open weekly planner
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-5 sm:pt-5">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <CheckCircle2 className="h-4 w-4" />
              This week&apos;s entries
            </div>
            <p className="mt-1 text-2xl font-semibold">{entryCount}</p>
            <p className="text-xs text-muted-foreground">
              {missedDays} {missedDays === 1 ? "day" : "days"} from today have no entries yet
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 sm:pt-5">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Link2 className="h-4 w-4" />
              Links attached
            </div>
            <p className="mt-1 text-2xl font-semibold">{linkCount}</p>
            <p className="text-xs text-muted-foreground">Add links in the weekly planner</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 sm:pt-5">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <CalendarDays className="h-4 w-4" />
              Next few days
            </div>
            <p className="mt-1 text-sm font-medium">
              {days
                .filter((d) => d >= today)
                .slice(0, 3)
                .map((d) => `${weekdayShort(d)} ${formatShortDate(d)}`)
                .join(" · ")}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {addDaysStr(today, 1)} and later — plan ahead on Sunday.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>This week at a glance</CardTitle>
        </CardHeader>
        <CardContent className="pt-0 sm:pt-0">
          <div className="grid gap-2 sm:grid-cols-7">
            {days.map((day) => (
              <div
                key={day}
                className={`rounded-xl border p-2 ${
                  day === today ? "border-primary/40 bg-accent/40" : "border-border"
                }`}
              >
                <p className="mb-1.5 text-xs font-semibold">
                  {weekdayShort(day)} <span className="text-muted-foreground">{formatShortDate(day)}</span>
                </p>
                {(entriesByDate[day] ?? []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">—</p>
                ) : (
                  <ul className="space-y-1">
                    {(entriesByDate[day] ?? []).map((entry) => (
                      <li key={entry.id}>
                        <Link
                          href="/admin/week"
                          className={`${chipClass(entry.task.color)} flex w-full items-center justify-between rounded-md px-1.5 py-0.5 text-[11px] font-medium`}
                        >
                          <span className="truncate">{entry.task.title}</span>
                          <span className="ml-1 shrink-0 opacity-75">{entry.resources.length}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {shortcuts.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="group rounded-xl border border-border bg-card p-4 shadow-sm transition hover:border-primary/40 hover:bg-accent/30"
          >
            <s.icon className="h-5 w-5 text-primary" />
            <p className="mt-2 text-sm font-semibold">{s.title}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{s.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
