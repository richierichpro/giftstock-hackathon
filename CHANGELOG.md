# Build log

All work below was done during the True Markets "Call for Builders" hackathon, unless marked as pre-existing.

## Phase 9: first live gift, and the transfer fee (2026-11-29)

- **First real gift (2026-11-27):** $1 of Tesla. The USDC transfer went through on Base
  ([0xb9fa…253d](https://basescan.org/tx/0xb9fac3b32ac2eb2a220d541b9cfc8e9a388cf79752da22cee26dbabdcfec253d)),
  but True Markets took a $0.036 network fee from it, so $0.97 arrived, below the $1.00 order
  minimum. The buy was refused ("Insufficient balance") and the gift fell back to USDC as designed.
- **Fix:** each gift now reserves 8¢ for the network fee on top of the trading-fee buffer, the claim
  sends the whole reserve, the buy waits for the money to be spendable and buys at most what arrived
  (retrying if the balance lags), and a USDC result records what actually arrived.
- **Confirmed live (2026-11-29):** a $1 Microsoft gift reserved $1.09, transferred it
  ([0xe187…ce59](https://basescan.org/tx/0xe187c4c7e6aa6934e1789926818294a1dd28822d5a82036a171bc454b347ce59))
  and bought 0.00201448 MSFTC worth $1.00 in the friend's wallet
  ([0x73d0…8995](https://basescan.org/tx/0x73d071078befda0f775bde88aa21debef5cce644f4ff3a881b895aea3b698995)).
- **Honesty fix:** "Network fees $0.00" was wrong; the receipt, compose screen, demo and landing page
  now say fees are about 4¢ plus 0.2%, paid by the sender.
- Speed: sessions verified locally (getClaims), balances without the 2.9 MB catalog, Markets streams
  per row, price data in the shared cache.

## Phase 8: landing page, demo mode, markets, polish (2026-11-27)

- **16 giftable assets:** every tokenized stock True Markets lists on Base (each checked with a
  live quote), including the private-company tokens SpaceX and Anthropic, plus Bitcoin, Solana and
  Ethereum.
- **Markets tab** (`/markets`, public): live price, 24h change and a 7-day sparkline for each, and
  an asset page with a 1D/7D/1M chart and Gift / Buy buttons. Data from True Markets' public Market
  Data API, cached briefly; the history endpoint times out under many parallel calls, so we run at
  most three at a time.

- **Landing page** for signed-out visitors: hero with the live claim screen in a phone, how it
  works, measured facts ($1 minimum, 0.2% fee, $0 network fees) with a link to `/proof`, what the
  Gateway does under the hood, and "Try now" / "Try the demo".
- **Demo mode** (`/demo`): the whole journey with pretend money, in the browser only. No sign-in,
  no database, no True Markets calls; labelled "Demo" on every screen; on desktop, a side panel says
  what the real app does at each step and which endpoint it calls.
- Loading, error and not-found screens; a WhatsApp link preview card for gift links; a bow on the
  gift cards; the logo's ribbon moved to one side.
- Database permissions granted explicitly in the schema (Supabase's automatic grants can stay off).
- Repository moved to a new private repo under richierichpro; new commits are authored there.
  Earlier commits keep their original author.

## Phase 7: True Markets test environment (2026-11-27)

- **UAT support:** pointing `TM_API_BASE` at `api.uat.truemarkets.co` runs the whole app on True
  Markets' pretend money. Every screen shows a "Test mode" strip, `/proof` and `/api/health` say so,
  and Add money gets an "Add $50 of test USDC" button (`POST /paper/deposits`, `allocate: false`).
  The client refuses that call outside UAT without touching the network.
- **Transfers with nothing to sign:** the docs say UAT settles orders at create with no payloads;
  transfers may do the same, so the client now reads a payload-less transfer back instead of
  calling execute (orders already handled this).
- Checked live: a $1 paper deposit on UAT answered `200`; the gift assets (USDC, AAPLC, CBBTC, SOL,
  ETH) all exist in the UAT catalog. The UAT key from app.uat.truemarkets.co is a personal key; we
  didn't pursue a UAT organization key, so testing happens on production with $1 amounts.

## Phase 6: real money only, proof links, motion (2026-11-26)

- **Practice mode removed.** No fake True Markets client, in-memory store or practice accounts:
  every screen shows real balances and every gift is a real on-chain trade.
- **Per-gift proof:** the friend's receipt and the sender's gift page link to both transactions
  (the USDC transfer and the purchase) on the block explorer.
- **Motion:** screens slide in section by section, buttons press in, amounts count up. On the claim
  screen the gift box wiggles, and when "Open my gift" is pressed the lid flies off and the asset
  rises out. The receipt opens with confetti; the waiting screen shows live steps. All CSS, no new
  packages, and switched off when the phone asks for reduced motion.

## Phases 2 to 5: the app (2026-11-26)

- **Database and sign-in:** Supabase schema with row-level security
  ([supabase/migrations/0001_init.sql](supabase/migrations/0001_init.sql)), an atomic `create_gift`
  function (balance minus reservations, under a per-sender lock), reservations as a view over gifts.
  Google and email sign-in through Supabase. Locally, an in-memory store and two practice accounts.
- **Sender flow:** home (gift balance, add money with QR, asset picker, recent gifts), create gift,
  share screen (copy link, WhatsApp, preview, expiry), gift list with cancel.
- **Claim flow:** dark claim screen, claim lock, then a resumable step machine: USDC transfer
  sender to friend, then a market buy in the friend's wallet. USDC option, automatic USDC fallback
  for restricted countries or failed buys. Unwrapped receipt with explorer link.
- **Portfolio:** holdings and value from `/portfolio`, gift activity, buy more and sell.
- **Proof page, health check, daily expiry cron, PWA manifest and icons.** Functions pinned to
  Mumbai (`bom1`).
- **Judge mode dropped:** the organizers said judges test with their own funds, so the sponsored
  demo wallet and its limits were removed.
- Commit note: commit `7161e93` ("buy and sell from the portfolio, proof page...") only removed the
  default favicon; that work landed in the next commit, `7fc0018`, because of a staging mistake.
  History is left as is.

## Phase 1: project setup and True Markets client (2026-11-20, live trade pending)

- Next.js 16 + TypeScript + Tailwind, with the "Ink & Marigold" design tokens and fonts.
- `lib/truemarkets.ts`: typed server-only client (token caching, retries for 429/503, quote_stale re-place, request_id logging, per-order safety cap, mock mode refused in production).
- `lib/truemarkets-signing.ts`: org-key challenge signing and payload stamping with Node's crypto.
- `scripts/first-trade.ts`: free checks and price previews; `--trade` buys and sells back; `--transfer-test` moves 0.10 USDC between two wallets.
- Live findings (no money moved): $1.00 minimum on DeFi orders, about 0.2% fee, Solana stock tokens returned 503 while Base stock tokens quote normally (rechecked during US market hours: still 503). Details in [docs/integration-plan.md](docs/integration-plan.md#7-findings-from-live-tests-phase-1-2026-11-20-from-india-no-money-moved).

## Phase 0: research and plan (2026-11-20)

- Read the True Markets Gateway docs, the four OpenAPI specs, and the live asset catalog and country restrictions.
- Wrote the integration plan: [docs/integration-plan.md](docs/integration-plan.md).
- Added `.gitignore` as the first commit, blocking env files and key files.
- Added the approved UI designs in `design/` (exported from a design tool).
