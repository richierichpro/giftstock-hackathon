import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { supabasePublicEnv } from "@/lib/supabase/env";

/**
 * Keeps the Supabase sign-in fresh: Server Components can't write cookies, so the refreshed
 * session tokens are written here, before the page renders. Does nothing if Supabase isn't configured.
 */
export async function proxy(request: NextRequest) {
  const env = supabasePublicEnv();
  if (!env) return NextResponse.next();

  // If Supabase can't use our callback address (e.g. a redirect URL not allowed yet), it sends the
  // one-time sign-in code to the Site URL instead. Finish the sign-in rather than dropping it.
  const code = request.nextUrl.searchParams.get("code");
  if (code && request.nextUrl.pathname === "/") {
    const callback = new URL("/auth/callback", request.nextUrl);
    callback.searchParams.set("code", code);
    callback.searchParams.set("next", "/");
    return NextResponse.redirect(callback);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });
  // Refreshes an expiring session and verifies it locally (no Supabase round trip per request).
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  // Skip static files, images, the PWA files and the cron route.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|api/cron|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)"],
};
