import Link from "next/link";
import { CalendarCheck, Flame, Lock, TrendingUp } from "lucide-react";
import type { ProgressSummary } from "@/lib/data";
import { Card, CardContent } from "@/components/ui/card";

export function ProgressCard({ progress }: { progress: ProgressSummary | null }) {
  if (!progress) {
    return (
      <Card>
        <CardContent className="flex flex-col gap-3 pt-5 sm:pt-5">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Lock className="h-4 w-4 text-muted-foreground" />
            Track your progress
          </div>
          <p className="text-sm text-muted-foreground">
            Browse freely. Log in to tick tasks off and keep a streak.
          </p>
          <Link
            href="/login?next=/calendar"
            className="text-sm font-medium text-primary hover:underline"
          >
            Log in to track your progress
          </Link>
        </CardContent>
      </Card>
    );
  }

  const items = [
    {
      label: "This week",
      value: `${progress.weekCompleted}/${progress.weekTotal}`,
      icon: CalendarCheck,
    },
    {
      label: "This month",
      value: `${progress.monthCompleted}/${progress.monthTotal}`,
      icon: TrendingUp,
    },
    {
      label: "Current streak",
      value: `${progress.streak} ${progress.streak === 1 ? "day" : "days"}`,
      icon: Flame,
    },
  ];

  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {items.map((item) => (
        <Card key={item.label}>
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <item.icon className="h-3.5 w-3.5" />
              <span className="truncate">{item.label}</span>
            </div>
            <p className="mt-1 text-lg font-semibold tracking-tight sm:text-xl">{item.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
