"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getProfile, requireUser } from "@/lib/auth";
import { findGiftAsset, GIFT_AMOUNTS } from "@/lib/gift-assets";
import { centsToDecimal } from "@/lib/money";
import { getStore } from "@/lib/store";
import { getTrueMarkets, NoOrderCreatedError, TrueMarketsError } from "@/lib/truemarkets";
import { ensureTmUser, listingFor, usdcAvailableCents } from "@/lib/wallet";

function failMessage(err: unknown): string {
  if (err instanceof NoOrderCreatedError) {
    const issues = err.quote?.issues?.join(" ") ?? "";
    if (/minimum/i.test(issues)) return "min";
    if (/balance/i.test(issues)) return "balance";
  }
  if (err instanceof TrueMarketsError && err.isCountryRestricted) return "restricted";
  return "failed";
}

/** Buy with free USDC. Money reserved for unclaimed gifts can't be spent here. */
export async function buyAction(formData: FormData) {
  const user = await requireUser("/trade?side=buy");
  const asset = findGiftAsset(String(formData.get("asset")));
  const amount = Number(formData.get("amount"));
  if (!asset || !(GIFT_AMOUNTS as readonly number[]).includes(amount)) redirect("/trade?side=buy&error=input");

  const profile = await getProfile(user);
  const { tmUserId } = await ensureTmUser(profile);
  const [walletCents, reservedCents] = await Promise.all([usdcAvailableCents(tmUserId), getStore().reservedCents(profile.id)]);
  if (walletCents - reservedCents < amount * 100) redirect(`/trade?side=buy&asset=${asset.key}&error=balance`);

  let error: string | null = null;
  try {
    const listing = await listingFor(asset);
    const { order } = await getTrueMarkets().marketOrder(tmUserId, { assetId: listing.id, side: "buy", qty: centsToDecimal(amount * 100) });
    if (order.status === "failed" || order.status === "canceled") error = "failed";
  } catch (err) {
    console.error("[trade] buy", err);
    error = failMessage(err);
  }
  if (error) redirect(`/trade?side=buy&asset=${asset.key}&error=${error}`);
  revalidatePath("/portfolio");
  redirect("/portfolio");
}

/** Sell a whole holding back to USDC. */
export async function sellAction(formData: FormData) {
  const user = await requireUser("/trade?side=sell");
  const assetId = String(formData.get("assetId") ?? "");
  const profile = await getProfile(user);
  const { tmUserId } = await ensureTmUser(profile);
  const tm = getTrueMarkets();
  const balance = (await tm.getBalances(tmUserId)).find((b) => b.asset_id === assetId && !b.stable);
  if (!balance || !(Number(balance.available) > 0)) redirect("/trade?side=sell&error=input");

  let error: string | null = null;
  try {
    const { order } = await tm.marketOrder(tmUserId, { assetId, side: "sell", qty: balance.available });
    if (order.status === "failed" || order.status === "canceled") error = "failed";
  } catch (err) {
    console.error("[trade] sell", err);
    error = failMessage(err);
  }
  if (error) redirect(`/trade?side=sell&error=${error}`);
  revalidatePath("/portfolio");
  redirect("/portfolio");
}
