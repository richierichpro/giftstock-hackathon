import "server-only";

import { randomInt } from "node:crypto";

import { fundingChain, isTestMoney } from "@/lib/config";
import type { GiftAsset } from "@/lib/gift-assets";
import { toCentsFloor } from "@/lib/money";
import { getStore, type Profile } from "@/lib/store";
import { getTrueMarkets, type Asset, type BalanceItem, type OrganizationUser } from "@/lib/truemarkets";

/** The USDC listing that funds gifts (on Base by default). */
export async function fundingUsdc(): Promise<Asset> {
  const chain = fundingChain();
  const assets = await getTrueMarkets().listAssets({ assetClass: "crypto,stock" });
  const usdc = assets.find((a) => a.symbol === "USDC" && a.chain === chain && a.venue === "defi");
  if (!usdc) throw new Error(`USDC on ${chain} is not in the True Markets catalog.`);
  return usdc;
}

/** The True Markets listing behind a giftable asset. */
export async function listingFor(asset: GiftAsset): Promise<Asset> {
  const assets = await getTrueMarkets().listAssets({ assetClass: "crypto,stock" });
  const found = assets.find(
    (a) => a.symbol === asset.symbol && a.chain === asset.chain && a.venue === "defi" && a.status === "active",
  );
  if (!found) throw new Error(`${asset.name} (${asset.symbol} on ${asset.chain}) isn't available right now.`);
  return found;
}

function addressOn(user: OrganizationUser, chain: "base" | "solana"): string {
  const family = chain === "solana" ? "solana" : "evm";
  const wallet = user.wallets.find((w) => w.chain_family === family);
  if (!wallet) throw new Error(`True Markets returned no ${family} wallet for this user.`);
  return wallet.address;
}

export interface TmWallet {
  tmUserId: string;
  /** Deposit address on the funding chain. */
  address: string;
}

/**
 * The person's True Markets user and wallet, created on first use. The external ref is their
 * Supabase user id, so the same person always gets the same wallet.
 */
export async function ensureTmUser(profile: Profile): Promise<TmWallet> {
  if (profile.tm_user_id && profile.deposit_address) {
    return { tmUserId: profile.tm_user_id, address: profile.deposit_address };
  }
  const user = await getTrueMarkets().createOrGetUser(profile.id);
  const address = addressOn(user, fundingChain());
  await getStore().setTmUser(profile.id, user.user_id, address);
  return { tmUserId: user.user_id, address };
}

/** Circle's official USDC contracts. A balance row counts as USDC only if it is this exact token. */
const USDC_CONTRACT: Record<"base" | "solana", string> = {
  base: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
  solana: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
};

function isFundingUsdc(b: BalanceItem, chain: "base" | "solana"): boolean {
  if (b.venue !== "defi" || b.chain !== chain || !b.address) return false;
  // EVM addresses ignore case; Solana addresses don't.
  return chain === "base" ? b.address.toLowerCase() === USDC_CONTRACT.base : b.address === USDC_CONTRACT.solana;
}

/**
 * Spendable USDC in a True Markets wallet, in cents (rounded down). Balance rows carry the token's
 * contract address, so this needs no catalog download (2.9 MB) in the usual case.
 */
export async function usdcAvailableCents(tmUserId: string): Promise<number> {
  const chain = fundingChain();
  const balances = await getTrueMarkets().getBalances(tmUserId);
  const row = balances.find((b) => isFundingUsdc(b, chain));
  if (row) return toCentsFloor(row.available);
  // No USDC row with an address: if there's a USDC row at all, identify it via the catalog.
  if (!balances.some((b) => b.symbol === "USDC")) return 0;
  const usdc = await fundingUsdc();
  return toCentsFloor(balances.find((b) => b.asset_id === usdc.id)?.available);
}

export interface SenderBalance {
  /** USDC in the wallet. */
  walletCents: number;
  /** Set aside for gifts not yet claimed. */
  reservedCents: number;
  /** What new gifts can use. */
  spendableCents: number;
}

export async function senderBalance(profile: Profile): Promise<SenderBalance> {
  const { tmUserId } = await ensureTmUser(profile);
  const [walletCents, reservedCents] = await Promise.all([
    usdcAvailableCents(tmUserId),
    getStore().reservedCents(profile.id),
  ]);
  return { walletCents, reservedCents, spendableCents: Math.max(0, walletCents - reservedCents) };
}

/** A block explorer link: True Markets' own when it gives one, otherwise built from the hash. */
export function explorerLink(url: string | null | undefined, txHash: string | null | undefined, chain: string): string | null {
  if (url) return url;
  if (!txHash) return null;
  if (chain === "base") return `https://basescan.org/tx/${txHash}`;
  if (chain === "solana") return `https://solscan.io/tx/${txHash}`;
  return null;
}

const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** Gift link code: 10 characters from 31 (about 8 x 10^14 options), so links can't be guessed. */
export function newGiftCode(): string {
  let s = "";
  for (let i = 0; i < 10; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return s;
}

export function isGiftCode(code: string): boolean {
  return /^[a-z2-9]{10}$/.test(code);
}

/** How much pretend USDC one tap of "Add test money" adds (True Markets UAT only). */
export const TEST_MONEY_USD = 50;

/** UAT only: adds pretend USDC to this person's wallet. Never runs against real money. */
export async function addTestMoney(profile: Profile): Promise<void> {
  if (!isTestMoney()) throw new Error("Test money is only available in True Markets UAT.");
  const { tmUserId } = await ensureTmUser(profile);
  const usdc = await fundingUsdc();
  await getTrueMarkets().paperDeposit(tmUserId, { assetId: usdc.id, amount: String(TEST_MONEY_USD) });
}
