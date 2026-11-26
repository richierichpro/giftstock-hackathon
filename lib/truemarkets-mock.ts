import "server-only";

import { createHash, randomUUID } from "node:crypto";

import {
  NoOrderCreatedError,
  type Asset,
  type BalanceItem,
  type OrderDetail,
  type OrganizationUser,
  type TransactionDetail,
  type TransferDetail,
  type TrueMarketsClient,
} from "./truemarkets-types";

/**
 * TM_MODE=mock: canned True Markets responses for building the UI without spending money.
 *
 * Everything here is visibly fake: ids start with "mock", addresses with "MOCK", and there are no
 * explorer links, so mock output can never be mistaken for a real trade. getTmMode() refuses to
 * run this in production, and the UI shows a MOCK badge while it's on.
 */

const MOCK_ASSETS: Asset[] = [
  { id: "mock-usdc-base", symbol: "USDC", name: "USD Coin", chain: "base", venue: "defi", type: "spot", asset_class: "crypto", status: "active", stable: true, tradeable: false, decimals: 6 },
  { id: "mock-usdc-solana", symbol: "USDC", name: "USD Coin", chain: "solana", venue: "defi", type: "spot", asset_class: "crypto", status: "active", stable: true, tradeable: false, decimals: 6 },
  { id: "mock-aaplx-solana", symbol: "AAPLX", name: "Apple", chain: "solana", venue: "defi", type: "spot", asset_class: "stock", status: "active", tradeable: true, decimals: 8 },
  { id: "mock-aaplc-base", symbol: "AAPLC", name: "Apple", chain: "base", venue: "defi", type: "spot", asset_class: "stock", status: "active", tradeable: true, decimals: 8, issuer: "coinbase" },
  { id: "mock-sol-solana", symbol: "SOL", name: "Solana", chain: "solana", venue: "defi", type: "spot", asset_class: "crypto", status: "active", tradeable: true, decimals: 9 },
  { id: "mock-cbbtc-base", symbol: "CBBTC", name: "Coinbase Wrapped Staked BTC", chain: "base", venue: "defi", type: "spot", asset_class: "crypto", status: "active", tradeable: true, decimals: 8 },
  { id: "mock-eth-base", symbol: "ETH", name: "Ethereum", chain: "base", venue: "defi", type: "spot", asset_class: "crypto", status: "active", tradeable: true, decimals: 18 },
];

/** Mock buys and sells settle in USDC on Base, like the real app's funding chain. */
const USDC = MOCK_ASSETS[0];

/** Fixed fake prices in USD. */
const MOCK_PRICES: Record<string, number> = {
  "mock-usdc-base": 1,
  "mock-usdc-solana": 1,
  "mock-aaplx-solana": 230,
  "mock-aaplc-base": 230,
  "mock-sol-solana": 150,
  "mock-cbbtc-base": 90000,
  "mock-eth-base": 3000,
};

function fakeAddress(seed: string, family: "solana" | "evm"): string {
  const hex = createHash("sha256").update(`${family}:${seed}`).digest("hex");
  return family === "evm" ? `0xMOCK${hex.slice(0, 36)}` : `MOCK${hex.slice(0, 40)}`;
}

export interface MockTrueMarketsClient extends TrueMarketsClient {
  /** Practice money: adds fake USDC (Base) to a mock user's wallet. Mock mode only. */
  mockDeposit(userId: string, usd: number): Promise<void>;
}

export function createMockClient(): MockTrueMarketsClient {
  const usersByRef = new Map<string, OrganizationUser>();
  const usersById = new Map<string, OrganizationUser>();
  /** userId -> assetId -> quantity */
  const holdings = new Map<string, Map<string, number>>();
  const orders = new Map<string, OrderDetail & { userId: string }>();
  const transfers = new Map<string, TransferDetail & { userId: string }>();
  const activity: (TransactionDetail & { user_id: string })[] = [];

  const asset = (id: string) => {
    const a = MOCK_ASSETS.find((x) => x.id === id);
    if (!a) throw new Error(`Mock: unknown asset ${id}`);
    return { ...a, mockPrice: MOCK_PRICES[id] ?? 1 };
  };
  const wallet = (userId: string) => {
    let w = holdings.get(userId);
    if (!w) {
      // Mock users start empty, like real ones. The sender adds practice money on "Add money".
      w = new Map();
      holdings.set(userId, w);
    }
    return w;
  };
  const add = (userId: string, assetId: string, qty: number) => {
    const w = wallet(userId);
    w.set(assetId, (w.get(assetId) ?? 0) + qty);
  };
  const userByAddress = (address: string) =>
    [...usersById.values()].find((u) => u.wallets.some((w) => w.address === address));

  const client: MockTrueMarketsClient = {
    mode: "mock",
    async mockDeposit(userId, usd) {
      if (!usersById.has(userId)) throw new Error(`Mock: unknown user ${userId}`);
      add(userId, USDC.id, usd);
    },
    async organizationId() {
      return "mock-organization";
    },
    async listAssets() {
      return MOCK_ASSETS;
    },
    async getRestrictions() {
      return [{ asset_class: "stock", countries: [{ code: "US", name: "United States" }, { code: "GB", name: "United Kingdom" }] }];
    },
    async getAvailability() {
      return { country: "IN", allowed_product_types: ["spot", "perp"], allowed_asset_classes: ["crypto", "stock"] };
    },
    async createOrGetUser(externalRefId) {
      const existing = usersByRef.get(externalRefId);
      if (existing) return existing;
      const user: OrganizationUser = {
        user_id: `mock-user-${randomUUID()}`,
        external_ref_id: externalRefId,
        created_at: new Date().toISOString(),
        wallets: [
          { address: fakeAddress(externalRefId, "solana"), chain_family: "solana" },
          { address: fakeAddress(externalRefId, "evm"), chain_family: "evm" },
        ],
      };
      usersByRef.set(externalRefId, user);
      usersById.set(user.user_id, user);
      return user;
    },
    async getUser(userId) {
      const user = usersById.get(userId);
      if (!user) throw new Error(`Mock: unknown user ${userId}`);
      return user;
    },
    async getBalances(userId) {
      return [...wallet(userId).entries()]
        .filter(([, qty]) => qty > 0)
        .map(([id, qty]): BalanceItem => {
          const a = asset(id);
          return { asset_id: a.id, symbol: a.symbol, name: a.name, chain: a.chain, venue: a.venue, stable: a.stable, total: qty.toFixed(6), available: qty.toFixed(6) };
        });
    },
    async getPortfolio(userId) {
      const balances = [...wallet(userId).entries()]
        .filter(([, qty]) => qty > 0)
        .map(([id, qty]) => {
          const a = asset(id);
          return { asset_id: a.id, symbol: a.symbol, name: a.name, chain: a.chain, venue: a.venue, stable: a.stable, total: String(qty), available: String(qty), price: String(a.mockPrice), value: (qty * a.mockPrice).toFixed(2), change_24h_pct: "0" };
        });
      const total = balances.reduce((s, b) => s + Number(b.value), 0);
      const cash = balances.filter((b) => b.stable).reduce((s, b) => s + Number(b.value), 0);
      return { total_usd: total.toFixed(2), balances_usd: total.toFixed(2), cash_usd: cash.toFixed(2), change_24h_usd: "0", change_24h_pct: "0", balances };
    },
    async quote(params) {
      const a = asset(params.assetId);
      const qty = Number(params.qty);
      return params.side === "buy"
        ? { qty: (qty / a.mockPrice).toFixed(8), price: String(a.mockPrice), notional: params.qty, fee: "0" }
        : { qty: params.qty, price: String(a.mockPrice), notional: (qty * a.mockPrice).toFixed(2), fee: "0" };
    },
    async sendFunds(userId, params) {
      const qty = Number(params.qty);
      const have = wallet(userId).get(params.assetId) ?? 0;
      if (have < qty) throw new Error("Mock: not enough balance for this transfer.");
      add(userId, params.assetId, -qty);
      const to = userByAddress(params.to);
      if (to) add(to.user_id, params.assetId, qty);
      const a = asset(params.assetId);
      const transfer = { userId, id: `mock-transfer-${randomUUID()}`, status: "completed" as const, asset_id: a.id, asset_symbol: a.symbol, chain: a.chain, to: params.to, qty: params.qty, sent: params.qty, received: params.qty, fee: "0", tx_hash: `mock-tx-${randomUUID()}`, explorer_url: null, created_at: new Date().toISOString() };
      transfers.set(transfer.id, transfer);
      activity.unshift({ id: transfer.id, user_id: userId, type: "transfer", status: "completed", created_at: transfer.created_at, completed_at: transfer.created_at, qty: params.qty, asset_id: a.id, asset_symbol: a.symbol, tx_hash: transfer.tx_hash, explorer_url: null, transfer });
      return transfer;
    },
    async getTransfer(userId, transferId) {
      const t = transfers.get(transferId);
      if (!t || t.userId !== userId) throw new Error(`Mock: unknown transfer ${transferId}`);
      return t;
    },
    async placeOrder(userId, params) {
      const a = asset(params.assetId);
      const qty = Number(params.qty);
      const spendId = params.side === "buy" ? USDC.id : a.id;
      const have = wallet(userId).get(spendId) ?? 0;
      const quote = { base_asset: a.symbol, quote_asset: "USDC", qty: params.qty, qty_out: params.side === "buy" ? (qty / a.mockPrice).toFixed(8) : (qty * a.mockPrice).toFixed(6), fee: "0", fee_asset: "USDC", issues: [] as string[] };
      if (have < qty) throw new NoOrderCreatedError({ ...quote, issues: ["Insufficient balance"] });
      const order = { userId, order_id: `mock-order-${randomUUID()}`, asset_id: a.id, asset_symbol: a.symbol, quote_asset: "USDC", type: "market", side: params.side, qty: params.qty, qty_unit: params.side === "buy" ? ("quote" as const) : ("base" as const), venue: "defi" as const, chain: a.chain, status: "initialized" as const, created_at: new Date().toISOString() };
      orders.set(order.order_id, order);
      return { order_id: order.order_id, status: "initialized", venue: "defi", payloads: [{ digest: "mock", payload: "mock" }], quote };
    },
    async signAndExecute(userId, created) {
      const order = orders.get(created.order_id);
      if (!order || order.userId !== userId) throw new Error(`Mock: unknown order ${created.order_id}`);
      if (order.status !== "initialized") return order;
      const a = asset(order.asset_id!);
      const qty = Number(order.qty);
      const out = order.side === "buy" ? qty / a.mockPrice : qty * a.mockPrice;
      if (order.side === "buy") {
        add(userId, USDC.id, -qty);
        add(userId, a.id, out);
      } else {
        add(userId, a.id, -qty);
        add(userId, USDC.id, out);
      }
      Object.assign(order, { status: "complete", executed_qty: order.side === "buy" ? out.toFixed(8) : order.qty, executed_vwap: String(a.mockPrice), fee: "0", tx_hash: `mock-tx-${randomUUID()}`, explorer_url: null });
      activity.unshift({ id: order.order_id, user_id: userId, type: "order", status: "completed", created_at: order.created_at, completed_at: new Date().toISOString(), qty: order.executed_qty, asset_id: a.id, asset_symbol: a.symbol, tx_hash: order.tx_hash, explorer_url: null, order });
      return order;
    },
    async marketOrder(userId, params) {
      const created = await client.placeOrder(userId, params);
      const order = await client.signAndExecute(userId, created);
      return { order, attempts: 1, quote: created.quote };
    },
    async getOrder(userId, orderId) {
      const o = orders.get(orderId);
      if (!o || o.userId !== userId) throw new Error(`Mock: unknown order ${orderId}`);
      return o;
    },
    async waitForOrder(userId, orderId) {
      return client.getOrder(userId, orderId);
    },
    async listTransactions(userId, opts = {}) {
      const rows = activity.filter((t) => t.user_id === userId && (!opts.type || t.type === opts.type));
      return { data: rows.slice(0, opts.limit ?? 50).map((t) => ({ ...t, user_id: undefined })), pagination: { next_cursor: null, limit: opts.limit ?? 50 } };
    },
    async listOrgTransactions(opts = {}) {
      const rows = activity.filter((t) => (!opts.type || t.type === opts.type) && (!opts.status || opts.status.split(",").includes(t.status)));
      return { data: rows.slice(0, opts.limit ?? 50), pagination: { next_cursor: null, limit: opts.limit ?? 50 } };
    },
  };
  return client;
}
