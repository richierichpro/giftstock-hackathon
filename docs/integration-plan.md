# GiftStock: True Markets Gateway integration plan

Written in Phase 0, before any app code. Every endpoint, header and field below was checked against the
docs at https://docs.truemarkets.co and the OpenAPI specs (Gateway spec v1.56.0) on 2026-11-20.

## 1. Endpoints we will use

Base URL: `https://api.truemarkets.co`. Every call is made from our server, never from the browser.

| Purpose | Method and path | Auth |
|---|---|---|
| Mint organization token | `POST /v1/auth/api-key/token` | signed challenge |
| Create or get a user (idempotent on `external_ref_id`) | `POST /v1/account/organizations/{org_id}/users` | org token |
| Look a user up by our id | `GET /v1/account/organizations/{org_id}/users?external_ref_id=…` | org token |
| Asset catalog (crypto + stocks) | `GET /v1/gateway/assets?asset_class=crypto,stock` | none |
| Country restriction rules | `GET /v1/gateway/assets/restrictions` | none |
| What our server's country may trade | `GET /v1/gateway/assets/availability` | optional |
| A user's balances | `GET /v1/gateway/balances` | org token + `TM-On-Behalf-Of` |
| A user's valued portfolio (price, value, 24h change) | `GET /v1/gateway/portfolio` | org token + `TM-On-Behalf-Of` |
| Create a transfer (USDC sender → recipient) | `POST /v1/gateway/transfers` | org token + `TM-On-Behalf-Of` |
| Execute a transfer | `POST /v1/gateway/transfers/{id}/execute` | org token + `TM-On-Behalf-Of` |
| Read a transfer | `GET /v1/gateway/transfers/{id}` | org token + `TM-On-Behalf-Of` |
| Create an order (market buy / sell) | `POST /v1/gateway/orders` | org token + `TM-On-Behalf-Of` |
| Execute an order | `POST /v1/gateway/orders/{id}/execute` | org token + `TM-On-Behalf-Of` |
| Read an order | `GET /v1/gateway/orders/{id}` | org token + `TM-On-Behalf-Of` |
| A user's activity | `GET /v1/gateway/transactions` | org token + `TM-On-Behalf-Of` |
| Every order and transfer we made (Proof page) | `GET /v1/gateway/organizations/{org_id}/transactions` | org token, **no** header |

Optional extras: `POST /v1/gateway/quotes` with `asset_id` (price preview), and the Market Data API
(`GET /v1/defi/market/prices/candles`, no token) for a small price chart.

## 2. Signing: two keys, two jobs

**Organization API key** (JSON file from the dashboard: `key_id` + a P-256 private key in JWK form).
Signs the string `{key_id}.{timestamp}` with ES256. The signature is `r||s`, base64url, sent to
`POST /v1/auth/api-key/token`. The returned token lasts one hour, has no refresh token, and names our
`organization_id` inside the JWT (`claims.tm.organization_id`). We cache it in memory and mint a new one
about 5 minutes before `expires_in`. The timestamp must be within 30 seconds of True Markets' clock.

**Signer key** (P-256 key pair; we generate it). Its compressed public key (66 hex chars) is registered
on every user as `signer_public_key`. Every order or transfer returns unsigned `payloads`. For each one we:
sign the exact `payload` string (ECDSA P-256 + SHA-256, DER, hex), wrap it as
`{"publicKey": "<compressed hex>", "signature": "<der hex>", "scheme": "SIGNATURE_SCHEME_TK_API_P256"}`,
base64url-encode that JSON, and send all of them in order as `signatures[]` with `auth_type: "api_key"`.
This uses only Node's built-in `crypto`, no extra packages.

Setup choice: **"your servers sign, one key"**. Our server signs for every user, so a friend never needs
a wallet app. The trade-off: our server can move every user's funds. Both keys are needed to move
anything (the API key alone cannot sign; the signer key alone cannot execute). Amounts stay tiny and the
README says this plainly.

## 3. Money flow

1. **Sender funds their own wallet.** The Gateway user's Solana address is their deposit address
   ("Add money" shows it with a QR). They send USDC on Solana. We read it with `GET /balances`.
2. **Create gift = reserve, no transaction.** We check `available USDC − already reserved ≥ amount` and
   save a reservation in Postgres. Our server holds the only signer key, so nothing can spend reserved
   funds unless our code allows it. Every spend path (sell, future withdraw) checks reservations first.
3. **Claim** (server side, one gift at a time):
   1. Atomic lock: `UPDATE gifts SET status='claiming' WHERE id=$1 AND status='pending' RETURNING *`.
      Zero rows back means someone else is claiming: stop.
   2. Create or reuse the recipient's Gateway user (`external_ref_id` = Supabase user id; retry on 503).
   3. Transfer USDC from the sender's (or demo sponsor's) wallet to the recipient's Solana address:
      create → sign → execute. Execute returns `completed` with `tx_hash` and `explorer_url`.
   4. If `claim_type = 'asset'`: market buy from the **recipient's** wallet
      (`qty_unit: "quote"`, `side: "buy"`, `type: "market"`, `venue: "defi"`), sign, execute.
      If `claim_type = 'usdc'`: skip this step.
   5. Save `transfer_id`, `order_id`, `tx_hash`, `explorer_url`, status. Release the reservation.
4. **Expiry:** daily Vercel Cron marks unclaimed gifts past `expires_at` as `expired` and releases the
   reservation. Nothing on-chain, because the money never left the sender's wallet.

**Changes I recommend to the flow you proposed:**

- ~~Prefer Solana listings (AAPLX over AAPLC).~~ **Revised after live tests (section 7):** every
  Solana stock token (xStocks) answered `503` when we tested, while the Base (Coinbase) and Robinhood
  Chain stock tokens quoted normally. Stocks use AAPLC on Base, as in the design. Crypto on Solana
  (SOL) stays same-chain; Base assets need a cross-chain step from our Solana USDC.
- **Pin `venue: "defi"`.** The default `smart` routing can send AAPLC to the CeFi exchange, which keeps
  the asset off-chain (no explorer link) and has a 1.00 minimum.
- **Save each step before running the next** (`claiming → transferred → buying → completed/failed`) with
  the TM ids. If a request dies mid-claim, a retry resumes instead of paying twice. `409 already_submitted`
  on execute means "already landed": read the order, don't resend.
- I considered moving the USDC into an escrow wallet when a gift is created. I recommend against it:
  it costs an extra on-chain transfer plus a refund transfer, and the database reservation is already
  enforceable because only our server can sign.

## 4. Error handling in `lib/truemarkets.ts`

| Response | What the client does |
|---|---|
| `503` on create user | Same request again, backoff 2s, up to 5 tries |
| `500` / `503` elsewhere | Retry with backoff (only for calls that move no money, or before execute) |
| `429` | Wait `X-RateLimit-Reset` seconds, then retry |
| `401` | Mint a new token once, then retry once |
| `422 quote_stale` on execute | Place a new order and execute straight away (max 3 tries). UI: "Prices changed, trying again…" |
| `201` with empty `order_id` | No order created. Surface `quote.issues` |
| `403 country_restricted` | Offer the USDC (or unrestricted crypto) fallback |
| `409 already_submitted` | Read the order instead of executing again |

Every request sends our own `X-Request-Id` (True Markets echoes it as `request_id`), and we log it.
~~`TM_MODE=mock` returns canned data for UI work.~~ **Removed on 2026-11-26:** the app has no fake
mode. Every call goes to the real Gateway API.

## 5. Geographic restrictions (India)

- Live `GET /assets/restrictions` today: tokenized stocks are blocked from about 70 countries, including
  **US and GB**. **India (IN) and Singapore (SG) are not on the list.** On-chain spot crypto has no
  restrictions.
- True Markets decides by **where the request comes from**, which is our server, not the friend's phone.
  A location it can't determine counts as restricted. So the Vercel functions must run in `bom1`
  (Mumbai). From a machine in India, `GET /assets/availability` returned
  `{"country":"IN","allowed_asset_classes":["crypto","stock"]}`. The app will call it at startup and
  show the result on an internal health check.
- Because True Markets only sees our server, we check the **friend's** country ourselves: Vercel's
  `x-vercel-ip-country` header, matched against the restriction rules. If stocks are blocked there (or
  the country is unknown), the claim screen offers USDC or an unrestricted crypto instead.

## 6. Risks and open questions

1. **User limit per organization.** Every recipient and judge becomes a Gateway user; past the limit,
   create-user returns `422`. We need the number from True Markets (and maybe a raise) before judge mode.
2. **Smallest order.** No DeFi minimum is documented (CeFi is 1.00). **Resolved (section 7): the API
   enforces a $1.00 minimum on DeFi orders too**, so gifts start at $1.
3. **Cross-chain funding.** It's not fully clear whether Solana USDC can fund a Base buy (AAPLC, CBBTC,
   ETH) automatically. Phase 1 tests it.
4. **Fees.** ~~True Markets pays network (gas) fees, so "Network fees $0.00" is true.~~ **Wrong (2026-11-27, section 7):
   a USDC transfer between wallets carries a network fee taken from the amount.** Swaps can still
   carry a fee (`quote.fee`). The receipt shows real values (`executed_qty`, portfolio value), not the
   nominal gift amount, and adds a fee row when the fee isn't zero.
5. **Signer key loss = funds stuck forever.** A user keeps the signer key it was created with. Back it
   up outside the repo (password manager).
6. **No sandbox in practice.** The spec lists a UAT environment with paper trading, but it may need VPN
   or allowlist access. Worth asking the organizers, but the submission must use production.
7. **Serverless time limits.** Claim runs about three API calls plus on-chain confirmation. A `pending`
   cross-chain order is followed up by the client polling a status route, not by one long request.
8. **Proof page privacy.** It shows asset, amount, time and explorer link only, no user ids or names.

## 7. Findings from live tests (Phase 1, 2026-11-20, from India, no money moved)

Run with `npm run first-trade` (free mode) and order previews on an empty wallet.

| Finding | Evidence | What we do |
|---|---|---|
| Our requests resolve to **IN**, stocks allowed | `GET /assets/availability` → `country: "IN"`, `allowed_asset_classes: ["crypto","stock"]` | Run Vercel functions in `bom1` and check this on a health route |
| **$1.00 minimum on DeFi orders** | `quote.issues`: "Trade size below minimum of $1.00" for $0.10–$0.50 of SOL and CBBTC | Gift amounts start at $1 ($1 / $5 / $10 / $25) |
| Fee is about **0.2%** | `fee` 0.002 on a $1 buy, 0.004 on $2, for SOL, AAPLC and CBBTC | Show the real fee on the receipt; still need to see whether it's added on top of a buy |
| **Transfers carry a network fee** | First live gift (2026-11-27): `GET /transfers/{id}` → `sent` 1.01, `fee` 0.036241, `received` 0.973759 on Base. The $1.00 buy then failed with "Insufficient balance" and the gift fell back to USDC | Reserve 8¢ extra per gift, send the whole reserve, wait for the balance and buy at most what arrived; receipts no longer say "$0 network fees" |
| **Solana stock tokens unavailable** | AAPLX, TSLAX, NVDAX, SPYX, GLDX: `POST /orders` and `POST /quotes` → `503` at 09:30 UTC (US market closed). Rechecked at 14:40 UTC (09:40 New York, market open): AAPLX, TSLAX, NVDAX, SPYX still `503` (e.g. request_id `8cbe7f57-9327-4981-9760-be7bbc23e77a`), while AAPLC and NVDAC quoted. So it is not market hours | Use Base stocks (AAPLC etc.); asked True Markets whether xStocks are supported |
| Base and Robinhood Chain stocks quote normally | AAPLC, NVDAC (Base), AMD, AMZN (Robinhood Chain): quote returned, only "Insufficient balance" | These are the giftable stocks |
| `POST /quotes` needs `TM-On-Behalf-Of` | Without it: `401`. With it: qty, price, notional, fee | Pass the user id on quotes |
| `/quotes` doesn't report the $1 minimum | Only `POST /orders` lists it in `quote.issues` | Enforce $1 in our own code |
