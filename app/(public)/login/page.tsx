import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Log in" };

function safeNext(value: string | string[] | undefined): string {
  const v = Array.isArray(value) ? value[0] : value;
  if (!v || !v.startsWith("/") || v.startsWith("//")) return "/calendar";
  return v;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const initialError = params.error === "auth" ? "Login failed. Try again." : undefined;

  let hasUser = false;
  try {
    hasUser = Boolean((await getSession()).user);
  } catch {
    hasUser = false;
  }
  if (hasUser) redirect(next);

  return (
    <div className="mx-auto flex max-w-6xl flex-col items-center px-4 py-12 sm:px-6 sm:py-20">
      <LoginForm next={next} initialError={initialError} />
    </div>
  );
}
