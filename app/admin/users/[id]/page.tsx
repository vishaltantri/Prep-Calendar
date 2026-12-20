import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Circle, User } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { addDaysStr, formatFullDate, formatShortDate, todayString, weekdayShort } from "@/lib/dates";
import { computeProgress, type ScopeProgress } from "@/lib/progress";
import { chipClass, colorClass } from "@/lib/colors";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  PersonalTasksTable,
  type AdminPersonalTask,
} from "@/components/admin/personal-tasks-table";
import { UserRoleControl } from "@/components/admin/user-role-control";
import type { CalendarEntry, LinkType, Profile, Role, Task, TaskColor } from "@/lib/types";

export const metadata: Metadata = { title: "User details" };
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface PersonalEntryRow {
  id: string;
  task_id: string;
  scheduled_date: string;
  note: string | null;
  owner_id: string | null;
  tasks: {
    id: string;
    title: string;
    description: string | null;
    color: TaskColor;
    category: string | null;
  } | null;
  resources: {
    id: string;
    entry_id: string;
    title: string;
    url: string;
    type: LinkType;
    position: number;
  }[] | null;
}

interface TeamEntryRow {
  id: string;
  task_id: string;
  scheduled_date: string;
  owner_id: string | null;
  tasks: { id: string; title: string; color: TaskColor } | null;
}

interface TeamEntry {
  id: string;
  scheduled_date: string;
  owner_id: null;
  task: { id: string; title: string; color: TaskColor };
}

function ProgressCards({ data }: { data: ScopeProgress }) {
  const cards = [
    { label: "This week", value: `${data.weekCompleted}/${data.weekTotal}` },
    { label: "This month", value: `${data.monthCompleted}/${data.monthTotal}` },
    {
      label: "Current streak",
      value: `${data.streak} ${data.streak === 1 ? "day" : "days"}`,
    },
    { label: "Completion rate", value: `${data.completionRate}%` },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.label}>
          <CardContent className="pt-5 sm:pt-5">
            <p className="text-xs text-muted-foreground">{card.label}</p>
            <p className="mt-1 text-xl font-semibold tracking-tight">{card.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { supabase } = await requireAdmin();
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const { data: profileRow, error: profileError } = await supabase
    .from("profiles")
    .select("id, display_name, email, avatar_url, role, created_at")
    .eq("id", id)
    .maybeSingle();
  if (profileError) throw new Error(`Could not load user: ${profileError.message}`);
  if (!profileRow) notFound();
  const profile = profileRow as Profile;

  const [taskRes, personalEntryRes, teamEntryRes, compRes, adminRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, title, description, color, category, archived, created_at, owner_id")
      .eq("owner_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("entries")
      .select(
        "id, task_id, scheduled_date, note, owner_id, tasks ( id, title, description, color, category ), resources ( id, entry_id, title, url, type, position )",
      )
      .eq("owner_id", id)
      .order("scheduled_date", { ascending: true }),
    supabase
      .from("entries")
      .select("id, task_id, scheduled_date, owner_id, tasks ( id, title, color )")
      .is("owner_id", null)
      .order("scheduled_date", { ascending: true }),
    supabase.from("completions").select("entry_id").eq("user_id", id),
    supabase.from("profiles").select("id").eq("role", "admin"),
  ]);

  if (taskRes.error) throw new Error(`Could not load personal tasks: ${taskRes.error.message}`);
  if (personalEntryRes.error) {
    throw new Error(`Could not load personal entries: ${personalEntryRes.error.message}`);
  }
  if (teamEntryRes.error) throw new Error(`Could not load team entries: ${teamEntryRes.error.message}`);
  if (compRes.error) throw new Error(`Could not load completions: ${compRes.error.message}`);
  if (adminRes.error) throw new Error(`Could not load admins: ${adminRes.error.message}`);

  const today = todayString();
  const tasks = (taskRes.data ?? []) as Task[];
  const completed = new Set((compRes.data ?? []).map((row) => row.entry_id as string));
  const adminCount = (adminRes.data ?? []).length;

  const personalEntries: CalendarEntry[] = (
    (personalEntryRes.data ?? []) as unknown as PersonalEntryRow[]
  )
    .filter((row) => row.tasks)
    .map((row) => ({
      id: row.id,
      task_id: row.task_id,
      scheduled_date: row.scheduled_date,
      note: row.note,
      owner_id: row.owner_id ?? id,
      task: row.tasks!,
      resources: [...(row.resources ?? [])].sort((a, b) => a.position - b.position),
    }));

  const teamEntries: TeamEntry[] = ((teamEntryRes.data ?? []) as unknown as TeamEntryRow[])
    .filter((row) => row.tasks)
    .map((row) => ({
      id: row.id,
      scheduled_date: row.scheduled_date,
      owner_id: null,
      task: row.tasks!,
    }));

  const progress = computeProgress(
    [
      ...teamEntries.map((e) => ({
        id: e.id,
        scheduled_date: e.scheduled_date,
        owner_id: e.owner_id as string | null,
      })),
      ...personalEntries.map((e) => ({
        id: e.id,
        scheduled_date: e.scheduled_date,
        owner_id: e.owner_id,
      })),
    ],
    completed,
    today,
  );

  const personalTasks: AdminPersonalTask[] = tasks.map((task) => ({
    id: task.id,
    title: task.title,
    description: task.description,
    color: task.color,
    category: task.category,
    archived: task.archived,
    entries: personalEntries
      .filter((entry) => entry.task_id === task.id)
      .map((entry) => ({
        id: entry.id,
        scheduled_date: entry.scheduled_date,
        resources: entry.resources,
        completed: completed.has(entry.id),
      })),
  }));

  const name = profile.display_name || profile.email || "Unnamed user";
  const joined = profile.created_at.slice(0, 10);
  const personalCount = tasks.length;

  const activityEntries = [
    ...teamEntries.map((e) => ({
      id: e.id,
      scheduled_date: e.scheduled_date,
      title: e.task.title,
      color: e.task.color,
      personal: false,
    })),
    ...personalEntries.map((e) => ({
      id: e.id,
      scheduled_date: e.scheduled_date,
      title: e.task.title,
      color: e.task.color,
      personal: true,
    })),
  ];
  const entriesByDate: Record<string, typeof activityEntries> = {};
  for (const entry of activityEntries) {
    (entriesByDate[entry.scheduled_date] ??= []).push(entry);
  }
  const activityDays = Array.from({ length: 15 }, (_, i) => addDaysStr(today, i - 7));

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2">
          <Link href="/admin/users">
            <ArrowLeft className="h-4 w-4" />
            All users
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {profile.avatar_url ? (
              <Image
                src={profile.avatar_url}
                alt=""
                width={56}
                height={56}
                className="h-14 w-14 rounded-full"
              />
            ) : (
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <User className="h-6 w-6" />
              </span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-2xl font-bold tracking-tight">{name}</h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                    profile.role === "admin"
                      ? "bg-primary/15 text-primary"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {profile.role as Role}
                </span>
              </div>
              {profile.email && (
                <p className="truncate text-sm text-muted-foreground">{profile.email}</p>
              )}
              <p className="mt-0.5 text-xs text-muted-foreground">
                Joined {formatFullDate(joined)} · {personalCount} personal{" "}
                {personalCount === 1 ? "task" : "tasks"}
              </p>
            </div>
          </div>
          <UserRoleControl
            userId={profile.id}
            role={profile.role as Role}
            name={name}
            adminCount={adminCount}
          />
        </div>
      </div>

      <section aria-label="Team progress" className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Team progress
        </h2>
        <ProgressCards data={progress.team} />
      </section>

      <section aria-label="Personal progress" className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Personal progress
        </h2>
        <ProgressCards data={progress.personal} />
      </section>

      <section aria-label="Personal tasks" className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Personal tasks</h2>
          <p className="text-sm text-muted-foreground">
            Open a task to see its scheduled days and links.
          </p>
        </div>
        <PersonalTasksTable tasks={personalTasks} />
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Activity</CardTitle>
          <p className="text-sm text-muted-foreground">
            Previous 7 days and next 7 days. Team and personal tasks, with done / not done.
          </p>
        </CardHeader>
        <CardContent className="pt-0 sm:pt-0">
          <ul className="divide-y divide-border">
            {activityDays.map((day) => {
              const dayEntries = entriesByDate[day] ?? [];
              return (
                <li
                  key={day}
                  className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-start sm:gap-4"
                >
                  <div className="shrink-0 sm:w-36">
                    <p className="text-sm font-medium">
                      {weekdayShort(day)}, {formatShortDate(day)}
                      {day === today && (
                        <span className="ml-1.5 text-xs font-medium text-primary">Today</span>
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {dayEntries.length === 0 ? (
                      <span className="text-xs text-muted-foreground">No tasks</span>
                    ) : (
                      dayEntries.map((entry) => {
                        const done = completed.has(entry.id);
                        return (
                          <span
                            key={entry.id}
                            className={`${chipClass(entry.color)} ${
                              entry.personal ? "border-dashed" : ""
                            } inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium`}
                          >
                            <span
                              className={`${colorClass(entry.color)} task-dot h-1.5 w-1.5 shrink-0 rounded-full`}
                            />
                            <span>{entry.title}</span>
                            <span className="text-[10px] uppercase tracking-wide opacity-70">
                              {entry.personal ? "personal" : "team"}
                            </span>
                            {done ? (
                              <>
                                <CheckCircle2
                                  className="h-3.5 w-3.5 text-success"
                                  aria-hidden="true"
                                />
                                <span className="sr-only">Done</span>
                              </>
                            ) : (
                              <>
                                <Circle
                                  className="h-3.5 w-3.5 opacity-50"
                                  aria-hidden="true"
                                />
                                <span className="sr-only">Not done</span>
                              </>
                            )}
                          </span>
                        );
                      })
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
