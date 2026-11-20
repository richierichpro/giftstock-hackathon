/**
 * First trade: proves the True Markets credentials work, end to end, with real (tiny) money.
 *
 *   npm run first-trade
 *       Free checks only. Nothing moves. Creates the signer key if needed, mints a token, checks
 *       the country our requests come from, creates the demo sponsor wallet, prints its address,
 *       and prints free price previews at several small amounts.
 *
 *   npm run first-trade -- --trade [--asset AAPLC] [--amount 1] [--yes]
 *       Real money. Buys --amount USDC of --asset in the demo sponsor wallet, then sells it all back.
 *
 *   npm run first-trade -- --transfer-test [--yes]
 *       Real money. Sends 0.10 USDC to a second test wallet and back (the path gift claims use).
 *
 * The wallet used here is the demo sponsor wallet: leftover USDC later funds judge mode.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createInterface } from "node:readline/promises";

import { createLiveClient, NoOrderCreatedError, TrueMarketsError, type Asset } from "../lib/truemarkets";
import { generateSignerKey, type SignerKey } from "../lib/truemarkets-signing";

const SPONSOR_REF = "giftstock-demo-sponsor";
const TEST_RECIPIENT_REF = "giftstock-test-recipient";
const SCRIPT_MAX_USD = 5; // this script never spends more than this in one order
const PREVIEW_AMOUNTS = ["0.50", "1", "2"];
const PREVIEW_SYMBOLS = ["AAPLC", "CBBTC", "ETH", "SOL"];

/** The chain our USDC lives on. CoinDCX withdraws USDC on Base, so Base is the default. */
const FUNDING_CHAIN = (process.env.FUNDING_CHAIN || "base").trim().toLowerCase();
const FUNDING_FAMILY = FUNDING_CHAIN === "solana" ? "solana" : "evm";
const CHAIN_LABEL = FUNDING_CHAIN === "solana" ? "Solana" : FUNDING_CHAIN[0].toUpperCase() + FUNDING_CHAIN.slice(1);

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const option = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : fallback;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ok = (msg: string) => console.log(`\x1b[32m✓\x1b[0m ${msg}`);
const info = (msg: string) => console.log(`  ${msg}`);
const warn = (msg: string) => console.log(`\x1b[33m!\x1b[0m ${msg}`);
const heading = (msg: string) => console.log(`\n\x1b[1m${msg}\x1b[0m`);

// The client logs one JSON line per request (with request_id). Keep them, but dim them.
const rawInfo = console.info.bind(console);
console.info = (...m: unknown[]) => rawInfo("\x1b[2m" + m.join(" ") + "\x1b[0m");

function findAsset(assets: Asset[], symbol: string): Asset | undefined {
  const matches = assets.filter(
    (a) => a.symbol.toUpperCase() === symbol.toUpperCase() && a.venue === "defi" && a.status === "active",
  );
  // Prefer the listing on the chain our USDC is on: a single same-chain swap.
  return matches.find((a) => a.chain === FUNDING_CHAIN) ?? matches[0];
}

function ensureSignerKey(): void {
  const file = (process.env.TM_SIGNER_KEY_FILE ||= "secrets/signer-key.json");
  if (process.env.TM_SIGNER_KEY_B64) return;
  if (existsSync(file)) {
    const key = JSON.parse(readFileSync(file, "utf8")) as SignerKey;
    ok(`signer key   ${file}  (public ${key.signer_public_key.slice(0, 10)}…)`);
    return;
  }
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const key = generateSignerKey();
  writeFileSync(file, JSON.stringify(key, null, 2) + "\n", { mode: 0o600 });
  ok(`signer key   created ${file}  (public ${key.signer_public_key.slice(0, 10)}…)`);
  warn("BACK THIS FILE UP NOW (password manager). If it's lost, funds in every wallet it signs for are stuck.");
}

async function confirm(question: string): Promise<boolean> {
  if (flag("yes")) return true;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`\n${question} Type "yes" to continue: `);
  rl.close();
  return answer.trim().toLowerCase() === "yes";
}

function describeError(err: unknown): string {
  if (err instanceof TrueMarketsError) {
    return `${err.status} ${err.code ?? err.type ?? ""}: ${err.message} (request_id ${err.requestId})`;
  }
  if (err instanceof NoOrderCreatedError) return `no order created: ${err.issues.join("; ") || "no reason given"}`;
  return (err as Error).message;
}

async function main() {
  console.log("\nGiftStock first trade: LIVE True Markets (real money only with --trade / --transfer-test)\n");
  ensureSignerKey();
  const tm = createLiveClient();

  // 1. Token
  const orgId = await tm.organizationId();
  ok(`token        organization ${orgId}`);

  // 2. Where True Markets thinks our requests come from
  const availability = await tm.getAvailability();
  const stocksOk = availability.allowed_asset_classes.includes("stock");
  ok(`location     ${availability.country}  (stocks ${stocksOk ? "allowed" : "NOT allowed"})`);
  if (!stocksOk) warn("Tokenized stocks are blocked from this location. Crypto still works.");

  // 3. Catalog
  const assets = await tm.listAssets();
  const usdc = assets.find((a) => a.symbol === "USDC" && a.chain === FUNDING_CHAIN && a.venue === "defi");
  if (!usdc) throw new Error(`USDC on ${CHAIN_LABEL} is missing from the catalog.`);
  ok(`catalog      ${assets.length} assets  (USDC on ${CHAIN_LABEL} ${usdc.id.slice(0, 8)}…)`);

  // 4. Demo sponsor wallet
  const sponsor = await tm.createOrGetUser(SPONSOR_REF);
  const sponsorAddress = sponsor.wallets.find((w) => w.chain_family === FUNDING_FAMILY)!.address;
  ok(`wallet       ${SPONSOR_REF}  user ${sponsor.user_id}`);
  info(`Deposit address: send USDC here on the ${CHAIN_LABEL} network only: ${sponsorAddress}`);

  const usdcBalance = async () => {
    const balances = await tm.getBalances(sponsor.user_id);
    return Number(balances.find((b) => b.asset_id === usdc.id)?.available ?? 0);
  };
  const startUsdc = await usdcBalance();
  ok(`balance      ${startUsdc.toFixed(6)} USDC available`);

  // 5. Free price previews
  heading("Free price previews (nothing is bought)");
  console.log("  asset   amount   you'd get              fee        fee %    notes");
  for (const symbol of PREVIEW_SYMBOLS) {
    const asset = findAsset(assets, symbol);
    if (!asset) {
      info(`${symbol.padEnd(7)} not in the catalog`);
      continue;
    }
    for (const amount of PREVIEW_AMOUNTS) {
      let got = "";
      let fee = "";
      let note = "";
      try {
        const q = await tm.quote({ assetId: asset.id, side: "buy", qty: amount, onBehalfOf: sponsor.user_id });
        got = `${q.qty ?? "?"} ${asset.symbol}`;
        fee = q.fee ?? "";
        note = "quote";
      } catch (quoteErr) {
        // Fallback: create an order and never execute it. Its quote is free and nothing moves.
        try {
          const order = await tm.placeOrder(sponsor.user_id, { assetId: asset.id, side: "buy", qty: amount });
          got = `${order.quote?.qty_out ?? "?"} ${asset.symbol}`;
          fee = order.quote?.fee ?? "";
          note = `order quote (not executed)${order.quote?.issues?.length ? ": " + order.quote.issues.join("; ") : ""}`;
        } catch (orderErr) {
          if (orderErr instanceof NoOrderCreatedError) {
            got = `${orderErr.quote?.qty_out ?? "?"} ${asset.symbol}`;
            fee = orderErr.quote?.fee ?? "";
            note = `quote only: ${orderErr.issues.join("; ")}`;
          } else {
            note = `quote: ${describeError(quoteErr)} | order: ${describeError(orderErr)}`;
          }
        }
      }
      const pct = fee && Number(amount) > 0 ? ((Number(fee) / Number(amount)) * 100).toFixed(1) + "%" : "";
      console.log(
        `  ${asset.symbol.padEnd(7)} $${amount.padEnd(6)}  ${got.padEnd(22)} ${fee.padEnd(10)} ${pct.padEnd(8)} ${note}  [${asset.chain}]`,
      );
    }
  }

  if (!flag("trade") && !flag("transfer-test")) {
    heading("Done. No money moved.");
    info(`Next: send a few USDC on ${CHAIN_LABEL} to the address above, then run:`);
    info("  npm run first-trade -- --trade --asset AAPLC --amount 1   (Apple, same chain)");
    info("  npm run first-trade -- --trade --asset SOL --amount 1     (Solana, cross-chain)");
    info("  npm run first-trade -- --transfer-test");
    return;
  }

  // 6. Real trade: buy, then sell it back
  if (flag("trade")) {
    const symbol = option("asset", "AAPLC");
    const amount = option("amount", "1");
    const asset = findAsset(assets, symbol);
    if (!asset) throw new Error(`${symbol} isn't in the catalog.`);
    if (!(Number(amount) > 0) || Number(amount) > SCRIPT_MAX_USD) {
      throw new Error(`--amount must be between 0 and ${SCRIPT_MAX_USD}.`);
    }

    heading(`Real trade: buy $${amount} of ${asset.symbol} (${asset.chain}), then sell it back`);
    let have = await usdcBalance();
    if (have < Number(amount)) {
      warn(`Wallet has ${have} USDC. Send at least ${amount} USDC on ${CHAIN_LABEL} to ${sponsorAddress}`);
      info("Waiting for it to arrive (checks every 10s, up to 30 min, Ctrl+C to stop)…");
      const deadline = Date.now() + 30 * 60_000;
      while (have < Number(amount) && Date.now() < deadline) {
        await sleep(10_000);
        have = await usdcBalance();
      }
      if (have < Number(amount)) throw new Error("USDC didn't arrive in time.");
      ok(`funded       ${have} USDC`);
    }
    if (!(await confirm(`This spends real money: buy $${amount} of ${asset.symbol}, then sell it back.`))) {
      warn("Cancelled. Nothing moved.");
      return;
    }

    const buy = await tm.marketOrder(
      sponsor.user_id,
      { assetId: asset.id, side: "buy", qty: amount },
      { onRetry: () => info("Prices changed, trying again…") },
    );
    let bought = buy.order;
    if (bought.status === "pending") {
      info("Order pending (cross-chain). Waiting up to 5 min…");
      bought = await tm.waitForOrder(sponsor.user_id, bought.order_id, { timeoutMs: 5 * 60_000 });
    }
    ok(`buy          ${bought.status}  ${bought.executed_qty ?? "?"} ${asset.symbol}  fee ${bought.fee ?? "?"}  attempts ${buy.attempts}`);
    info(`order ${bought.order_id}`);
    info(`explorer ${bought.explorer_url ?? "(none yet)"}`);
    if (bought.status !== "complete") throw new Error(`Buy ended as ${bought.status}: ${bought.failure_reason ?? ""}`);

    const held = (await tm.getBalances(sponsor.user_id)).find((b) => b.asset_id === asset.id);
    if (!held || !(Number(held.available) > 0)) throw new Error(`No ${asset.symbol} balance to sell.`);
    const sell = await tm.marketOrder(
      sponsor.user_id,
      { assetId: asset.id, side: "sell", qty: held.available },
      { onRetry: () => info("Prices changed, trying again…") },
    );
    let sold = sell.order;
    if (sold.status === "pending") sold = await tm.waitForOrder(sponsor.user_id, sold.order_id, { timeoutMs: 5 * 60_000 });
    ok(`sell         ${sold.status}  ${held.available} ${asset.symbol}  fee ${sold.fee ?? "?"}`);
    info(`order ${sold.order_id}`);
    info(`explorer ${sold.explorer_url ?? "(none yet)"}`);

    // 7. Find both in the organization's transactions
    const feed = await tm.listOrgTransactions({ type: "order", userId: sponsor.user_id, limit: 20 });
    for (const id of [bought.order_id, sold.order_id]) {
      const row = feed.data.find((t) => t.id === id);
      if (row) ok(`org feed     ${id.slice(0, 8)}… ${row.status}`);
      else warn(`org feed     ${id.slice(0, 8)}… not listed yet`);
    }
  }

  // 8. Transfer test: the money path a gift claim uses
  if (flag("transfer-test")) {
    heading("Transfer test: 0.10 USDC to a second wallet and back");
    if (!(await confirm("This sends 0.10 USDC to a test wallet and back (real, on-chain)."))) {
      warn("Cancelled. Nothing moved.");
      return;
    }
    const recipient = await tm.createOrGetUser(TEST_RECIPIENT_REF);
    const recipientAddress = recipient.wallets.find((w) => w.chain_family === FUNDING_FAMILY)!.address;
    const out = await tm.sendFunds(sponsor.user_id, { assetId: usdc.id, qty: "0.10", to: recipientAddress });
    ok(`sent         ${out.status}  ${out.sent ?? out.qty} USDC → ${recipientAddress.slice(0, 6)}…`);
    info(`explorer ${out.explorer_url ?? "(none)"}`);
    const back = await tm.sendFunds(recipient.user_id, { assetId: usdc.id, qty: "0.10", to: sponsorAddress });
    ok(`returned     ${back.status}  ${back.sent ?? back.qty} USDC`);
    info(`explorer ${back.explorer_url ?? "(none)"}`);
  }

  const endUsdc = await usdcBalance();
  heading("Done");
  ok(`balance      ${endUsdc.toFixed(6)} USDC (started with ${startUsdc.toFixed(6)}, cost ${(startUsdc - endUsdc).toFixed(6)})`);
}

main().catch((err) => {
  console.error(`\n\x1b[31m✗\x1b[0m ${describeError(err)}`);
  process.exit(1);
});
