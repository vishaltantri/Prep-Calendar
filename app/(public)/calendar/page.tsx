import type { Metadata } from "next";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import {
  getCalendarEntriesForRange,
  getCompletedEntryIds,
  getProgressSummary,
} from "@/lib/data";
import { getMonthGrid, monthLabel, parseMonthParam, todayString } from "@/lib/dates";
import { normalizeCalendarScope } from "@/lib/scope";
import { ENABLE_PERSONAL_TASKS } from "@/lib/config";
import { CalendarView } from "@/components/calendar/calendar-view";
import { ProgressCard } from "@/components/calendar/progress-card";
import { QuoteCard } from "@/components/calendar/quote-card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Calendar" };
export const dynamic = "force-dynamic";

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string; scope?: string }>;
}) {
  const params = await searchParams;
  const today = todayString();
  const month = parseMonthParam(params.m, today);
  const grid = getMonthGrid(month);

  let entries = [] as Awaited<ReturnType<typeof getCalendarEntriesForRange>>;
  let completedIds: string[] = [];
  let progress = null as Awaited<ReturnType<typeof getProgressSummary>> | null;
  let isLoggedIn = false;
  let userId: string | null = null;
  let loadError: string | null = null;

  try {
    const { supabase, user } = await getSession();
    isLoggedIn = Boolean(user);
    userId = user?.id ?? null;
    // Team entries + only this user's personal entries (never other users').
    entries = await getCalendarEntriesForRange(supabase, grid.rangeStart, grid.rangeEnd, userId);
    const completed = await getCompletedEntryIds(
      supabase,
      userId,
      entries.map((e) => e.id),
    );
    completedIds = [...completed];
    if (user) progress = await getProgressSummary(supabase, user.id, today);
  } catch (err) {
    loadError = err instanceof Error ? err.message : "Could not load the calendar.";
  }

  const scope = normalizeCalendarScope(params.scope, isLoggedIn && ENABLE_PERSONAL_TASKS);

  return (
    <div className="mx-auto max-w-6xl px-3 py-6 sm:px-6 sm:py-10">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{monthLabel(month)}</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Study calendar</h1>
        </div>
        {!isLoggedIn && (
          <Button asChild variant="outline" size="sm">
            <Link href="/login?next=/calendar">Log in to track progress</Link>
          </Button>
        )}
      </div>

      {loadError ? (
        <div className="rounded-2xl border border-danger/30 bg-danger/5 p-5 text-sm">
          <p className="font-medium text-danger">Could not load the calendar</p>
          <p className="mt-1 text-muted-foreground">{loadError}</p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
          <div className="min-w-0">
            <CalendarView
              month={month}
              days={grid.days}
              entries={entries}
              completedIds={completedIds}
              today={today}
              isLoggedIn={isLoggedIn}
              userId={userId}
              scope={scope}
              enablePersonalTasks={ENABLE_PERSONAL_TASKS}
            />
          </div>
          <aside className="space-y-3 lg:sticky lg:top-20 lg:self-start">
            <h2 className="text-sm font-semibold text-muted-foreground">Your progress</h2>
            <ProgressCard progress={progress} />
            <div className="rounded-xl border border-border bg-card p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">Legend</p>
              <p className="mt-1">
                Hover a day on desktop to preview its tasks. Tap a day on mobile to open the day
                sheet. Click a task to see its links.
              </p>
            </div>
            <QuoteCard />
          </aside>
        </div>
      )}
    </div>
  );
}
