"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { UserCog } from "lucide-react";
import { toast } from "sonner";
import { setUserRole } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Role } from "@/lib/types";

export function UserRoleControl({
  userId,
  role,
  name,
  adminCount,
}: {
  userId: string;
  role: Role;
  name: string;
  adminCount: number;
}) {
  const router = useRouter();
  const [target, setTarget] = React.useState<Role | null>(null);
  const [busy, setBusy] = React.useState(false);

  const nextRole: Role = role === "admin" ? "user" : "admin";
  const isLastAdmin = role === "admin" && adminCount <= 1;

  async function handleConfirm() {
    if (!target) return;
    if (target === "user" && role === "admin" && adminCount <= 1) {
      toast.error("You cannot demote the last admin.");
      setTarget(null);
      return;
    }
    setBusy(true);
    const res = await setUserRole({ userId, role: target });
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

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={isLastAdmin && nextRole === "user"}
        title={
          isLastAdmin && nextRole === "user" ? "Cannot demote the last admin" : undefined
        }
        onClick={() => setTarget(nextRole)}
      >
        <UserCog className="h-3.5 w-3.5" />
        {role === "admin" ? "Demote" : "Promote"}
      </Button>
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => !open && setTarget(null)}
        title={target === "admin" ? "Promote to admin?" : "Demote to user?"}
        destructive={target === "user"}
        confirmLabel={target === "admin" ? "Promote" : "Demote"}
        busy={busy}
        description={
          target === "admin" ? (
            <>
              Make <strong>{name}</strong> an admin? Admins can manage team tasks and open the
              admin panel.
            </>
          ) : (
            <>
              Demote <strong>{name}</strong> to a normal user? They will lose access to the admin
              panel.
            </>
          )
        }
        onConfirm={handleConfirm}
      />
    </>
  );
}
