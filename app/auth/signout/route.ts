import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

function originOf(request: NextRequest): string {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  return host ? `${proto}://${host}` : new URL(request.url).origin;
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Ignore and send the user home.
  }
  return NextResponse.redirect(new URL("/", originOf(request)), { status: 303 });
}
