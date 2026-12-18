"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Shield, User, UserCog } from "lucide-react";
import { toast } from "sonner";
import { setUserRole } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Role } from "@/lib/types";

export interface AdminUserRow {
  id: string;
  display_name: string | null;
  email: string | null;
  avatar_url: string | null;
  role: Role;
  created_at: string;
  completions: number;
}

export function UserTable({
  users,
  currentUserId,
}: {
  users: AdminUserRow[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [target, setTarget] = React.useState<{ user: AdminUserRow; role: Role } | null>(null);
  const [busy, setBusy] = React.useState(false);

  const adminCount = users.filter((u) => u.role === "admin").length;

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
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No users yet. People appear here after their first login.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <div className="hidden grid-cols-[1fr_140px_130px_110px] gap-3 px-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:grid">
        <span>User</span>
        <span>Role</span>
        <span>Completed</span>
        <span className="text-right">Action</span>
      </div>

      <ul className="space-y-2">
        {users.map((user) => {
          const isSelf = user.id === currentUserId;
          const isLastAdmin = user.role === "admin" && adminCount <= 1;
          const name = user.display_name || user.email || "Unnamed user";
          const nextRole: Role = user.role === "admin" ? "user" : "admin";
          return (
            <li key={user.id}>
              <Card>
                <CardContent className="grid gap-3 p-4 sm:grid-cols-[1fr_140px_130px_110px] sm:items-center">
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
                      <p className="truncate text-sm font-medium">
                        {name}
                        {isSelf && (
                          <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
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

                  <div className="text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">{user.completions}</span> tasks
                  </div>

                  <div className="sm:text-right">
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
              <strong>{target.user.display_name || target.user.email}</strong> will be able to
              create tasks, schedule entries, manage links, and change other users&apos; roles.
            </>
          ) : (
            <>
              <strong>{target?.user.display_name || target?.user.email}</strong> will lose access to
              the admin panel.
            </>
          )
        }
        onConfirm={handleConfirm}
      />
    </div>
  );
}
