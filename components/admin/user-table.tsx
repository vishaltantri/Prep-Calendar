"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Shield, User, UserCog } from "lucide-react";
import { toast } from "sonner";
import { setUserRole } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Label, Select } from "@/components/ui/input";
import type { Role } from "@/lib/types";

export interface AdminUserRow {
  id: string;
  display_name: string | null;
  email: string | null;
  avatar_url: string | null;
  role: Role;
  created_at: string;
  completions: number;
  personalTasks: number;
  weekCompleted: number;
  weekTotal: number;
  weekPercent: number;
}

type SortKey = "week" | "name" | "tasks" | "completed" | "newest";

const SORT_LABELS: Record<SortKey, string> = {
  week: "This week's completion (high to low)",
  name: "Name (A-Z)",
  tasks: "Personal tasks (most first)",
  completed: "Completed tasks (most first)",
  newest: "Newest first",
};

function displayName(user: AdminUserRow): string {
  return user.display_name || user.email || "Unnamed user";
}

function sortUsers(users: AdminUserRow[], sort: SortKey): AdminUserRow[] {
  const list = [...users];
  if (sort === "week") {
    list.sort(
      (a, b) =>
        b.weekPercent - a.weekPercent ||
        b.weekCompleted - a.weekCompleted ||
        displayName(a).localeCompare(displayName(b)),
    );
  } else if (sort === "name") {
    list.sort((a, b) => displayName(a).localeCompare(displayName(b)));
  } else if (sort === "tasks") {
    list.sort(
      (a, b) =>
        b.personalTasks - a.personalTasks || displayName(a).localeCompare(displayName(b)),
    );
  } else if (sort === "completed") {
    list.sort(
      (a, b) => b.completions - a.completions || displayName(a).localeCompare(displayName(b)),
    );
  } else {
    list.sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0));
  }
  return list;
}

const GRID = "lg:grid-cols-[minmax(0,1fr)_110px_130px_150px_200px]";

export function UserTable({
  users,
  currentUserId,
}: {
  users: AdminUserRow[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [sort, setSort] = React.useState<SortKey>("week");
  const [target, setTarget] = React.useState<{ user: AdminUserRow; role: Role } | null>(null);
  const [busy, setBusy] = React.useState(false);

  const adminCount = users.filter((u) => u.role === "admin").length;
  const sorted = React.useMemo(() => sortUsers(users, sort), [users, sort]);

  async function handleConfirm() {
    if (!target) return;
    if (target.role === "user" && target.user.role === "admin" && adminCount <= 1) {
      toast.error("You cannot demote the last admin.");
      setTarget(null);
      return;
    }
    setBusy(true);
    const res = await setUserRole({ userId: target.user.id, role: target.role });
    setBusy(false);
    if (res.ok) {
      toast.success(res.message);
      setTarget(null);
      if (res.selfDemoted) {
        router.push("/calendar");
        router.refresh();
      } else {
        router.refresh();
      }
    } else {
      toast.error(res.message);
    }
  }

  if (users.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground sm:py-10">
          No users yet. People appear here after their first login.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {users.length} {users.length === 1 ? "user" : "users"}
        </p>
        <div className="flex items-center gap-2">
          <Label htmlFor="user-sort" className="mb-0 whitespace-nowrap text-xs text-muted-foreground">
            Sort by
          </Label>
          <Select
            id="user-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="h-9 w-auto max-w-[260px] text-sm"
          >
            {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
              <option key={key} value={key}>
                {SORT_LABELS[key]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div
        className={`hidden ${GRID} gap-3 px-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground lg:grid`}
      >
        <span>User</span>
        <span>Role</span>
        <span className="whitespace-nowrap">Personal tasks</span>
        <span className="whitespace-nowrap">This week</span>
        <span className="text-right">Action</span>
      </div>

      <ul className="space-y-2">
        {sorted.map((user) => {
          const isSelf = user.id === currentUserId;
          const isLastAdmin = user.role === "admin" && adminCount <= 1;
          const name = user.display_name || user.email || "Unnamed user";
          const nextRole: Role = user.role === "admin" ? "user" : "admin";
          return (
            <li key={user.id}>
              <Card>
                <CardContent className={`grid gap-2 p-4 sm:gap-3 sm:p-4 ${GRID} lg:items-center`}>
                  <div className="flex min-w-0 items-center gap-3">
                    {user.avatar_url ? (
                      <Image
                        src={user.avatar_url}
                        alt=""
                        width={36}
                        height={36}
                        className="h-9 w-9 rounded-full"
                      />
                    ) : (
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <User className="h-4 w-4" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="flex min-w-0 items-center gap-1.5 text-sm font-medium">
                        <span className="truncate">{name}</span>
                        {isSelf && (
                          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            You
                          </span>
                        )}
                      </p>
                      {user.email && user.display_name && (
                        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                        user.role === "admin"
                          ? "bg-primary/15 text-primary"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {user.role === "admin" ? (
                        <Shield className="h-3 w-3" />
                      ) : (
                        <User className="h-3 w-3" />
                      )}
                      {user.role}
                    </span>
                  </div>

                  <div className="text-xs text-muted-foreground lg:text-sm">
                    <span className="lg:hidden">Personal tasks: </span>
                    <span className="font-semibold text-foreground">{user.personalTasks}</span>
                  </div>

                  <div className="text-xs text-muted-foreground lg:text-sm">
                    <span className="lg:hidden">This week: </span>
                    <span className="font-semibold text-foreground">{user.weekPercent}%</span>
                    <span className="ml-1">
                      ({user.weekCompleted}/{user.weekTotal})
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/admin/users/${user.id}`}>
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Link>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isLastAdmin && nextRole === "user"}
                      title={
                        isLastAdmin && nextRole === "user"
                          ? "Cannot demote the last admin"
                          : undefined
                      }
                      onClick={() => setTarget({ user, role: nextRole })}
                    >
                      <UserCog className="h-3.5 w-3.5" />
                      {user.role === "admin" ? "Demote" : "Promote"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => !open && setTarget(null)}
        title={target?.role === "admin" ? "Promote to admin?" : "Demote to user?"}
        destructive={target?.role === "user"}
        confirmLabel={target?.role === "admin" ? "Promote" : "Demote"}
        busy={busy}
        description={
          target?.role === "admin" ? (
            <>
              Make <strong>{target ? displayName(target.user) : ""}</strong> an admin? Admins can
              manage team tasks and open the admin panel.
            </>
          ) : (
            <>
              Demote <strong>{target ? displayName(target.user) : ""}</strong> to a normal user?
              They will lose access to the admin panel.
            </>
          )
        }
        onConfirm={handleConfirm}
      />
    </div>
  );
}
