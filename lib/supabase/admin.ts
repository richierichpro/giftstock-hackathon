import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { supabasePublicEnv } from "./env";

/** Service-role client. Bypasses row-level security, so it must never reach the browser. */
let admin: SupabaseClient | undefined;

export function createAdminClient(): SupabaseClient {
  if (admin) return admin;
  const env = supabasePublicEnv();
  const secret = process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!env || !secret) {
    throw new Error("Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL, the publishable key and SUPABASE_SECRET_KEY.");
  }
  admin = createClient(env.url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}
