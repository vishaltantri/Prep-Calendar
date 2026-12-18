import { getSession } from "@/lib/auth";
import { PublicHeader } from "@/components/public-header";
import { SiteFooter } from "@/components/site-footer";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  let profile = null;
  try {
    profile = (await getSession()).profile;
  } catch {
    // Supabase not configured yet (first local run). Pages show a helpful error.
    profile = null;
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader profile={profile} />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
