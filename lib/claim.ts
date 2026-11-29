import "server-only";

import { isProductionRuntime } from "@/lib/config";
import { assetOf } from "@/lib/gift-view";
import { centsToDecimal, toCentsFloor } from "@/lib/money";
import { getStore, type ClaimStep, type Gift, type GiftPatch, type Profile } from "@/lib/store";
import {
  FINAL_ORDER_STATUSES,
  getTrueMarkets,
  NoOrderCreatedError,
  TrueMarketsError,
  type OrderDetail,
} from "@/lib/truemarkets";
import { ensureTmUser, explorerLink, fundingUsdc, listingFor, usdcAvailableCents } from "@/lib/wallet";

/**
 * Claiming a gift, as a step machine:
 *
 *   (null) --transfer USDC sender -> friend--> transferring --confirmed--> transferred
 *   transferred --market buy in the friend's wallet--> buying --filled--> done (completed)
 *
 * A "usdc" claim stops after the transfer. Every step is claimed with a compare-and-set on
 * claim_step before it runs, and the True Markets id is saved as soon as it exists, so a retry, a
 * second tab or the status poller resumes the claim instead of moving money twice.
 */

export class ClaimError extends Error {
  constructor(
    readonly code: "taken" | "own_gift" | "unavailable" | "transfer_failed" | "busy",
    message: string,
  ) {
    super(message);
    this.name = "ClaimError";
  }
}

/** How long a step may sit without its True Markets id before we treat it as abandoned. */
const ABANDONED_MS = 3 * 60_000;
/** How long one request waits for an on-chain order before handing over to the status poller. */
const ORDER_WAIT_MS = 20_000;
/** How long to wait for a completed transfer to show up as spendable in the friend's wallet. */
const BALANCE_WAIT_MS = 20_000;
/** True Markets' smallest on-chain order. */
const MIN_ORDER_CENTS = 100;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const log = (gift: Gift, msg: string, extra: Record<string, unknown> = {}) =>
  console.info(`[claim] ${JSON.stringify({ gift: gift.id, step: gift.claim_step, msg, ...extra })}`);

// ---------------------------------------------------------------------------------------------
// Can stocks be bought for this friend?
// ---------------------------------------------------------------------------------------------

const restrictionsCache = globalThis as typeof globalThis & {
  __giftstockRestrictions?: { at: number; stockCountries: Set<string> };
};

/**
 * True Markets checks the country of *our server*. We also check the friend's own country (from
 * Vercel's IP geolocation) against the same rules. Unknown counts as restricted in production.
 */
export async function stocksAllowedIn(country: string | null): Promise<boolean> {
  const c = country?.toUpperCase() ?? (isProductionRuntime() ? null : (process.env.DEV_COUNTRY ?? "IN").toUpperCase());
  if (!c || c === "XX") return false;
  const cached = restrictionsCache.__giftstockRestrictions;
  let blocked = cached && Date.now() - cached.at < 10 * 60_000 ? cached.stockCountries : null;
  if (!blocked) {
    const rules = await getTrueMarkets().getRestrictions();
    blocked = new Set(rules.filter((r) => r.asset_class === "stock").flatMap((r) => r.countries.map((x) => x.code.toUpperCase())));
    restrictionsCache.__giftstockRestrictions = { at: Date.now(), stockCountries: blocked };
  }
  return !blocked.has(c);
}

// ---------------------------------------------------------------------------------------------
// Running a claim
// ---------------------------------------------------------------------------------------------

async function sourceWallet(gift: Gift): Promise<string> {
  const sender = await getStore().getProfile(gift.sender_id);
  if (!sender?.tm_user_id) throw new Error("The sender has no True Markets wallet.");
  return sender.tm_user_id;
}

async function recipientProfile(gift: Gift): Promise<Profile> {
  const p = gift.recipient_id ? await getStore().getProfile(gift.recipient_id) : null;
  if (!p) throw new Error("The claim has no recipient profile.");
  return p;
}

/** Moves a claim forward as far as it can go in this request. Safe to call repeatedly. */
export async function advanceClaim(start: Gift): Promise<Gift> {
  const store = getStore();
  let gift = start;

  for (let guard = 0; guard < 6 && gift.status === "claiming"; guard++) {
    const before = gift.claim_step;
    switch (gift.claim_step) {
      case null:
        gift = await stepTransfer(gift);
        break;
      case "transferring":
        gift = await stepConfirmTransfer(gift);
        break;
      case "transferred":
        gift = gift.claim_type === "usdc" ? await complete(gift, "transferred", await usdcResult(gift, null)) : await stepBuy(gift);
        break;
      case "buying":
        gift = await stepConfirmBuy(gift);
        break;
      case "done":
        return gift;
    }
    // No progress this round (waiting on-chain, or another request owns the step): stop here.
    if (gift.claim_step === before && gift.status === "claiming") break;
  }
  return (await store.getGiftById(gift.id)) ?? gift;
}

async function stepTransfer(gift: Gift): Promise<Gift> {
  const store = getStore();
  const claimed = await store.casGift(gift.id, null, { claim_step: "transferring" });
  if (!claimed) return (await store.getGiftById(gift.id)) ?? gift;

  const tm = getTrueMarkets();
  const [usdc, source, recipient] = await Promise.all([fundingUsdc(), sourceWallet(claimed), recipientProfile(claimed)]);
  const to = await ensureTmUser(recipient);
  if (to.tmUserId === source) {
    await store.releaseClaim(claimed.id);
    throw new ClaimError("own_gift", "You can't claim your own gift. Send the link to someone else.");
  }
  // Send everything set aside: True Markets takes its network fee out of the transfer, so sending
  // only the gift amount would leave the friend short (and below the $1.00 order minimum).
  const sendCents = claimed.hold_cents;
  log(claimed, "transfer start", { cents: sendCents });

  let transfer;
  try {
    transfer = await tm.sendFunds(source, { assetId: usdc.id, qty: centsToDecimal(sendCents), to: to.address });
  } catch (err) {
    // A 4xx means True Markets refused before anything moved: put the gift back so it can be
    // claimed again. Anything else leaves the outcome unknown, so we stop and flag it.
    const refused = err instanceof TrueMarketsError && err.status >= 400 && err.status < 500;
    log(claimed, "transfer error", { refused, error: String(err), request_id: (err as TrueMarketsError).requestId });
    if (refused) {
      await store.releaseClaim(claimed.id);
      throw new ClaimError("transfer_failed", transferRefusalMessage(err as TrueMarketsError));
    }
    return store.updateGift(claimed.id, { status: "failed", error: `transfer outcome unknown: ${String(err)}`.slice(0, 500) });
  }

  if (transfer.status === "failed") {
    log(claimed, "transfer failed", { transfer: transfer.id });
    await store.releaseClaim(claimed.id);
    throw new ClaimError("transfer_failed", "The transfer didn't go through. Nothing was sent. Try again in a minute.");
  }
  const chain = usdc.chain;
  const next = await store.casGift(claimed.id, "transferring", {
    claim_step: transfer.status === "completed" ? "transferred" : "transferring",
    transfer_id: transfer.id,
    transfer_tx: transfer.tx_hash ?? null,
    transfer_explorer_url: explorerLink(transfer.explorer_url, transfer.tx_hash, chain ?? "base"),
  });
  log(claimed, "transfer done", { transfer: transfer.id, status: transfer.status });
  return next ?? (await store.getGiftById(claimed.id)) ?? claimed;
}

function transferRefusalMessage(err: TrueMarketsError): string {
  if (err.isInsufficientBalance || /balance/i.test(err.message)) {
    return "The sender's wallet doesn't have enough USDC for this gift right now. Let them know.";
  }
  if (/minimum/i.test(err.message)) return "This gift is below the smallest amount True Markets can send.";
  return "True Markets couldn't send this gift just now. Nothing was sent. Try again in a minute.";
}

async function stepConfirmTransfer(gift: Gift): Promise<Gift> {
  const store = getStore();
  if (!gift.transfer_id) {
    // The request that started the transfer died before saving its id. We can't tell from here
    // whether money moved, so after a while we stop and flag it instead of sending again.
    if (Date.parse(gift.claim_started_at ?? "0") < Date.now() - ABANDONED_MS) {
      log(gift, "transfer abandoned without id");
      return store.updateGift(gift.id, { status: "failed", error: "transfer started but its id was never saved" });
    }
    return gift;
  }
  const transfer = await getTrueMarkets().getTransfer(await sourceWallet(gift), gift.transfer_id);
  if (transfer.status === "completed") {
    const usdc = await fundingUsdc();
    return (
      (await store.casGift(gift.id, "transferring", {
        claim_step: "transferred",
        transfer_tx: transfer.tx_hash ?? null,
        transfer_explorer_url: explorerLink(transfer.explorer_url, transfer.tx_hash, usdc.chain ?? "base"),
      })) ?? gift
    );
  }
  if (transfer.status === "failed") {
    await store.releaseClaim(gift.id);
    return (await store.getGiftById(gift.id)) ?? gift;
  }
  return gift;
}

async function stepBuy(gift: Gift): Promise<Gift> {
  const store = getStore();
  const claimed = await store.casGift(gift.id, "transferred", { claim_step: "buying" });
  if (!claimed) return (await store.getGiftById(gift.id)) ?? gift;

  const tm = getTrueMarkets();
  const recipient = await recipientProfile(claimed);
  const { tmUserId } = await ensureTmUser(recipient);
  const asset = assetOf(claimed);

  // Wait until the transfer is spendable in the friend's wallet (True Markets can lag a moment).
  const neededCents = claimed.amount_cents + Math.ceil(claimed.amount_cents * 0.003);
  let availableCents = await usdcAvailableCents(tmUserId);
  for (let waited = 0; availableCents < neededCents && waited < BALANCE_WAIT_MS; waited += 2_000) {
    await sleep(2_000);
    availableCents = await usdcAvailableCents(tmUserId);
  }

  for (let attempt = 1; attempt <= 3; attempt++) {
    // Buy the gift amount, or less if less arrived (leaving room for the ~0.2% swap fee), never more.
    const buyCents = Math.min(claimed.amount_cents, Math.floor(availableCents / 1.003));
    if (buyCents < MIN_ORDER_CENTS) {
      log(claimed, "too little arrived to buy, keeping USDC", { availableCents });
      return complete(claimed, "buying", await usdcResult(claimed, "Not enough arrived to buy after network fees"));
    }
    try {
      const listing = await listingFor(asset);
      const created = await tm.placeOrder(tmUserId, {
        assetId: listing.id,
        side: "buy",
        qty: centsToDecimal(buyCents),
      });
      // Save the order id before signing, so a retry reads this order instead of buying again.
      await store.updateGift(claimed.id, { order_id: created.order_id });
      log(claimed, "order placed", { order: created.order_id, attempt });
      let order = await tm.signAndExecute(tmUserId, created);
      if (!FINAL_ORDER_STATUSES.includes(order.status)) {
        order = await tm.waitForOrder(tmUserId, order.order_id, { timeoutMs: ORDER_WAIT_MS });
      }
      return finishBuy({ ...claimed, order_id: created.order_id }, order);
    } catch (err) {
      if (err instanceof TrueMarketsError && err.isQuoteStale && attempt < 3) {
        log(claimed, "quote stale, placing again", { attempt });
        continue;
      }
      // No order made because the wallet looked short: usually the transfer not yet counted.
      // Nothing was created or signed, so waiting and placing again can't buy twice.
      if (err instanceof NoOrderCreatedError && /insufficient balance/i.test(buyFailureReason(err)) && attempt < 3) {
        log(claimed, "balance not ready, retrying", { attempt, availableCents });
        await sleep(3_000);
        availableCents = await usdcAvailableCents(tmUserId);
        continue;
      }
      // No order could be made (minimum, restriction, liquidity...): the friend keeps the USDC.
      const reason = buyFailureReason(err);
      log(claimed, "buy failed, keeping USDC", { reason, error: String(err), request_id: (err as TrueMarketsError).requestId });
      return complete(claimed, "buying", await usdcResult(claimed, reason));
    }
  }
  return claimed;
}

function buyFailureReason(err: unknown): string {
  if (err instanceof NoOrderCreatedError) return err.quote?.issues?.join("; ") || "no order could be created";
  if (err instanceof TrueMarketsError && err.isCountryRestricted) return "restricted";
  if (err instanceof Error) return err.message.slice(0, 200);
  return "unknown";
}

async function stepConfirmBuy(gift: Gift): Promise<Gift> {
  const store = getStore();
  if (!gift.order_id) {
    // Died between "buying" and placing the order. An order that was never signed can't execute,
    // so after a while it's safe to try the purchase again.
    if (Date.parse(gift.claim_started_at ?? "0") < Date.now() - ABANDONED_MS) {
      return (await store.casGift(gift.id, "buying", { claim_step: "transferred" })) ?? gift;
    }
    return gift;
  }
  const { tmUserId } = await ensureTmUser(await recipientProfile(gift));
  const order = await getTrueMarkets().getOrder(tmUserId, gift.order_id);
  if (order.status === "initialized" && Date.parse(gift.claim_started_at ?? "0") < Date.now() - ABANDONED_MS) {
    // Placed but never signed: it will never execute. Try again.
    return (await store.casGift(gift.id, "buying", { claim_step: "transferred", order_id: null })) ?? gift;
  }
  return finishBuy(gift, order);
}

async function finishBuy(gift: Gift, order: OrderDetail): Promise<Gift> {
  if (!FINAL_ORDER_STATUSES.includes(order.status)) return gift; // still settling: the poller comes back
  if (order.status !== "complete") {
    return complete(gift, "buying", await usdcResult(gift, order.failure_reason || `order ${order.status}`));
  }
  const asset = assetOf(gift);
  const qty = Number(order.executed_qty ?? 0);
  const vwap = Number(order.executed_vwap ?? 0);
  const value = qty > 0 && vwap > 0 ? Math.round(qty * vwap * 100) : gift.amount_cents;
  return complete(gift, "buying", {
    claim_type: "asset",
    order_tx: order.tx_hash ?? null,
    order_explorer_url: explorerLink(order.explorer_url, order.tx_hash, order.chain ?? asset.chain),
    executed_qty: order.executed_qty ?? null,
    executed_value_cents: value,
    fee: order.fee ?? null,
  });
}

/** The friend ends up with dollars: chosen, or because the purchase couldn't happen. */
/**
 * What actually arrived in the friend's wallet: the transfer's `received`, after True Markets'
 * network fee. Falls back to what was sent if the transfer can't be read.
 */
async function receivedCents(gift: Gift): Promise<number> {
  if (!gift.transfer_id) return gift.hold_cents;
  try {
    const transfer = await getTrueMarkets().getTransfer(await sourceWallet(gift), gift.transfer_id);
    return toCentsFloor(transfer.received ?? transfer.qty);
  } catch {
    return gift.hold_cents;
  }
}

/** The gift ends as dollars: record what the friend really received. */
async function usdcResult(gift: Gift, reason: string | null): Promise<GiftPatch> {
  return { claim_type: "usdc", executed_value_cents: await receivedCents(gift), fallback_reason: reason ?? gift.fallback_reason };
}

async function complete(gift: Gift, from: ClaimStep, patch: GiftPatch): Promise<Gift> {
  const store = getStore();
  const done = await store.casGift(gift.id, from, {
    ...patch,
    claim_step: "done",
    status: "completed",
    claimed_at: new Date().toISOString(),
  });
  log(gift, "completed", { claim_type: patch.claim_type });
  return done ?? (await store.getGiftById(gift.id)) ?? gift;
}
