"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getProfile, requireUser } from "@/lib/auth";
import { advanceClaim, ClaimError, stocksAllowedIn } from "@/lib/claim";
import { assetOf } from "@/lib/gift-view";
import { getStore } from "@/lib/store";
import { isGiftCode } from "@/lib/wallet";

/** The friend presses "Open my gift". */
export async function claimGiftAction(formData: FormData) {
  const code = String(formData.get("code") ?? "");
  const wantUsdc = formData.get("as") === "usdc";
  if (!isGiftCode(code)) redirect("/");
  const back = `/g/${code}${wantUsdc ? "?as=usdc" : ""}`;
  const user = await requireUser(back);

  const store = getStore();
  const gift = await store.getGiftByCode(code);
  if (!gift) redirect(`/g/${code}`);
  if (gift.status === "claiming" && gift.recipient_id === user.id) redirect(`/g/${code}/opened`);
  if (gift.status !== "pending") redirect(`/g/${code}`);
  if (gift.sender_id === user.id && gift.funded_by !== "demo") redirect(`/g/${code}?error=own_gift`);

  const profile = await getProfile(user);
  const country = (await headers()).get("x-vercel-ip-country");
  const asset = assetOf(gift);
  let claimType: "asset" | "usdc" = wantUsdc ? "usdc" : "asset";
  let fallback: string | null = null;
  if (claimType === "asset" && asset.assetClass === "stock" && !(await stocksAllowedIn(country))) {
    claimType = "usdc";
    fallback = "restricted";
  }

  const locked = await store.lockForClaim(gift.id, profile.id, claimType, country);
  if (!locked) redirect(`/g/${code}?error=taken`);
  const started = fallback ? await store.updateGift(locked.id, { fallback_reason: fallback }) : locked;

  let errorCode: string | null = null;
  try {
    await advanceClaim(started);
  } catch (err) {
    console.error("[claim]", err);
    errorCode = err instanceof ClaimError ? err.code : "unavailable";
  }
  if (errorCode) {
    const after = await store.getGiftById(gift.id);
    // Still in progress (unexpected error mid-way): the receipt page keeps checking on it.
    if (after?.status === "claiming") redirect(`/g/${code}/opened`);
    redirect(`/g/${code}?error=${errorCode}${wantUsdc ? "&as=usdc" : ""}`);
  }
  redirect(`/g/${code}/opened`);
}
