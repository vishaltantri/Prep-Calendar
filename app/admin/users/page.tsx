import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { UserTable, type AdminUserRow } from "@/components/admin/user-table";
import { addDaysStr, getWeekStart, todayString } from "@/lib/dates";
import { completionPercent } from "@/lib/progress";
import type { Profile, Role } from "@/lib/types";

export const metadata: Metadata = { title: "Users" };

interface WeekEntryRow {
  id: string;
  owner_id: string | null;
  scheduled_date: string;
}

export default async function AdminUsersPage() {
  const { supabase, user } = await requireAdmin();
  const today = todayString();
  const weekStart = getWeekStart(today);
  const weekEnd = addDaysStr(weekStart, 6);

  const [profileRes, compRes, taskRes, entryRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, display_name, email, avatar_url, role, created_at")
      .order("created_at", { ascending: true }),
    supabase.from("completions").select("user_id, entry_id"),
    supabase.from("tasks").select("owner_id").not("owner_id", "is", null),
    supabase
      .from("entries")
      .select("id, owner_id, scheduled_date")
      .gte("scheduled_date", weekStart)
      .lte("scheduled_date", weekEnd),
  ]);

  if (profileRes.error) throw new Error(`Could not load users: ${profileRes.error.message}`);
  if (compRes.error) throw new Error(`Could not load completions: ${compRes.error.message}`);
  if (taskRes.error) throw new Error(`Could not load personal tasks: ${taskRes.error.message}`);
  if (entryRes.error) throw new Error(`Could not load entries: ${entryRes.error.message}`);

  const completionCount = new Map<string, number>();
  const completedEntryIds = new Map<string, Set<string>>();
  for (const row of (compRes.data ?? []) as { user_id: string; entry_id: string }[]) {
    completionCount.set(row.user_id, (completionCount.get(row.user_id) ?? 0) + 1);
    let set = completedEntryIds.get(row.user_id);
    if (!set) {
      set = new Set();
      completedEntryIds.set(row.user_id, set);
    }
    set.add(row.entry_id);
  }

  const personalTaskCount = new Map<string, number>();
  for (const row of (taskRes.data ?? []) as { owner_id: string | null }[]) {
    if (!row.owner_id) continue;
    personalTaskCount.set(row.owner_id, (personalTaskCount.get(row.owner_id) ?? 0) + 1);
  }

  const weekEntries = (entryRes.data ?? []) as WeekEntryRow[];
  const teamEntries = weekEntries.filter((e) => e.owner_id === null);
  const personalEntriesByUser = new Map<string, WeekEntryRow[]>();
  for (const entry of weekEntries) {
    if (!entry.owner_id) continue;
    const list = personalEntriesByUser.get(entry.owner_id);
    if (list) list.push(entry);
    else personalEntriesByUser.set(entry.owner_id, [entry]);
  }

  // This week's completion % counts team entries plus that user's own personal entries.
  const users: AdminUserRow[] = (
    (profileRes.data ?? []) as (Profile & { email?: string | null })[]
  ).map((p) => {
    const done = completedEntryIds.get(p.id) ?? new Set<string>();
    const entriesForUser = [...teamEntries, ...(personalEntriesByUser.get(p.id) ?? [])];
    const weekTotal = entriesForUser.length;
    const weekCompleted = entriesForUser.filter((e) => done.has(e.id)).length;
    return {
      id: p.id,
      display_name: p.display_name,
      email: p.email ?? null,
      avatar_url: p.avatar_url,
      role: p.role as Role,
      created_at: p.created_at,
      completions: completionCount.get(p.id) ?? 0,
      personalTasks: personalTaskCount.get(p.id) ?? 0,
      weekCompleted,
      weekTotal,
      weekPercent: completionPercent(weekCompleted, weekTotal),
    };
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Users</h1>
        <p className="text-sm text-muted-foreground">
          Everyone who has logged in. Open a user to see progress and personal tasks, or promote
          friends you trust to help manage the team calendar.
        </p>
      </div>
      <UserTable users={users} currentUserId={user.id} />
    </div>
  );
}
