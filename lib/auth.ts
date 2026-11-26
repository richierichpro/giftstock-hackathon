import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { cache } from "react";

import { isProductionRuntime } from "@/lib/config";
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
// Practice sign-in: only on your own computer when Supabase isn't set up. Two fixed people, so
// you can send a gift as one and claim it as the other. Production refuses it.
// ---------------------------------------------------------------------------------------------

export const PRACTICE_USERS = [
  { id: "00000000-0000-4000-8000-00000000a001", name: "Aarav Shah", email: "aarav@practice.local", role: "Sender" },
  { id: "00000000-0000-4000-8000-00000000b002", name: "Meera Iyer", email: "meera@practice.local", role: "Friend" },
] as const;

const PRACTICE_COOKIE = "gs_practice";

export function isPracticeAuth(): boolean {
  return !isSupabaseConfigured() && !isProductionRuntime();
}

const secretHolder = globalThis as typeof globalThis & { __giftstockPracticeSecret?: Buffer };
function practiceSecret(): Buffer {
  secretHolder.__giftstockPracticeSecret ??= randomBytes(32);
  return secretHolder.__giftstockPracticeSecret;
}
const sign = (id: string) => createHmac("sha256", practiceSecret()).update(id).digest("base64url");

export async function setPracticeSession(userId: string) {
  if (!isPracticeAuth()) throw new Error("Practice sign-in is off.");
  if (!PRACTICE_USERS.some((u) => u.id === userId)) throw new Error("Unknown practice user.");
  (await cookies()).set(PRACTICE_COOKIE, `${userId}.${sign(userId)}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

async function readPracticeSession(): Promise<SessionUser | null> {
  const raw = (await cookies()).get(PRACTICE_COOKIE)?.value;
  if (!raw) return null;
  const [id, sig] = raw.split(".");
  const expected = Buffer.from(sign(id ?? ""));
  const given = Buffer.from(sig ?? "");
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const u = PRACTICE_USERS.find((p) => p.id === id);
  return u ? { id: u.id, email: u.email, name: u.name } : null;
}

// ---------------------------------------------------------------------------------------------
// The signed-in person
// ---------------------------------------------------------------------------------------------

/** The signed-in person, or null. Read once per request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Always per request: a page that asks who's signed in must never be prerendered.
  await connection();
  if (isPracticeAuth()) return readPracticeSession();
  if (!isSupabaseConfigured()) return null;
  const supabase = await createSessionClient();
  // getUser() checks the token with Supabase, so a forged cookie can't pass.
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const meta = data.user.user_metadata ?? {};
  const email = data.user.email ?? null;
  const name = String(meta.full_name || meta.name || email?.split("@")[0] || "Friend").trim().slice(0, 60);
  return { id: data.user.id, email, name };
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
  if (isPracticeAuth()) {
    (await cookies()).delete(PRACTICE_COOKIE);
    return;
  }
  if (isSupabaseConfigured()) {
    const supabase = await createSessionClient();
    await supabase.auth.signOut();
  }
}
