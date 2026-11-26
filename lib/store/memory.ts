import "server-only";

import { randomUUID } from "node:crypto";

import {
  StoreError,
  type ClaimType,
  type CreateGiftLimits,
  type Gift,
  type GiftPatch,
  type NewGift,
  type Profile,
  type Store,
} from "./types";

/**
 * In-memory store for practice mode on your own computer (no Supabase project needed).
 * Data lives until the dev server restarts. Never used in production (see lib/store/index.ts).
 */

/** A claim that's been "claiming" this long can be resumed by the same friend. */
export const STALE_CLAIM_MS = 90_000;

const ACTIVE = new Set(["pending", "claiming"]);

interface MemoryData {
  profiles: Map<string, Profile>;
  gifts: Map<string, Gift>;
}

const holder = globalThis as typeof globalThis & { __giftstockMemory?: MemoryData };

function data(): MemoryData {
  holder.__giftstockMemory ??= { profiles: new Map(), gifts: new Map() };
  return holder.__giftstockMemory;
}

export function createMemoryStore(): Store {
  const db = data();

  const sumHolds = (pred: (g: Gift) => boolean) =>
    [...db.gifts.values()].filter((g) => ACTIVE.has(g.status) && pred(g)).reduce((s, g) => s + g.hold_cents, 0);

  const store: Store = {
    kind: "memory",

    async getProfile(id) {
      return db.profiles.get(id) ?? null;
    },
    async upsertProfile(input) {
      const existing = db.profiles.get(input.id);
      const profile: Profile = existing
        ? { ...existing, email: input.email, display_name: input.display_name || existing.display_name }
        : { ...input, tm_user_id: null, deposit_address: null, created_at: new Date().toISOString() };
      db.profiles.set(profile.id, profile);
      return profile;
    },
    async setTmUser(id, tmUserId, depositAddress) {
      const p = db.profiles.get(id);
      if (p) db.profiles.set(id, { ...p, tm_user_id: tmUserId, deposit_address: depositAddress });
    },

    async createGift(input: NewGift, limits: CreateGiftLimits) {
      // Everything below runs without an await, so it's atomic in a single Node process.
      if (sumHolds((g) => g.sender_id === input.sender_id) + input.hold_cents > limits.availableCents) {
        throw new StoreError("insufficient_balance");
      }

      const gift: Gift = {
        ...input,
        id: randomUUID(),
        status: "pending",
        claim_type: null,
        recipient_id: null,
        recipient_country: null,
        claim_started_at: null,
        claim_step: null,
        transfer_id: null,
        transfer_tx: null,
        transfer_explorer_url: null,
        order_id: null,
        order_tx: null,
        order_explorer_url: null,
        executed_qty: null,
        executed_value_cents: null,
        fee: null,
        fallback_reason: null,
        error: null,
        created_at: new Date().toISOString(),
        claimed_at: null,
        cancelled_at: null,
      };
      db.gifts.set(gift.id, gift);
      return gift;
    },
    async reservedCents(senderId) {
      return sumHolds((g) => g.sender_id === senderId);
    },

    async getGiftById(id) {
      return db.gifts.get(id) ?? null;
    },
    async getGiftByCode(code) {
      return [...db.gifts.values()].find((g) => g.code === code) ?? null;
    },
    async listSentGifts(senderId, limit = 50) {
      return [...db.gifts.values()]
        .filter((g) => g.sender_id === senderId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, limit);
    },
    async listReceivedGifts(recipientId, limit = 50) {
      return [...db.gifts.values()]
        .filter((g) => g.recipient_id === recipientId)
        .sort((a, b) => (b.claimed_at ?? b.created_at).localeCompare(a.claimed_at ?? a.created_at))
        .slice(0, limit);
    },

    async cancelGift(id, senderId) {
      const g = db.gifts.get(id);
      if (!g || g.sender_id !== senderId || g.status !== "pending") return false;
      db.gifts.set(id, { ...g, status: "cancelled", cancelled_at: new Date().toISOString() });
      return true;
    },
    async lockForClaim(id, recipientId, claimType: ClaimType, country) {
      const g = db.gifts.get(id);
      if (!g) return null;
      const now = Date.now();
      const fresh = g.status === "pending" && Date.parse(g.expires_at) > now;
      const resumable =
        g.status === "claiming" &&
        g.recipient_id === recipientId &&
        Date.parse(g.claim_started_at ?? "0") < now - STALE_CLAIM_MS;
      if (!fresh && !resumable) return null;
      const locked: Gift = fresh
        ? { ...g, status: "claiming", recipient_id: recipientId, claim_type: claimType, recipient_country: country, claim_started_at: new Date(now).toISOString() }
        : { ...g, claim_started_at: new Date(now).toISOString() };
      db.gifts.set(id, locked);
      return locked;
    },
    async releaseClaim(id) {
      const g = db.gifts.get(id);
      if (!g || g.status !== "claiming") return;
      db.gifts.set(id, { ...g, status: "pending", recipient_id: null, claim_type: null, recipient_country: null, claim_started_at: null, claim_step: null });
    },
    async updateGift(id, patch: GiftPatch) {
      const g = db.gifts.get(id);
      if (!g) throw new StoreError("not_found");
      const next = { ...g, ...patch };
      db.gifts.set(id, next);
      return next;
    },
    async casGift(id, expect, patch: GiftPatch) {
      const g = db.gifts.get(id);
      if (!g || g.status !== "claiming" || g.claim_step !== expect) return null;
      const next = { ...g, ...patch };
      db.gifts.set(id, next);
      return next;
    },
    async expireGifts() {
      let n = 0;
      const now = Date.now();
      for (const g of db.gifts.values()) {
        if (g.status === "pending" && Date.parse(g.expires_at) <= now) {
          db.gifts.set(g.id, { ...g, status: "expired" });
          n++;
        }
      }
      return n;
    },
  };
  return store;
}
