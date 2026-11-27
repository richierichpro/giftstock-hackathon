import "server-only";

import { connection } from "next/server";
import { redirect } from "next/navigation";
import { cache } from "react";

import { getStore, type Profile } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSessionClient } from "@/lib/supabase/server";

export interface SessionUser {
  id: string;
  email: string | null;
  /** Full name from Google, or the part of the email before the @. */
  name: string;
}

// ---------------------------------------------------------------------------------------------
// The signed-in person
// ---------------------------------------------------------------------------------------------

/** The signed-in person, or null. Read once per request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Always per request: a page that asks who's signed in must never be prerendered.
  await connection();
  if (!isSupabaseConfigured()) return null;
  const supabase = await createSessionClient();
  // getClaims() verifies the session token's signature against the project's public signing key
  // (ES256), so a forged cookie can't pass, without a round trip to Supabase on every page.
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const email = typeof claims.email === "string" && claims.email ? claims.email : null;
  const name = String(meta.full_name || meta.name || email?.split("@")[0] || "Friend").trim().slice(0, 60);
  return { id: claims.sub, email, name };
});

/** The signed-in person, or a redirect to sign in that comes back to `next`. */
export async function requireUser(next: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/signin?next=${encodeURIComponent(safeNext(next))}`);
  return user;
}

/** Their profile row, created on first visit. */
export const getProfile = cache(async (user: SessionUser): Promise<Profile> => {
  const store = getStore();
  const existing = await store.getProfile(user.id);
  if (existing && existing.display_name === user.name && existing.email === user.email) return existing;
  return store.upsertProfile({ id: user.id, email: user.email, display_name: user.name });
});

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

/** Only same-site paths, so a sign-in link can't bounce someone to another website. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}

export async function signOut() {
  if (isSupabaseConfigured()) {
    const supabase = await createSessionClient();
    await supabase.auth.signOut();
  }
}
