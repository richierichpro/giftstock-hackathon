import "server-only";

import { createSupabaseStore } from "./supabase";
import type { Store } from "./types";

export * from "./types";

let cached: Store | undefined;

/** The Postgres store on Supabase. Throws a clear error if Supabase isn't configured. */
export function getStore(): Store {
  cached ??= createSupabaseStore();
  return cached;
}
