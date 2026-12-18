"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarRange, CalendarDays, LayoutDashboard, ListTodo, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/week", label: "Weekly planner", icon: CalendarRange, exact: false },
  { href: "/admin/schedule", label: "Schedule", icon: CalendarDays, exact: false },
  { href: "/admin/tasks", label: "Tasks", icon: ListTodo, exact: false },
  { href: "/admin/users", label: "Users", icon: Users, exact: false },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Admin sections"
      className="border-b border-border bg-card/60"
    >
      <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 py-2 sm:px-6">
        {LINKS.map((link) => {
          const active = link.exact ? pathname === link.href : pathname.startsWith(link.href);
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              {link.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
