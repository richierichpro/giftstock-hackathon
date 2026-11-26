import type { GiftAssetKey } from "@/lib/gift-assets";

export type GiftStatus = "pending" | "claiming" | "completed" | "failed" | "cancelled" | "expired";
export type ClaimType = "asset" | "usdc";
/** Where a claim got to, saved before each step so a retry resumes instead of paying twice. */
export type ClaimStep = "transferring" | "transferred" | "buying" | "done";

export interface Profile {
  id: string;
  email: string | null;
  display_name: string;
  tm_user_id: string | null;
  deposit_address: string | null;
  created_at: string;
}

export interface Gift {
  id: string;
  code: string;
  sender_id: string;
  sender_name: string;
  recipient_name: string;
  note: string;
  asset_key: GiftAssetKey;
  amount_cents: number;
  /** What's reserved from the sender's balance: the amount plus a small fee buffer. */
  hold_cents: number;
  status: GiftStatus;
  claim_type: ClaimType | null;
  recipient_id: string | null;
  recipient_country: string | null;
  claim_started_at: string | null;
  claim_step: ClaimStep | null;
  transfer_id: string | null;
  transfer_tx: string | null;
  transfer_explorer_url: string | null;
  order_id: string | null;
  order_tx: string | null;
  order_explorer_url: string | null;
  executed_qty: string | null;
  executed_value_cents: number | null;
  fee: string | null;
  /** Why the friend got USDC instead of the asset, when that happened. */
  fallback_reason: string | null;
  error: string | null;
  created_at: string;
  expires_at: string;
  claimed_at: string | null;
  cancelled_at: string | null;
}

export interface NewGift {
  code: string;
  sender_id: string;
  sender_name: string;
  recipient_name: string;
  note: string;
  asset_key: GiftAssetKey;
  amount_cents: number;
  hold_cents: number;
  expires_at: string;
}

/** Fields the claim flow may change. */
export type GiftPatch = Partial<
  Pick<
    Gift,
    | "status"
    | "claim_type"
    | "claim_step"
    | "transfer_id"
    | "transfer_tx"
    | "transfer_explorer_url"
    | "order_id"
    | "order_tx"
    | "order_explorer_url"
    | "executed_qty"
    | "executed_value_cents"
    | "fee"
    | "fallback_reason"
    | "error"
    | "claimed_at"
  >
>;

export interface CreateGiftLimits {
  /** Spendable USDC in the sender's wallet right now, in cents. */
  availableCents: number;
}

export type StoreErrorCode =
  | "insufficient_balance"
  | "not_found";

export class StoreError extends Error {
  constructor(
    readonly code: StoreErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "StoreError";
  }
}

export interface Store {
  kind: "memory" | "supabase";
  getProfile(id: string): Promise<Profile | null>;
  /** Creates the profile or refreshes its name and email. Keeps the True Markets link. */
  upsertProfile(input: { id: string; email: string | null; display_name: string }): Promise<Profile>;
  setTmUser(id: string, tmUserId: string, depositAddress: string): Promise<void>;

  /**
   * Inserts a gift only if the sender's wallet can cover it after everything already reserved.
   * Atomic: two gifts created at once can't both spend the same dollars.
   */
  createGift(gift: NewGift, limits: CreateGiftLimits): Promise<Gift>;
  /** USDC (cents) reserved by the sender's pending and in-progress gifts. */
  reservedCents(senderId: string): Promise<number>;

  getGiftById(id: string): Promise<Gift | null>;
  getGiftByCode(code: string): Promise<Gift | null>;
  listSentGifts(senderId: string, limit?: number): Promise<Gift[]>;
  listReceivedGifts(recipientId: string, limit?: number): Promise<Gift[]>;

  /** pending -> cancelled, only by the sender. False if it was no longer pending. */
  cancelGift(id: string, senderId: string): Promise<boolean>;
  /**
   * The claim lock: pending (and not expired) -> claiming, in one statement. Returns null if
   * someone else got there first. Also lets the same friend resume a claim that stalled.
   */
  lockForClaim(
    id: string,
    recipientId: string,
    claimType: ClaimType,
    country: string | null,
  ): Promise<Gift | null>;
  /** claiming -> pending, for a claim that failed before any money moved. */
  releaseClaim(id: string): Promise<void>;
  updateGift(id: string, patch: GiftPatch): Promise<Gift>;
  /**
   * Compare-and-set on the claim step: applies the patch only if the gift is still "claiming" at
   * step `expect`. Returns null if another request moved it first, so two requests can never both
   * run the same money-moving step.
   */
  casGift(id: string, expect: ClaimStep | null, patch: GiftPatch): Promise<Gift | null>;
  /** pending gifts past expires_at -> expired. Returns how many. */
  expireGifts(): Promise<number>;
}
