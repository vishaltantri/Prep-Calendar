import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { UserTable, type AdminUserRow } from "@/components/admin/user-table";
import type { Profile, Role } from "@/lib/types";

export const metadata: Metadata = { title: "Users" };

export default async function AdminUsersPage() {
  const { supabase, user } = await requireAdmin();

  const [{ data: profileRows, error: profileError }, { data: completionRows, error: compError }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, display_name, email, avatar_url, role, created_at")
        .order("created_at", { ascending: true }),
      supabase.from("completions").select("user_id"),
    ]);

  if (profileError) throw new Error(`Could not load users: ${profileError.message}`);
  if (compError) throw new Error(`Could not load completions: ${compError.message}`);

  const counts = new Map<string, number>();
  for (const row of completionRows ?? []) {
    const id = row.user_id as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  const users: AdminUserRow[] = (
    (profileRows ?? []) as (Profile & { email?: string | null })[]
  ).map((p) => ({
    id: p.id,
    display_name: p.display_name,
    email: (p as { email?: string | null }).email ?? null,
    avatar_url: p.avatar_url,
    role: p.role as Role,
    created_at: p.created_at,
    completions: counts.get(p.id) ?? 0,
  }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Users</h1>
        <p className="text-sm text-muted-foreground">
          Everyone who has logged in. Promote friends you trust to help manage the calendar.
        </p>
      </div>
      <UserTable users={users} currentUserId={user.id} />
    </div>
  );
}
