import { NextResponse, type NextRequest } from "next/server";

import { safeNext } from "@/lib/auth";
import { appUrl } from "@/lib/config";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSessionClient } from "@/lib/supabase/server";

/** Google and email links land here with a one-time code, which becomes the session cookie. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  const base = appUrl();

  if (!code || !isSupabaseConfigured()) {
    return NextResponse.redirect(`${base}/signin?error=link&next=${encodeURIComponent(next)}`);
  }
  const supabase = await createSessionClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${base}/signin?error=link&next=${encodeURIComponent(next)}`);
  }
  return NextResponse.redirect(`${base}${next}`);
}
