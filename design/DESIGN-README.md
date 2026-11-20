# GiftStock design reference

These files are the approved UI design for GiftStock. Rebuild the app's screens to match them as closely as possible: same colors, fonts, sizes, spacing, corner radius and wording.

## Screens (in flow order)

| # | File | Screen | Route in the real app |
|---|------|--------|------------------------|
| 1 | `Main.dc.html` | Home (sender) | `/` |
| 2 | `Compose.dc.html` | Create a gift | `/gift/new` |
| 3 | `Share.dc.html` | Share the gift link | `/gift/[id]/share` |
| 4 | `Claim.dc.html` | Friend opens the link (dark screen) | `/g/[code]` |
| 5 | `Unwrapped.dc.html` | Gift unwrapped + receipt | `/g/[code]/opened` |
| 6 | `Portfolio.dc.html` | Friend's portfolio | `/portfolio` |

The `<a href="X.dc.html">` links between files show how the screens connect.

## How to read these files

- Each file is one **390 × 844 px phone screen**, built with plain HTML and **inline styles**. Copy the exact values from those styles.
- **Ignore the design-tool wrapper parts:** `<x-dc>`, `<helmet>`, `support.js`, the `data-props` attribute, and the `class Component extends DCLogic` script at the bottom.
- `{{something}}` is a placeholder filled in by that small script. For example, in `Compose.dc.html` the amount chips ($1/$5/$10/$25) are selectable, and `{{amountBig}}` shows the chosen amount.
- `<sc-for>` is a loop and `<sc-if>` is a condition (used for the selected and unselected chip styles).
- Rebuild everything as React components with Tailwind (or CSS modules), not by copying these files directly.
- Icons are hand-drawn outline SVGs. In the app, use **lucide-react** equivalents (home, gift, line-chart, plus, arrow-left, x, copy, share, check, external-link, lock, chevron-right, arrow-up-right).

## Design tokens ("Ink & Marigold")

| Token | Value |
|---|---|
| Ink (text, primary buttons) | `#121212` |
| Marigold (accent, gift moments) | `#FFC53D` |
| Marigold dark (gift lid) | `#F2B020` |
| Marigold light (note bubble, activity icon) | `#FFE08A` |
| Page background | `#F4F4F1` |
| Card background | `#FFFFFF` |
| Card border | `#E6E5E0` |
| Input border | `#DAD9D3` |
| Row divider | `#EFEEEA` |
| Secondary text | `#55554F` |
| Muted text | `#64635E` |
| Success text / background | `#1E6B3E` / `#E2F2E8` |
| Pending dot | `#E0A100` |
| Text on marigold (secondary) | `#3B3108` |
| Dark screen background / text / secondary | `#121212` / `#F4F4F1` / `#A9A8A2` |
| Dark screen outline button border | `#3A3A37` |

**Fonts (Google Fonts):** `Bricolage Grotesque` 700 for headings and big money numbers; `Inter` 400/500/600 for everything else. Use `font-variant-numeric: tabular-nums` for money.

**Radius:** cards 18–20px, inputs 14px, primary buttons 16px, hero gift card 24px, chips and pills fully rounded.

**Sizes:** primary button 56px tall and full width (one per screen), every touch target at least 44px, page side padding 20px.

## Rules

- No gradients, glassmorphism, glows, emoji, or cards with colored left borders.
- Asset badges are text circles (AAPL, BTC): ink circle for stocks, marigold circle for crypto. No real company logos.
- The gift box lid on the Claim screen floats gently. Disable that with `prefers-reduced-motion`.
- **Sample data is NOT real.** The $12.40 balance, "Rahul claimed your gift", "Priya", "Rishitha", "$5 of Apple", "giftstock.app/g/x7k2" and "Dec 11" are examples. In the app, all of these come from the database and the True Markets API.
- On desktop, show the app in a centered column about 440px wide on the `#F4F4F1` background.
