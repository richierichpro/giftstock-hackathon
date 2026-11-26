/**
 * Supabase settings. The URL and publishable (anon) key are public by design. The secret
 * (service-role) key is read only in lib/supabase/admin.ts, which is server-only.
 */
export function supabasePublicEnv(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return url && key ? { url, key } : null;
}

export function isSupabaseConfigured(): boolean {
  return supabasePublicEnv() !== null;
}
