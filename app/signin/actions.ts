"use server";

import { redirect } from "next/navigation";

import { safeNext, signOut } from "@/lib/auth";
import { appUrl } from "@/lib/config";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSessionClient } from "@/lib/supabase/server";

function callbackUrl(next: string) {
  return `${appUrl()}/auth/callback?next=${encodeURIComponent(safeNext(next))}`;
}

export async function signInWithGoogle(formData: FormData) {
  const next = safeNext(String(formData.get("next") ?? "/"));
  if (!isSupabaseConfigured()) redirect("/signin?error=config");
  const supabase = await createSessionClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    // Always show Google's account chooser, so someone with two accounts (or a shared laptop)
    // picks the right one instead of being signed in silently as the last-used account.
    options: { redirectTo: callbackUrl(next), queryParams: { prompt: "select_account" } },
  });
  if (error || !data.url) redirect(`/signin?error=google&next=${encodeURIComponent(next)}`);
  redirect(data.url);
}

export interface EmailSignInState {
  sent?: string;
  error?: string;
}

export async function signInWithEmail(_prev: EmailSignInState, formData: FormData): Promise<EmailSignInState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const next = safeNext(String(formData.get("next") ?? "/"));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
    return { error: "Enter a valid email address." };
  }
  if (!isSupabaseConfigured()) return { error: "Sign-in isn't set up yet." };
  const supabase = await createSessionClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: callbackUrl(next), shouldCreateUser: true },
  });
  if (error) return { error: "We couldn't send the email. Wait a minute and try again." };
  return { sent: email };
}

export async function signOutAction() {
  await signOut();
  redirect("/");
}
