/**
 * The GiftStock mark: a marigold gift tile with an ink ribbon cross and a bow (loops, folds,
 * notched tails, knot). Plain hex colors and SVG only, so the same drawing works in the app, in
 * next/og images (apple-icon, link previews) and, copied by hand, in app/icon.svg.
 */
export const LOGO_INK = "#121212";
export const LOGO_MARIGOLD = "#FFC53D";

export function LogoSvg({ size }: { size: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill={LOGO_MARIGOLD} />
      <rect x="28" width="8" height="64" fill={LOGO_INK} />
      <rect y="36" width="64" height="8" fill={LOGO_INK} />
      <path d="M30 42 L35 44 L26 59 L24 53 L18 56 Z" fill={LOGO_INK} />
      <path d="M34 42 L29 44 L38 59 L40 53 L46 56 Z" fill={LOGO_INK} />
      <path d="M32 40 C 26 23, 6 17, 8 30 C 9 40, 24 44, 32 40 Z" fill={LOGO_INK} />
      <path d="M32 40 C 38 23, 58 17, 56 30 C 55 40, 40 44, 32 40 Z" fill={LOGO_INK} />
      <path d="M28.5 37 C 24 27, 14 24, 14.5 30.5 C 15 36, 22.5 38.5, 28.5 37 Z" fill={LOGO_MARIGOLD} />
      <path d="M35.5 37 C 40 27, 50 24, 49.5 30.5 C 49 36, 41.5 38.5, 35.5 37 Z" fill={LOGO_MARIGOLD} />
      <rect x="27" y="35" width="10" height="10" rx="3" fill={LOGO_INK} stroke={LOGO_MARIGOLD} strokeWidth="2.5" />
    </svg>
  );
}
