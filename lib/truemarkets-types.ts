/**
 * Types for the True Markets Gateway, Accounts and Auth APIs.
 * Field names follow the OpenAPI specs (Gateway v1.56.0). Only the fields GiftStock reads are typed;
 * the API returns more. Quantities and prices are decimal strings, so no precision is lost.
 */

export type Venue = "defi" | "cefi";
export type AssetClass = "crypto" | "stock";
export type OrderSide = "buy" | "sell";
export type QtyUnit = "base" | "quote";

export interface Asset {
  id: string;
  economic_asset_id?: string;
  symbol: string;
  name: string;
  chain?: string | null;
  address?: string | null;
  decimals?: number;
  venue: Venue;
  type: "spot" | "perp";
  asset_class: AssetClass;
  status: "active" | "preview" | "sell_only" | "transfer_only" | "disabled" | string;
  tradeable?: boolean;
  stable?: boolean;
  issuer?: string;
  icon?: string;
  order_types?: string[];
}

/** One rule: assets matching this one GET /assets filter can't be traded from these countries. */
export interface RestrictionRule {
  venue?: Venue;
  product_type?: string;
  asset_class?: AssetClass;
  countries: { code: string; name: string }[];
}

export interface AssetAvailability {
  /** ISO 3166-1 alpha-2 country the request resolved to, or "XX" when unknown. */
  country: string;
  allowed_product_types: string[];
  allowed_asset_classes: AssetClass[];
}

export interface OrganizationUser {
  user_id: string;
  external_ref_id: string;
  created_at: string;
  wallets: { address: string; chain_family: "solana" | "evm" }[];
}

export interface BalanceItem {
  asset_id: string;
  economic_asset_id?: string;
  venue: Venue;
  symbol: string;
  name?: string;
  chain?: string | null;
  address?: string | null;
  decimals?: number;
  total: string;
  available: string;
  held?: string;
  allocated?: string;
  stable?: boolean;
  tradeable?: boolean;
}

export interface PortfolioBalance {
  asset_id: string;
  symbol: string;
  name?: string;
  venue: Venue;
  chain?: string | null;
  icon?: string;
  status?: string;
  stable?: boolean;
  tradeable?: boolean;
  total: string;
  available: string;
  price: string | null;
  value: string | null;
  change_24h_pct: string | null;
}

export interface PortfolioResponse {
  total_usd: string | null;
  balances_usd: string | null;
  cash_usd: string | null;
  change_24h_usd: string | null;
  change_24h_pct: string | null;
  balances: PortfolioBalance[];
  incomplete?: Record<string, unknown> | null;
}

export interface UnsignedPayload {
  digest: string;
  payload: string;
}

/** Quote returned with a DeFi order: expected output and fees. */
export interface QuoteDetails {
  base_asset?: string;
  quote_asset?: string;
  qty?: string;
  qty_out?: string;
  fee?: string;
  fee_asset?: string;
  issues?: string[];
}

/** POST /quotes: a non-binding price preview. */
export interface QuoteResponse {
  qty?: string;
  price?: string;
  notional?: string;
  fee?: string;
  [key: string]: unknown;
}

export type OrderStatus =
  | "initialized"
  | "pending"
  | "cancel_pending"
  | "complete"
  | "canceled"
  | "active"
  | "failed";

export const FINAL_ORDER_STATUSES: readonly OrderStatus[] = ["complete", "canceled", "failed"];

export interface CreateOrderResponse {
  /** Empty when no order was created: read quote.issues. */
  order_id: string;
  status?: OrderStatus;
  venue?: Venue;
  route_reason?: string;
  payloads?: UnsignedPayload[];
  quote?: QuoteDetails;
}

export interface OrderDetail {
  order_id: string;
  asset_id?: string;
  asset_symbol?: string;
  quote_asset?: string;
  type?: string;
  side?: OrderSide;
  qty?: string;
  qty_unit?: QtyUnit;
  executed_qty?: string | null;
  executed_vwap?: string | null;
  fee?: string | null;
  tx_hash?: string | null;
  explorer_url?: string | null;
  failure_reason?: string | null;
  venue?: Venue;
  chain?: string | null;
  status: OrderStatus;
  created_at?: string;
}

export type TransferStatus = "awaiting_signature" | "pending" | "completed" | "failed";

export interface TransferDetail {
  id: string;
  status: TransferStatus;
  venue?: Venue;
  asset_id?: string;
  asset_symbol?: string;
  chain?: string | null;
  to: string;
  qty: string;
  sent?: string | null;
  fee?: string | null;
  received?: string | null;
  tx_hash?: string | null;
  explorer_url?: string | null;
  payloads?: UnsignedPayload[];
  created_at?: string;
  updated_at?: string;
}

export type TransactionType = "order" | "transfer" | "ramp" | "received_transfer";
export type TransactionStatus = "pending" | "active" | "completed" | "failed" | "canceled";

export interface TransactionDetail {
  id: string;
  /** Present on organization transactions. */
  user_id?: string;
  type: TransactionType;
  status: TransactionStatus;
  created_at?: string;
  completed_at?: string | null;
  qty?: string | null;
  asset_id?: string | null;
  asset_symbol?: string | null;
  tx_hash?: string | null;
  explorer_url?: string | null;
  failure_reason?: string | null;
  order?: OrderDetail | null;
  transfer?: TransferDetail | null;
}

export interface Page<T> {
  data: T[];
  pagination?: { next_cursor: string | null; limit: number };
}

/** An error the True Markets API returned, with the request_id to quote to support. */
export class TrueMarketsError extends Error {
  readonly status: number;
  readonly type?: string;
  readonly code?: string;
  readonly requestId?: string;
  readonly metadata?: Record<string, string>;
  readonly fieldViolations?: unknown;
  readonly path: string;

  constructor(init: {
    status: number;
    message: string;
    path: string;
    type?: string;
    code?: string;
    requestId?: string;
    metadata?: Record<string, string>;
    fieldViolations?: unknown;
  }) {
    super(init.message);
    this.name = "TrueMarketsError";
    this.status = init.status;
    this.type = init.type;
    this.code = init.code;
    this.requestId = init.requestId;
    this.metadata = init.metadata;
    this.fieldViolations = init.fieldViolations;
    this.path = init.path;
  }

  get isQuoteStale() {
    return this.status === 422 && this.code === "quote_stale";
  }
  get isCountryRestricted() {
    return this.status === 403 && this.code === "country_restricted";
  }
  get isAlreadySubmitted() {
    return this.status === 409 && this.code === "already_submitted";
  }
  get isInsufficientBalance() {
    return this.status === 422 && this.code === "insufficient_balance";
  }
}

/** POST /orders answered 201 with an empty order_id: no order exists, quote.issues says why. */
export class NoOrderCreatedError extends Error {
  readonly quote?: QuoteDetails;
  readonly issues: string[];

  constructor(quote?: QuoteDetails) {
    const issues = quote?.issues ?? [];
    super(`No order was created: ${issues.length ? issues.join("; ") : "no reason given"}`);
    this.name = "NoOrderCreatedError";
    this.quote = quote;
    this.issues = issues;
  }

  get isInsufficientBalance() {
    return this.issues.some((i) => /insufficient balance/i.test(i));
  }
}

/** Missing or invalid configuration (keys, mode). Never includes secret values. */
export class TrueMarketsConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TrueMarketsConfigError";
  }
}

export interface MarketOrderParams {
  assetId: string;
  side: OrderSide;
  /** Buy: USDC to spend (qty_unit "quote"). Sell: amount of the asset (qty_unit "base"). */
  qty: string;
}

export interface MarketOrderResult {
  order: OrderDetail;
  /** How many times the order was placed (more than 1 after quote_stale retries). */
  attempts: number;
  quote?: QuoteDetails;
}

/** POST /paper/deposits (UAT only): pretend funds added to a user's paper wallet. */
export interface PaperDepositResponse {
  asset_id: string;
  amount: string;
  wallet_balance: string;
}

/** Market Data API: GET /v1/defi/market/prices (latest OHLC over 30s, 1h, 4h, 24h). Public. */
export interface PriceSummary {
  asset_id: string;
  symbol: string;
  candles: { interval: string; openPrice: string; closePrice: string; highPrice: string; lowPrice: string }[];
}

/** Market Data API: GET /v1/defi/market/prices/history (one price per step, oldest first). Public. */
export interface PriceHistory {
  asset_id: string;
  symbol: string;
  window: string;
  resolution: string;
  points: { t: string; price: string }[];
}

/** Everything GiftStock calls on True Markets. */
export interface TrueMarketsClient {
  readonly mode: "live";
  /** "uat" = True Markets' test environment with pretend money; "production" = real money. */
  readonly environment: "production" | "uat";
  organizationId(): Promise<string>;
  listAssets(opts?: { assetClass?: string }): Promise<Asset[]>;
  getRestrictions(): Promise<RestrictionRule[]>;
  getAvailability(): Promise<AssetAvailability>;
  createOrGetUser(externalRefId: string): Promise<OrganizationUser>;
  getUser(userId: string): Promise<OrganizationUser>;
  getBalances(userId: string): Promise<BalanceItem[]>;
  getPortfolio(userId: string): Promise<PortfolioResponse>;
  quote(params: MarketOrderParams & { onBehalfOf?: string }): Promise<QuoteResponse>;
  sendFunds(
    userId: string,
    params: { assetId: string; qty: string; to: string },
  ): Promise<TransferDetail>;
  getTransfer(userId: string, transferId: string): Promise<TransferDetail>;
  /** Public market data, keyed by the catalog's economic_asset_id. Read-only, no token. */
  getPriceSummary(economicAssetId: string): Promise<PriceSummary>;
  getPriceHistory(economicAssetId: string, window: string, resolution: string): Promise<PriceHistory>;
  /** UAT only: add pretend USDC to a user's wallet. Refused (never sent) against production. */
  paperDeposit(userId: string, params: { assetId: string; amount: string }): Promise<PaperDepositResponse>;
  placeOrder(userId: string, params: MarketOrderParams): Promise<CreateOrderResponse>;
  signAndExecute(userId: string, order: CreateOrderResponse): Promise<OrderDetail>;
  marketOrder(
    userId: string,
    params: MarketOrderParams,
    opts?: { maxAttempts?: number; onRetry?: (attempt: number, reason: string) => void },
  ): Promise<MarketOrderResult>;
  getOrder(userId: string, orderId: string): Promise<OrderDetail>;
  waitForOrder(
    userId: string,
    orderId: string,
    opts?: { timeoutMs?: number; intervalMs?: number },
  ): Promise<OrderDetail>;
  listTransactions(
    userId: string,
    opts?: { type?: TransactionType; cursor?: string; limit?: number },
  ): Promise<Page<TransactionDetail>>;
  listOrgTransactions(opts?: {
    type?: TransactionType;
    status?: string;
    userId?: string;
    from?: string;
    to?: string;
    cursor?: string;
    limit?: number;
  }): Promise<Page<TransactionDetail>>;
}
