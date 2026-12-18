import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Link2,
  ListChecks,
  Sparkles,
} from "lucide-react";
import { getSession } from "@/lib/auth";
import { getEntriesForDay } from "@/lib/data";
import { formatFullDate, todayString } from "@/lib/dates";
import { chipClass, colorClass } from "@/lib/colors";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AnimatedBackground } from "@/components/animated-background";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const today = todayString();
  let isLoggedIn = false;
  let todayEntries: Awaited<ReturnType<typeof getEntriesForDay>> = [];

  try {
    const { supabase, user } = await getSession();
    isLoggedIn = Boolean(user);
    todayEntries = await getEntriesForDay(supabase, today);
  } catch {
    todayEntries = [];
  }

  return (
    <div className="relative">
      <AnimatedBackground />
      <section className="mx-auto max-w-6xl px-4 pb-12 pt-12 sm:px-6 sm:pb-16 sm:pt-20">
        <div className="max-w-2xl">
          <span className="chip tc-blue mb-4 rounded-full px-3 py-1 text-xs font-medium">
            <Sparkles className="h-3.5 w-3.5" />
            Learn together - rise together
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            Your daily study plan, all in one calendar.
          </h1>
          <p className="mt-4 text-base text-muted-foreground sm:text-lg">
            One shared calendar for your group. See what to do each day, open the right links, and
            tick tasks off as you go.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/calendar">
                View Calendar
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            {!isLoggedIn && (
              <Button asChild size="lg" variant="outline">
                <Link href="/login">Log in</Link>
              </Button>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6" aria-labelledby="today-heading">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="today-heading" className="text-base font-semibold">
                Today&apos;s tasks
              </h2>
              <p className="text-sm text-muted-foreground">{formatFullDate(today)}</p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/calendar">
                Open calendar
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          {todayEntries.length === 0 ? (
            <p className="rounded-xl bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
              No tasks scheduled for today. Check the calendar for the week ahead.
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {todayEntries.map((entry) => (
                <li key={entry.id}>
                  <Link
                    href="/calendar"
                    className={`${chipClass(entry.task.color)} inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition hover:brightness-95`}
                  >
                    <span className={`h-2 w-2 rounded-full task-dot ${colorClass(entry.task.color)}`} />
                    {entry.task.title}
                    <span className="text-xs opacity-75">
                      {entry.resources.length}{" "}
                      {entry.resources.length === 1 ? "link" : "links"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6" aria-label="Features">
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="pt-5 sm:pt-5">
              <ListChecks className="h-6 w-6 text-primary" />
              <h3 className="mt-3 font-semibold">Daily tasks</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Every day shows what is due, at a glance. No more scrolling chat to find links.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5 sm:pt-5">
              <Link2 className="h-6 w-6 text-primary" />
              <h3 className="mt-3 font-semibold">All resources in one place</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Videos, articles and practice problems sit right on the task, ready to open.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5 sm:pt-5">
              <CheckCircle2 className="h-6 w-6 text-primary" />
              <h3 className="mt-3 font-semibold">Track your progress</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Tick tasks off, see your weekly and monthly progress, and keep your streak alive.
              </p>
            </CardContent>
          </Card>
        </div>

        {!isLoggedIn && (
          <div className="mt-8 flex flex-col items-center justify-between gap-3 rounded-2xl border border-border bg-muted/50 p-5 text-center sm:flex-row sm:text-left">
            <div className="flex items-center gap-3">
              <BookOpenCheck className="h-5 w-5 text-primary" />
              <p className="text-sm">
                <span className="font-medium">Log in to track your progress.</span>{" "}
                <span className="text-muted-foreground">Browsing stays open for everyone.</span>
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/login">Log in</Link>
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
