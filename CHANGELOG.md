# Build log

All work below was done during the True Markets "Call for Builders" hackathon, unless marked as pre-existing.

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
