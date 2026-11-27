import "server-only";

import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

import { tmEnvironment } from "./config";
import {
  createStamper,
  decodeJwtClaims,
  signApiKeyChallenge,
  type OrgApiKey,
  type SignerKey,
  type Stamper,
} from "./truemarkets-signing";
import {
  FINAL_ORDER_STATUSES,
  NoOrderCreatedError,
  TrueMarketsConfigError,
  TrueMarketsError,
  type Asset,
  type AssetAvailability,
  type BalanceItem,
  type CreateOrderResponse,
  type MarketOrderParams,
  type MarketOrderResult,
  type OrderDetail,
  type OrganizationUser,
  type Page,
  type PaperDepositResponse,
  type PriceHistory,
  type PriceSummary,
  type PortfolioResponse,
  type QuoteResponse,
  type RestrictionRule,
  type TransactionDetail,
  type TransferDetail,
  type TrueMarketsClient,
} from "./truemarkets-types";

export * from "./truemarkets-types";

/**
 * GiftStock's only door to True Markets. Server-side only: it holds the organization API key and the
 * signer key, so it must never be imported into a client component ("server-only" enforces that).
 *
 * Docs: https://docs.truemarkets.co/gateway.md
 */

// Kept on globalThis so the dev server's hot reloads don't throw away the cached org token.
const clientCache = globalThis as typeof globalThis & { __giftstockTm?: TrueMarketsClient };

/** The True Markets client. There is no fake mode: every call goes to the real Gateway API. */
export function getTrueMarkets(): TrueMarketsClient {
  clientCache.__giftstockTm ??= createLiveClient();
  return clientCache.__giftstockTm;
}

// ---------------------------------------------------------------------------------------------
// Configuration and secrets
// ---------------------------------------------------------------------------------------------

const DEFAULT_API_BASE = "https://api.truemarkets.co";

/** Hard cap on any single buy or stablecoin transfer, in USD. A safety net, not a product limit. */
function maxOrderUsd(): number {
  const raw = Number(process.env.TM_MAX_ORDER_USD ?? "25");
  return Number.isFinite(raw) && raw > 0 ? raw : 25;
}

/**
 * Reads a JSON secret from <NAME>_B64 (base64 of the file, for Vercel) or <NAME>_FILE (a path, for
 * local scripts). Error messages name the variables, never their values.
 */
function loadJsonSecret<T>(name: string, label: string): T {
  const b64 = process.env[`${name}_B64`]?.trim();
  const file = process.env[`${name}_FILE`]?.trim();
  try {
    if (b64) return JSON.parse(Buffer.from(b64, "base64").toString("utf8")) as T;
    if (file) return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch {
    throw new TrueMarketsConfigError(`${label} could not be read. Check ${name}_B64 or ${name}_FILE.`);
  }
  throw new TrueMarketsConfigError(
    `${label} is missing. Set ${name}_B64 (base64 of the JSON file) or ${name}_FILE (a path).`,
  );
}

function loadOrgApiKey(): OrgApiKey {
  const key = loadJsonSecret<OrgApiKey>("TM_API_KEY", "The True Markets organization API key");
  if (!key.key_id || !key.private_key) {
    throw new TrueMarketsConfigError("The organization API key file has no key_id or private_key.");
  }
  return key;
}

function loadSignerKey(): SignerKey {
  const key = loadJsonSecret<SignerKey>("TM_SIGNER_KEY", "The signer key");
  if (!key.signer_public_key || !key.signer_private_key) {
    throw new TrueMarketsConfigError(
      "The signer key file needs signer_public_key and signer_private_key (hex).",
    );
  }
  return key;
}

// ---------------------------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------------------------

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function backoffMs(attempt: number): number {
  return Math.min(8_000, 500 * 2 ** (attempt - 1)) + Math.floor(Math.random() * 250);
}

const DECIMAL = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;

function assertPositiveDecimal(value: string, what: string) {
  if (!DECIMAL.test(value) || Number(value) <= 0) {
    throw new Error(`${what} must be a positive decimal string, got "${value}".`);
  }
}

function log(entry: Record<string, unknown>) {
  console.info(`[truemarkets] ${JSON.stringify(entry)}`);
}

// ---------------------------------------------------------------------------------------------
// The live client
// ---------------------------------------------------------------------------------------------

interface OrgToken {
  accessToken: string;
  expiresAt: number;
  mintedAt: number;
  organizationId: string;
}

interface RequestOptions {
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  /** Send the organization token. */
  auth?: boolean;
  /** TM-On-Behalf-Of: the user this call acts for. */
  onBehalfOf?: string;
  /**
   * "safe": retry 500/503/network errors with backoff. Use only where a repeat can't move money
   * twice (reads, and creates that need a separate execute). Execute calls use "none".
   * 429 is always retried: the request was rejected before it ran.
   */
  retry?: "safe" | "none";
  /**
   * Public, read-only GETs only (market data): keep the answer in Next's shared data cache for
   * this many seconds, so every server instance (and every cold start) can reuse it. Such
   * requests carry no token and no random request id, because either would make each one unique.
   */
  revalidate?: number;
}

export function createLiveClient(): TrueMarketsClient {
  const apiBase = (process.env.TM_API_BASE?.trim() || DEFAULT_API_BASE).replace(/\/+$/, "");
  if (!apiBase.startsWith("https://")) {
    throw new TrueMarketsConfigError("TM_API_BASE must be an https URL.");
  }
  const environment = tmEnvironment();

  let apiKey: OrgApiKey | undefined;
  let signer: SignerKey | undefined;
  let stamper: Stamper | undefined;
  let token: OrgToken | undefined;
  let minting: Promise<OrgToken> | undefined;
  let assetCache: { at: number; key: string; assets: Asset[] } | undefined;

  const getApiKey = () => (apiKey ??= loadOrgApiKey());
  const getSigner = () => (signer ??= loadSignerKey());
  const getStamper = () => (stamper ??= createStamper(getSigner()));

  async function mintToken(): Promise<OrgToken> {
    const key = getApiKey();
    const timestamp = Math.floor(Date.now() / 1000);
    const minted = await request<{ access_token: string; expires_in?: string | number }>(
      "POST",
      "/v1/auth/api-key/token",
      {
        body: { key_id: key.key_id, timestamp, signature: signApiKeyChallenge(key, timestamp) },
        retry: "safe",
      },
    );

    const claims = decodeJwtClaims(minted.access_token);
    let expiresAt = NaN;
    if (typeof minted.expires_in === "string") expiresAt = Date.parse(minted.expires_in);
    else if (typeof minted.expires_in === "number") expiresAt = Date.now() + minted.expires_in * 1000;
    if (!Number.isFinite(expiresAt) && typeof claims.exp === "number") expiresAt = claims.exp * 1000;
    if (!Number.isFinite(expiresAt)) expiresAt = Date.now() + 55 * 60_000;

    const tmClaims = (claims.tm ?? {}) as { organization_id?: string };
    const organizationId = process.env.TM_ORGANIZATION_ID?.trim() || tmClaims.organization_id;
    if (!organizationId) {
      throw new TrueMarketsConfigError(
        "The organization token names no organization_id. Set TM_ORGANIZATION_ID.",
      );
    }
    log({ event: "token_minted", expires_at: new Date(expiresAt).toISOString() });
    return { accessToken: minted.access_token, expiresAt, mintedAt: Date.now(), organizationId };
  }

  /** Cached organization token. No refresh token exists, so we mint a new one 5 minutes early. */
  async function getToken(): Promise<OrgToken> {
    if (token && token.expiresAt - Date.now() > 5 * 60_000) return token;
    minting ??= mintToken()
      .then((t) => (token = t))
      .finally(() => (minting = undefined));
    return minting;
  }

  async function request<T>(method: "GET" | "POST", path: string, opts: RequestOptions = {}): Promise<T> {
    const url = new URL(apiBase + path);
    for (const [k, v] of Object.entries(opts.query ?? {})) {
      if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
    }
    const maxAttempts = 4;
    let reauthed = false;
    const cacheable = opts.revalidate !== undefined;
    if (cacheable && (method !== "GET" || opts.auth || opts.onBehalfOf || opts.body !== undefined)) {
      throw new Error("Only public, read-only GET requests may be cached.");
    }

    for (let attempt = 1; ; attempt++) {
      const requestId = randomUUID();
      const headers: Record<string, string> = { Accept: "application/json" };
      if (!cacheable) headers["X-Request-Id"] = requestId;
      if (opts.body !== undefined) headers["Content-Type"] = "application/json";
      if (opts.auth) headers.Authorization = `Bearer ${(await getToken()).accessToken}`;
      if (opts.onBehalfOf) headers["TM-On-Behalf-Of"] = opts.onBehalfOf;

      const started = Date.now();
      let res: Response;
      try {
        res = await fetch(url, {
          method,
          headers,
          body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
          signal: AbortSignal.timeout(45_000),
          ...(cacheable ? { next: { revalidate: opts.revalidate } } : { cache: "no-store" as const }),
        });
      } catch (err) {
        log({ method, path, status: "network_error", request_id: requestId, attempt, ms: Date.now() - started });
        if (opts.retry === "safe" && attempt < maxAttempts) {
          await sleep(backoffMs(attempt));
          continue;
        }
        throw new TrueMarketsError({
          status: 0,
          type: "network",
          message: `Could not reach True Markets: ${(err as Error).message}`,
          path,
          requestId,
        });
      }

      const text = await res.text();
      let json: Record<string, unknown> | undefined;
      try {
        json = text ? (JSON.parse(text) as Record<string, unknown>) : undefined;
      } catch {
        json = undefined;
      }
      const tmRequestId = (json?.request_id as string | undefined) ?? requestId;
      log({ method, path, status: res.status, request_id: tmRequestId, attempt, ms: Date.now() - started });

      if (res.ok) return (json ?? {}) as T;

      if (res.status === 429 && attempt < maxAttempts) {
        const resetSeconds = Number(res.headers.get("x-ratelimit-reset"));
        const waitMs = (Number.isFinite(resetSeconds) && resetSeconds > 0 ? Math.min(resetSeconds, 60) : 1) * 1000;
        await sleep(waitMs + Math.floor(Math.random() * 250));
        continue;
      }
      // A 401 with an older token may mean it expired early: mint once and retry. A 401 with a
      // fresh token is a real answer (e.g. a user route called without TM-On-Behalf-Of).
      if (res.status === 401 && opts.auth && !reauthed && token && Date.now() - token.mintedAt > 60_000) {
        reauthed = true;
        token = undefined;
        continue;
      }
      if ((res.status === 500 || res.status === 503) && opts.retry === "safe" && attempt < maxAttempts) {
        await sleep(backoffMs(attempt));
        continue;
      }

      throw new TrueMarketsError({
        status: res.status,
        type: json?.type as string | undefined,
        code: json?.code as string | undefined,
        message: (json?.message as string | undefined) ?? `True Markets answered ${res.status}`,
        path,
        requestId: tmRequestId,
        metadata: json?.metadata as Record<string, string> | undefined,
        fieldViolations: json?.field_violations,
      });
    }
  }

  async function listAssets(opts: { assetClass?: string } = {}): Promise<Asset[]> {
    const assetClass = opts.assetClass ?? "crypto,stock";
    if (assetCache && assetCache.key === assetClass && Date.now() - assetCache.at < 5 * 60_000) {
      return assetCache.assets;
    }
    const page = await request<Page<Asset>>("GET", "/v1/gateway/assets", {
      query: { asset_class: assetClass },
      retry: "safe",
    });
    assetCache = { at: Date.now(), key: assetClass, assets: page.data ?? [] };
    return assetCache.assets;
  }

  async function assertWithinCap(params: MarketOrderParams | { assetId: string; qty: string }, kind: string) {
    const cap = maxOrderUsd();
    if ("side" in params) {
      if (params.side === "buy" && Number(params.qty) > cap) {
        throw new Error(`${kind} of $${params.qty} is over the $${cap} safety cap (TM_MAX_ORDER_USD).`);
      }
      return;
    }
    const asset = (await listAssets()).find((a) => a.id === params.assetId);
    if (asset?.stable && Number(params.qty) > cap) {
      throw new Error(`${kind} of ${params.qty} ${asset.symbol} is over the $${cap} safety cap (TM_MAX_ORDER_USD).`);
    }
  }

  async function getUser(userId: string): Promise<OrganizationUser> {
    const { organizationId } = await getToken();
    return request<OrganizationUser>("GET", `/v1/account/organizations/${organizationId}/users/${userId}`, {
      auth: true,
      retry: "safe",
    });
  }

  async function getOrder(userId: string, orderId: string): Promise<OrderDetail> {
    return request<OrderDetail>("GET", `/v1/gateway/orders/${orderId}`, {
      auth: true,
      onBehalfOf: userId,
      retry: "safe",
    });
  }

  async function getTransfer(userId: string, transferId: string): Promise<TransferDetail> {
    return request<TransferDetail>("GET", `/v1/gateway/transfers/${transferId}`, {
      auth: true,
      onBehalfOf: userId,
      retry: "safe",
    });
  }

  async function placeOrder(userId: string, params: MarketOrderParams): Promise<CreateOrderResponse> {
    assertPositiveDecimal(params.qty, "qty");
    await assertWithinCap(params, "A buy");
    // Nothing moves until execute, so a create that failed in transit is safe to repeat.
    const order = await request<CreateOrderResponse>("POST", "/v1/gateway/orders", {
      auth: true,
      onBehalfOf: userId,
      retry: "safe",
      body: {
        asset_id: params.assetId,
        side: params.side,
        type: "market",
        qty: params.qty,
        // Buys are sized by USDC spent; DeFi sells must be sized in the asset itself.
        qty_unit: params.side === "buy" ? "quote" : "base",
        // On-chain only: the asset lands in the user's own wallet with an explorer link.
        venue: "defi",
      },
    });
    if (!order.order_id) throw new NoOrderCreatedError(order.quote);
    return order;
  }

  async function signAndExecute(userId: string, order: CreateOrderResponse): Promise<OrderDetail> {
    const payloads = order.payloads ?? [];
    if (payloads.length > 0) {
      const sign = getStamper();
      const signatures = payloads.map((p) => sign.stamp(p.payload));
      try {
        await request<{ status: string }>("POST", `/v1/gateway/orders/${order.order_id}/execute`, {
          auth: true,
          onBehalfOf: userId,
          retry: "none",
          body: { signatures, auth_type: "api_key" },
        });
      } catch (err) {
        // Already landed: read the order instead of executing again.
        if (!(err instanceof TrueMarketsError && err.isAlreadySubmitted)) throw err;
      }
    }
    // No payloads means the order was already submitted.
    return getOrder(userId, order.order_id);
  }

  async function waitForOrder(
    userId: string,
    orderId: string,
    opts: { timeoutMs?: number; intervalMs?: number } = {},
  ): Promise<OrderDetail> {
    const deadline = Date.now() + (opts.timeoutMs ?? 60_000);
    let order = await getOrder(userId, orderId);
    while (!FINAL_ORDER_STATUSES.includes(order.status) && Date.now() < deadline) {
      await sleep(opts.intervalMs ?? 2_000);
      order = await getOrder(userId, orderId);
    }
    return order;
  }

  const client: TrueMarketsClient = {
    mode: "live",
    environment,

    async organizationId() {
      return (await getToken()).organizationId;
    },

    listAssets,

    async getRestrictions(): Promise<RestrictionRule[]> {
      const page = await request<Page<RestrictionRule>>("GET", "/v1/gateway/assets/restrictions", {
        retry: "safe",
      });
      return page.data ?? [];
    },

    async getAvailability(): Promise<AssetAvailability> {
      return request<AssetAvailability>("GET", "/v1/gateway/assets/availability", {
        auth: true,
        retry: "safe",
      });
    },

    async createOrGetUser(externalRefId: string): Promise<OrganizationUser> {
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(externalRefId)) {
        throw new Error("external_ref_id must be 1-64 letters, digits, _ or -.");
      }
      const { organizationId } = await getToken();
      const body = { external_ref_id: externalRefId, signer_public_key: getSigner().signer_public_key };
      // Same external_ref_id returns the same user, so repeating is safe. A 503 (or a user with
      // no wallets yet) means the wallets aren't ready: the same request finishes them.
      for (let attempt = 1; ; attempt++) {
        try {
          const user = await request<OrganizationUser>(
            "POST",
            `/v1/account/organizations/${organizationId}/users`,
            { auth: true, body, retry: "none" },
          );
          if (user.wallets?.length) return user;
          if (attempt >= 6) throw new Error("The user was created but its wallets aren't ready yet.");
        } catch (err) {
          const retryable = err instanceof TrueMarketsError && (err.status === 503 || err.status === 0);
          if (!retryable || attempt >= 6) throw err;
        }
        await sleep(2_000);
      }
    },

    getUser,

    async getBalances(userId: string): Promise<BalanceItem[]> {
      const page = await request<Page<BalanceItem>>("GET", "/v1/gateway/balances", {
        auth: true,
        onBehalfOf: userId,
        retry: "safe",
      });
      return page.data ?? [];
    },

    async getPortfolio(userId: string): Promise<PortfolioResponse> {
      return request<PortfolioResponse>("GET", "/v1/gateway/portfolio", {
        auth: true,
        onBehalfOf: userId,
        retry: "safe",
      });
    },

    async quote(params): Promise<QuoteResponse> {
      assertPositiveDecimal(params.qty, "qty");
      return request<QuoteResponse>("POST", "/v1/gateway/quotes", {
        auth: true,
        onBehalfOf: params.onBehalfOf,
        retry: "safe",
        body: {
          asset_id: params.assetId,
          side: params.side,
          qty: params.qty,
          qty_unit: params.side === "buy" ? "quote" : "base",
        },
      });
    },

    async sendFunds(userId, params): Promise<TransferDetail> {
      assertPositiveDecimal(params.qty, "qty");
      if (!params.to.trim()) throw new Error("A transfer needs a destination address.");
      await assertWithinCap(params, "A transfer");

      // Create (nothing moves yet), sign each payload, execute.
      const created = await request<TransferDetail>("POST", "/v1/gateway/transfers", {
        auth: true,
        onBehalfOf: userId,
        retry: "safe",
        body: { asset_id: params.assetId, qty: params.qty, qty_unit: "base", to: params.to },
      });
      let transfer: TransferDetail;
      const payloads = created.payloads ?? [];
      if (payloads.length === 0 && created.status !== "awaiting_signature") {
        // Nothing to sign: already submitted (True Markets' test environment settles this way).
        transfer = await getTransfer(userId, created.id);
      } else {
        const sign = getStamper();
        const signatures = payloads.map((p) => sign.stamp(p.payload));
        try {
          transfer = await request<TransferDetail>("POST", `/v1/gateway/transfers/${created.id}/execute`, {
            auth: true,
            onBehalfOf: userId,
            retry: "none",
            body: { signatures, auth_type: "api_key" },
          });
        } catch (err) {
          // 409: this transfer was already executed. Read it rather than sending again.
          if (!(err instanceof TrueMarketsError && err.status === 409)) throw err;
          transfer = await getTransfer(userId, created.id);
        }
      }

      const deadline = Date.now() + 60_000;
      while (transfer.status === "pending" && Date.now() < deadline) {
        await sleep(2_000);
        transfer = await getTransfer(userId, created.id);
      }
      return transfer;
    },

    getTransfer,

    // Market data is public and read-only. No retries: a missing price or chart is better than a
    // page that waits.
    async getPriceSummary(economicAssetId): Promise<PriceSummary> {
      return request<PriceSummary>("GET", "/v1/defi/market/prices", {
        query: { asset_id: economicAssetId },
        retry: "none",
        revalidate: 60,
      });
    },

    async getPriceHistory(economicAssetId, window, resolution): Promise<PriceHistory> {
      return request<PriceHistory>("GET", "/v1/defi/market/prices/history", {
        query: { asset_id: economicAssetId, window, resolution },
        retry: "none",
        revalidate: 600,
      });
    },

    async paperDeposit(userId, params): Promise<PaperDepositResponse> {
      // Belt and braces: production answers 404 anyway, but we never even ask it.
      if (environment !== "uat") {
        throw new TrueMarketsConfigError("Test money exists only in True Markets UAT.");
      }
      assertPositiveDecimal(params.amount, "amount");
      return request<PaperDepositResponse>("POST", "/v1/gateway/paper/deposits", {
        auth: true,
        onBehalfOf: userId,
        retry: "none",
        // allocate: false keeps it in the on-chain (DeFi) wallet, where gifts are paid from.
        body: { asset_id: params.assetId, amount: params.amount, allocate: false },
      });
    },

    placeOrder,
    signAndExecute,

    async marketOrder(userId, params, opts = {}): Promise<MarketOrderResult> {
      const maxAttempts = opts.maxAttempts ?? 3;
      for (let attempt = 1; ; attempt++) {
        try {
          const created = await placeOrder(userId, params);
          let order = await signAndExecute(userId, created);
          if (!FINAL_ORDER_STATUSES.includes(order.status)) {
            order = await waitForOrder(userId, order.order_id);
          }
          return { order, attempts: attempt, quote: created.quote };
        } catch (err) {
          // The quote expired or the price moved before execute landed: place the order again.
          if (err instanceof TrueMarketsError && err.isQuoteStale && attempt < maxAttempts) {
            opts.onRetry?.(attempt, "quote_stale");
            continue;
          }
          throw err;
        }
      }
    },

    getOrder,
    waitForOrder,

    async listTransactions(userId, opts = {}) {
      return request<Page<TransactionDetail>>("GET", "/v1/gateway/transactions", {
        auth: true,
        onBehalfOf: userId,
        retry: "safe",
        query: { type: opts.type, cursor: opts.cursor, limit: opts.limit },
      });
    },

    async listOrgTransactions(opts = {}) {
      const { organizationId } = await getToken();
      // Organization-wide feed: it covers every user and rejects TM-On-Behalf-Of.
      return request<Page<TransactionDetail>>(
        "GET",
        `/v1/gateway/organizations/${organizationId}/transactions`,
        {
          auth: true,
          retry: "safe",
          query: {
            type: opts.type,
            status: opts.status,
            user_id: opts.userId,
            from: opts.from,
            to: opts.to,
            cursor: opts.cursor,
            limit: opts.limit,
          },
        },
      );
    },
  };

  return client;
}
