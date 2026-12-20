import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function AdminUserNotFound() {
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-3 py-10 text-center sm:py-10">
          <h1 className="text-xl font-semibold tracking-tight">User not found</h1>
          <p className="text-sm text-muted-foreground">
            This user does not exist or was removed.
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/users">Back to users</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
