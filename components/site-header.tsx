"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarDays, ListTodo, LogOut, Shield } from "lucide-react";
import type { Profile } from "@/lib/types";
import { ENABLE_PERSONAL_TASKS } from "@/lib/config";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";
import { Button } from "./ui/button";

export function SiteHeader({
  profile,
  variant = "solid",
}: {
  profile: Profile | null;
  variant?: "solid" | "transparent";
}) {
  const transparent = variant === "transparent";
  const [scrolled, setScrolled] = React.useState(false);

  React.useEffect(() => {
    if (!transparent) return;
    const onScroll = () => setScrolled(window.scrollY > 8);
    // rAF avoids a synchronous state update inside the effect body.
    const frame = window.requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [transparent]);

  return (
    <header
      data-variant={variant}
      data-scrolled={transparent ? String(scrolled) : undefined}
      className={cn(
        "sticky top-0 z-40",
        transparent
          ? cn(
              "border-b transition-[background-color,border-color] duration-300",
              scrolled
                ? "border-black/5 bg-background/40 backdrop-blur-md dark:border-white/5"
                : "border-transparent bg-transparent",
            )
          : "border-b border-border bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/70",
      )}
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 rounded-lg font-semibold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <CalendarDays className="h-4 w-4" />
          </span>
          <span className="text-sm sm:text-base">Prep Calendar</span>
        </Link>

        <nav className="flex items-center gap-1" aria-label="Main">
          <Button asChild variant="ghost" size="sm">
            <Link href="/calendar">Calendar</Link>
          </Button>
          {profile && ENABLE_PERSONAL_TASKS && (
            <Button asChild variant="ghost" size="sm">
              <Link href="/my-plan" aria-label="My Plan">
                <ListTodo className="h-4 w-4 sm:hidden" />
                <span className="hidden sm:inline">My Plan</span>
              </Link>
            </Button>
          )}
          {profile?.role === "admin" && (
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link href="/admin">
                <Shield className="h-4 w-4" />
                Admin
              </Link>
            </Button>
          )}
          <ThemeToggle />
          {profile ? (
            <form action="/auth/signout" method="post">
              <Button type="submit" variant="outline" size="sm" aria-label="Log out" title="Log out">
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Log out</span>
              </Button>
            </form>
          ) : (
            <Button asChild size="sm">
              <Link href="/login">Log in</Link>
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}
