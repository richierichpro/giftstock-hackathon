# GiftStock

Gift someone **$1 to $25 of a stock or crypto with a link**. They open it, sign in with Google, and
we create their own wallet and buy the asset for them on-chain. No app, no seed phrase.

Built for the True Markets "Call for Builders" hackathon on the
[True Markets Gateway API](https://docs.truemarkets.co/gateway).

- **Live app:** https://giftstock-hackathon.vercel.app
- **Demo mode (pretend money, no sign-in):** https://giftstock-hackathon.vercel.app/demo
- **Markets (live prices):** https://giftstock-hackathon.vercel.app/markets
- **Proof of real trades:** https://giftstock-hackathon.vercel.app/proof
- **Health check:** https://giftstock-hackathon.vercel.app/api/health

> **Demo mode vs the app.** `/demo` is a click-through of the whole journey that runs only in your
> browser: no sign-in, no database, no True Markets calls, and every screen is labelled "Demo". The
> app itself (everything after "Try now") has no fake mode: real balances, real on-chain trades.

> **Real money.** The live site trades with real USDC. Start with $1 to $2.

---

## How it works

```
Sender                                   Friend
------                                   ------
1. Signs in, gets a Gateway user + wallet
2. Adds USDC on Base ("Add money")
3. Picks one of 16 stocks and cryptos,
   $1 / $5 / $10 / $25, a name and a note
   -> gift link /g/<code>. Money is RESERVED,
      nothing moves yet.
                                         4. Opens the link, signs in
                                         5. "Open my gift":
                                            a. Gateway user + wallet created for them
                                            b. USDC transfer sender -> friend   (on-chain)
                                            c. market buy in the friend's wallet (on-chain)
                                         6. Receipt with a Basescan link, then portfolio
```

- **Prefer dollars?** The friend can take the gift as USDC instead (no purchase).
- **Restricted country?** Tokenized stocks are blocked in about 70 countries (US, UK...). We check the
  friend's country and fall back to USDC automatically.
- **Unclaimed after 21 days?** A daily cron expires the gift and the reservation ends. Nothing
  on-chain happens, because the money never left the sender's wallet.

## How to verify the Gateway integration

1. **Open `/proof`.** It lists every completed transfer and purchase our organization has made. The
   list comes live from `GET /v1/gateway/organizations/{org}/transactions?status=completed`, and
   every row links to the block explorer. No names or user ids are shown.
   Each opened gift also shows its own two links (the USDC transfer and the purchase) on the
   friend's receipt and on the sender's gift page.
2. **Open `/api/health`.** It shows `"mode": "live"` and what True Markets says our server's
   country may trade (`GET /v1/gateway/assets/availability`).
3. **Send one yourself** (about $2 of your own USDC on Base):
   - sign in, open **Add money**, send USDC on **Base** to the address shown;
   - create a $1 gift and open the link in a private window with a second Google account;
   - the receipt links to Basescan, and the trade appears on `/proof`.
4. **Read the code:**
   - [`lib/truemarkets.ts`](lib/truemarkets.ts): the only place that calls True Markets.
     Token minting, retries, request ids, a per-order safety cap.
   - [`lib/truemarkets-signing.ts`](lib/truemarkets-signing.ts): org-key challenge (ES256) and
     payload stamps (P-256, DER), with Node's built-in `crypto` only.
   - [`lib/claim.ts`](lib/claim.ts): the claim as a resumable step machine.
   - [`scripts/first-trade.ts`](scripts/first-trade.ts): a standalone buy-and-sell test.

### Gateway endpoints used

| What | Endpoint |
|---|---|
| Org token | `POST /v1/auth/api-key/token` |
| Create or reuse a user (wallets) | `POST /v1/account/organizations/{org}/users` |
| Catalog, restrictions, availability | `GET /v1/gateway/assets`, `/assets/restrictions`, `/assets/availability` |
| Balances and portfolio | `GET /v1/gateway/balances`, `/portfolio` (with `TM-On-Behalf-Of`) |
| Transfer USDC sender -> friend | `POST /v1/gateway/transfers`, `/transfers/{id}/execute`, `GET /transfers/{id}` |
| Market buy / sell | `POST /v1/gateway/orders`, `/orders/{id}/execute`, `GET /orders/{id}` |
| Proof page | `GET /v1/gateway/organizations/{org}/transactions` |
| Markets: price, 24h change, charts (public Market Data API) | `GET /v1/defi/market/prices`, `/v1/defi/market/prices/history` |
| Test money (UAT only) | `POST /v1/gateway/paper/deposits` |

Full notes, including what we found in live tests: [docs/integration-plan.md](docs/integration-plan.md).

## Safeguards and spending limits

- **Fixed amounts:** gifts are $1, $5, $10 or $25 (True Markets' smallest on-chain order is $1.00).
- **Hard cap:** `TM_MAX_ORDER_USD` (default $25) refuses any single buy or transfer above it, inside
  the API client itself.
- **Reserved money can't be spent twice.** Creating a gift reserves the amount plus a fee buffer
  (8 cents for True Markets' network fee on the transfer, plus 0.3% for the trading fee).
  A Postgres function checks `wallet USDC - existing reservations >= new gift` under a per-sender
  lock, so two gifts created at once can't use the same dollars. Buying from the portfolio can only
  use unreserved USDC.
- **A gift can only be claimed once.** `UPDATE gifts SET status = 'claiming' WHERE status = 'pending'`
  is the lock: if two people press "Open" together, exactly one wins.
- **No double payments on retries.** Each claim step (transfer, then buy) is claimed with a
  compare-and-set and its True Markets id is saved before the next step. A retry, a second tab or the
  status poller resumes the claim. If the outcome of a transfer is unknown, we stop and flag it
  instead of sending again.
- **Keys stay on the server.** True Markets calls happen only in server code (`import "server-only"`).
  The API key and signer key are read from environment variables, never sent to the browser and
  never committed. Supabase row-level security is on for every table; the browser can only read its
  own rows.
- **No fake mode in the app.** Every screen after sign-in shows real balances and every gift is a
  real on-chain trade. The separate `/demo` page is pretend, says so on every screen, and never
  shows made-up explorer links. True
  Markets' own test environment (UAT) can be used instead, and then every screen says "Test mode".
- **Gift links can't be guessed:** 10 random characters (about 8 x 10^14 options).
- **Server region:** functions run in Mumbai (`bom1`), because True Markets decides what may be traded
  from the server's IP. Stocks are allowed from India.

## Run it locally

It always talks to a real True Markets API and a real Supabase project (see Deploy for both).

**Test mode (no real money):** set `TM_API_BASE=https://api.uat.truemarkets.co` and use an
organization key from True Markets' UAT environment. UAT is True Markets' own sandbox with pretend
money; the app shows a "Test mode" strip on every screen, and Add money gets an "Add test money"
button (`POST /v1/gateway/paper/deposits`, which production doesn't serve, and which our client
refuses to call outside UAT). In UAT, orders settle at once with nothing to sign (transfers may too),
and the client handles that. The live demo runs on production.

```bash
npm install
cp .env.example .env.local   # fill in the True Markets key files and Supabase settings
npm run dev                  # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run build` | Checks and production build |
| `npm run first-trade` | Free live checks: token, wallet, prices (no money moves) |
| `npm run first-trade -- --trade --asset AAPLC --amount 1` | A real $1 buy and sell back |

## Deploy

1. **Supabase:** create a project, run [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)
   in the SQL editor, and turn on the Google provider (Authentication > Providers).
2. **Google Cloud:** create an OAuth web client. Redirect URI: `https://<project>.supabase.co/auth/v1/callback`.
3. **Vercel:** import the repo and set:

| Variable | Value |
|---|---|
| `TM_API_KEY_B64` | base64 of the organization API key file (Sensitive) |
| `TM_SIGNER_KEY_B64` | base64 of the signer key file (Sensitive) |
| `APP_URL` | `https://<your-app>.vercel.app` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | from Supabase > Project Settings > API |
| `SUPABASE_SECRET_KEY` | Supabase secret key (Sensitive) |
| `CRON_SECRET` | any long random string |
| `FUNDING_CHAIN`, `EXPIRY_DAYS`, `TM_MAX_ORDER_USD` | optional: `base`, `21`, `25` |

In Supabase > Authentication > URL Configuration, add `https://<your-app>.vercel.app/auth/callback` to
the redirect URLs.

## Known limitations

- **One signer key for all wallets** ("your servers sign"). Our server can move every user's funds,
  which is why amounts are small. If the key is lost, funds are stuck, so it's backed up offline.
- **Solana stock tokens** (AAPLX...) returned `503` in our tests, during and outside US market hours,
  so stocks use the Base listings (AAPLC).
- **Solana (SOL) gifts** are bought with USDC on Base, which is a cross-chain order. If one can't be
  filled, the friend keeps the USDC and the receipt says so.
- **Fees.** Moving USDC between wallets costs a True Markets network fee, taken out of the transfer
  ($0.036 on Base in our first live gift). The buy carries a ~0.2% trading fee. Both are covered by
  the buffer the sender sets aside; leftover cents stay with the friend as USDC.
- **The fix works:** a $1 Microsoft gift on 2026-11-29 reserved $1.09, sent it
  ([transfer](https://basescan.org/tx/0xe187c4c7e6aa6934e1789926818294a1dd28822d5a82036a171bc454b347ce59)),
  and bought 0.00201448 MSFTC worth $1.00 in the friend's wallet
  ([purchase](https://basescan.org/tx/0x73d071078befda0f775bde88aa21debef5cce644f4ff3a881b895aea3b698995)),
  about 4 seconds after the money arrived.
- **Our first live gift fell back to USDC.** It sent $1.01 and only $0.97 arrived after the network
  fee, below the $1.00 order minimum, so the friend got USDC instead of Tesla. Since then the fee is
  reserved, the full reserve is sent, and the buy waits for the money and sizes itself to what
  arrived.

## What was built when

Everything in this repository was written during the hackathon (November 2026). The only things
made beforehand are the screen designs in [`design/`](design/), exported from a design tool and
committed unchanged in their own commit. The build log is in [CHANGELOG.md](CHANGELOG.md).

Educational project, not financial advice.
