import "server-only";

import { isProductionRuntime } from "@/lib/config";
import { isSupabaseConfigured } from "@/lib/supabase/env";

import { createMemoryStore } from "./memory";
import { createSupabaseStore } from "./supabase";
import type { Store } from "./types";

export * from "./types";

let cached: Store | undefined;

/** Supabase when configured. Otherwise the in-memory practice store, which production refuses. */
export function getStore(): Store {
  if (cached) return cached;
  if (isSupabaseConfigured()) {
    cached = createSupabaseStore();
  } else if (isProductionRuntime()) {
    throw new Error("Supabase must be configured in production (NEXT_PUBLIC_SUPABASE_URL and keys).");
  } else {
    cached = createMemoryStore();
  }
  return cached;
}
