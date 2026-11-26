"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { firstName, getProfile, requireUser } from "@/lib/auth";
import { expiryDays } from "@/lib/config";
import { findGiftAsset, GIFT_AMOUNTS } from "@/lib/gift-assets";
import { feeBufferCents, formatUsd } from "@/lib/money";
import { getStore, StoreError } from "@/lib/store";
import { ensureTmUser, newGiftCode, usdcAvailableCents } from "@/lib/wallet";

export interface ComposeState {
  error?: string;
  values?: { amount: number; recipient: string; note: string };
}

/** Creates a gift: reserves amount + fee buffer from the sender's USDC. No money moves yet. */
export async function createGiftAction(_prev: ComposeState, formData: FormData): Promise<ComposeState> {
  const user = await requireUser("/gift/new");
  const asset = findGiftAsset(String(formData.get("asset") ?? ""));
  const amount = Number(formData.get("amount"));
  const recipient = String(formData.get("recipient") ?? "").trim().replace(/\s+/g, " ");
  const note = String(formData.get("note") ?? "").trim().replace(/\s+/g, " ");
  const values = { amount, recipient, note };

  if (!asset) return { error: "Pick something to gift.", values };
  if (!(GIFT_AMOUNTS as readonly number[]).includes(amount)) return { error: "Pick an amount: $1, $5, $10 or $25.", values };
  if (recipient.length < 1 || recipient.length > 40) return { error: "Add their name (up to 40 characters).", values };
  if (note.length > 140) return { error: "Keep the note under 140 characters.", values };

  const profile = await getProfile(user);
  const amountCents = amount * 100;
  const holdCents = amountCents + feeBufferCents(amountCents);

  let giftId: string;
  try {
    const { tmUserId } = await ensureTmUser(profile);
    const walletCents = await usdcAvailableCents(tmUserId);
    const gift = await getStore().createGift(
      {
        code: newGiftCode(),
        sender_id: profile.id,
        sender_name: firstName(profile.display_name || user.name),
        recipient_name: recipient,
        note,
        asset_key: asset.key,
        amount_cents: amountCents,
        hold_cents: holdCents,
        funded_by: "sender",
        expires_at: new Date(Date.now() + expiryDays() * 86_400_000).toISOString(),
      },
      { availableCents: walletCents },
    );
    giftId = gift.id;
  } catch (err) {
    if (err instanceof StoreError && err.code === "insufficient_balance") {
      return {
        error: `Not enough in your gift balance. This gift sets aside ${formatUsd(holdCents)}. Add money first.`,
        values,
      };
    }
    console.error("[create-gift]", err);
    return { error: "Something went wrong creating the gift. Nothing was charged. Try again.", values };
  }

  revalidatePath("/");
  redirect(`/gift/${giftId}/share`);
}

/** Cancels a pending gift. The reservation ends with it, so the money is free again. */
export async function cancelGiftAction(formData: FormData) {
  const user = await requireUser("/gifts");
  const id = String(formData.get("id") ?? "");
  await getStore().cancelGift(id, user.id);
  revalidatePath("/");
  revalidatePath("/gifts");
  revalidatePath(`/gift/${id}/share`);
}
