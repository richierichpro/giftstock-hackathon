# Build log

All work below was done during the True Markets "Call for Builders" hackathon, unless marked as pre-existing.

## Phase 1: project setup and True Markets client (2026-11-20, in progress)

- Next.js 16 + TypeScript + Tailwind, with the "Ink & Marigold" design tokens and fonts.
- `lib/truemarkets.ts`: typed server-only client (token caching, retries for 429/503, quote_stale re-place, request_id logging, per-order safety cap, mock mode refused in production).
- `lib/truemarkets-signing.ts`: org-key challenge signing and payload stamping with Node's crypto.
- `scripts/first-trade.ts`: free checks and price previews; `--trade` buys and sells back; `--transfer-test` moves 0.10 USDC between two wallets.
- Live findings (no money moved): $1.00 minimum on DeFi orders, about 0.2% fee, Solana stock tokens returned 503 while Base stock tokens quote normally. Details in [docs/integration-plan.md](docs/integration-plan.md#7-findings-from-live-tests-phase-1-2026-11-20-from-india-no-money-moved).

## Phase 0: research and plan (2026-11-20)

- Read the True Markets Gateway docs, the four OpenAPI specs, and the live asset catalog and country restrictions.
- Wrote the integration plan: [docs/integration-plan.md](docs/integration-plan.md).
- Added `.gitignore` as the first commit, blocking env files and key files.
- Added the approved UI designs in `design/` (exported from a design tool).
