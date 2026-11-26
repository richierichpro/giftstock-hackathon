import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createAdminClient } from "@/lib/supabase/admin";

import {
  StoreError,
  type CreateGiftLimits,
  type Gift,
  type NewGift,
  type Profile,
  type Store,
  type StoreErrorCode,
} from "./types";

/** Postgres store on Supabase. Server only: it uses the service-role key. */

/** A claim that's been "claiming" this long can be resumed by the same friend. */
const STALE_CLAIM_MS = 90_000;

const RPC_ERRORS: StoreErrorCode[] = ["insufficient_balance"];

function fail(what: string, error: { message: string } | null): never {
  throw new Error(`Database error while ${what}: ${error?.message ?? "unknown"}`);
}

export function createSupabaseStore(): Store {
  const sb: SupabaseClient = createAdminClient();

  const sumHolds = async (filter: (q: ReturnType<typeof base>) => ReturnType<typeof base>) => {
    const { data, error } = await filter(base());
    if (error) fail("reading reservations", error);
    return (data ?? []).reduce((s: number, r: { amount_cents: number }) => s + r.amount_cents, 0);
  };
  const base = () => sb.from("reservations").select("amount_cents");

  return {
    kind: "supabase",

    async getProfile(id) {
      const { data, error } = await sb.from("profiles").select("*").eq("id", id).maybeSingle();
      if (error) fail("reading a profile", error);
      return (data as Profile | null) ?? null;
    },
    async upsertProfile(input) {
      const { data, error } = await sb
        .from("profiles")
        .upsert({ id: input.id, email: input.email, display_name: input.display_name }, { onConflict: "id" })
        .select("*")
        .single();
      if (error) fail("saving a profile", error);
      return data as Profile;
    },
    async setTmUser(id, tmUserId, depositAddress) {
      const { error } = await sb.from("profiles").update({ tm_user_id: tmUserId, deposit_address: depositAddress }).eq("id", id);
      if (error) fail("linking a True Markets user", error);
    },

    async createGift(gift: NewGift, limits: CreateGiftLimits) {
      const { data, error } = await sb
        .rpc("create_gift", {
          p_code: gift.code,
          p_sender_id: gift.sender_id,
          p_sender_name: gift.sender_name,
          p_recipient_name: gift.recipient_name,
          p_note: gift.note,
          p_asset_key: gift.asset_key,
          p_amount_cents: gift.amount_cents,
          p_hold_cents: gift.hold_cents,
          p_expires_at: gift.expires_at,
          p_available_cents: limits.availableCents,
        })
        .single();
      if (error) {
        const code = RPC_ERRORS.find((c) => error.message.includes(c));
        if (code) throw new StoreError(code);
        fail("creating a gift", error);
      }
      return data as Gift;
    },
    async reservedCents(senderId) {
      return sumHolds((q) => q.eq("user_id", senderId));
    },

    async getGiftById(id) {
      const { data, error } = await sb.from("gifts").select("*").eq("id", id).maybeSingle();
      if (error) fail("reading a gift", error);
      return (data as Gift | null) ?? null;
    },
    async getGiftByCode(code) {
      const { data, error } = await sb.from("gifts").select("*").eq("code", code).maybeSingle();
      if (error) fail("reading a gift", error);
      return (data as Gift | null) ?? null;
    },
    async listSentGifts(senderId, limit = 50) {
      const { data, error } = await sb
        .from("gifts")
        .select("*")
        .eq("sender_id", senderId)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) fail("listing gifts", error);
      return (data ?? []) as Gift[];
    },
    async listReceivedGifts(recipientId, limit = 50) {
      const { data, error } = await sb
        .from("gifts")
        .select("*")
        .eq("recipient_id", recipientId)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) fail("listing gifts", error);
      return (data ?? []) as Gift[];
    },

    async cancelGift(id, senderId) {
      const { data, error } = await sb
        .from("gifts")
        .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
        .eq("id", id)
        .eq("sender_id", senderId)
        .eq("status", "pending")
        .select("id");
      if (error) fail("cancelling a gift", error);
      return (data ?? []).length === 1;
    },
    async lockForClaim(id, recipientId, claimType, country) {
      const now = new Date();
      // The claim lock: a single UPDATE ... WHERE status = 'pending'. Postgres runs it atomically,
      // so if two people claim at once, exactly one gets the row back.
      const fresh = await sb
        .from("gifts")
        .update({
          status: "claiming",
          recipient_id: recipientId,
          claim_type: claimType,
          recipient_country: country,
          claim_started_at: now.toISOString(),
        })
        .eq("id", id)
        .eq("status", "pending")
        .gt("expires_at", now.toISOString())
        .select("*")
        .maybeSingle();
      if (fresh.error) fail("locking a gift", fresh.error);
      if (fresh.data) return fresh.data as Gift;

      // The same friend may resume a claim that stalled (closed tab, timeout).
      const resumed = await sb
        .from("gifts")
        .update({ claim_started_at: now.toISOString() })
        .eq("id", id)
        .eq("status", "claiming")
        .eq("recipient_id", recipientId)
        .lt("claim_started_at", new Date(now.getTime() - STALE_CLAIM_MS).toISOString())
        .select("*")
        .maybeSingle();
      if (resumed.error) fail("resuming a claim", resumed.error);
      return (resumed.data as Gift | null) ?? null;
    },
    async releaseClaim(id) {
      const { error } = await sb
        .from("gifts")
        .update({ status: "pending", recipient_id: null, claim_type: null, recipient_country: null, claim_started_at: null, claim_step: null })
        .eq("id", id)
        .eq("status", "claiming");
      if (error) fail("releasing a claim", error);
    },
    async updateGift(id, patch) {
      const { data, error } = await sb.from("gifts").update(patch).eq("id", id).select("*").single();
      if (error) fail("updating a gift", error);
      return data as Gift;
    },
    async casGift(id, expect, patch) {
      let q = sb.from("gifts").update(patch).eq("id", id).eq("status", "claiming");
      q = expect === null ? q.is("claim_step", null) : q.eq("claim_step", expect);
      const { data, error } = await q.select("*").maybeSingle();
      if (error) fail("advancing a claim", error);
      return (data as Gift | null) ?? null;
    },
    async expireGifts() {
      const { data, error } = await sb
        .from("gifts")
        .update({ status: "expired" })
        .eq("status", "pending")
        .lte("expires_at", new Date().toISOString())
        .select("id");
      if (error) fail("expiring gifts", error);
      return (data ?? []).length;
    },
  };
}
