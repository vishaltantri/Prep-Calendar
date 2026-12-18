"use client";

import { usePathname } from "next/navigation";
import type { Profile } from "@/lib/types";
import { SiteHeader } from "./site-header";

/** Uses the translucent navbar on the landing page only. */
export function PublicHeader({ profile }: { profile: Profile | null }) {
  const pathname = usePathname();
  return <SiteHeader profile={profile} variant={pathname === "/" ? "transparent" : "solid"} />;
}
