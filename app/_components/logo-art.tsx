/**
 * The GiftStock mark: a marigold gift tile with its ink ribbon cross set off to one side (right and
 * up), like the gift cards. Plain hex colors and SVG only, so the same drawing works in the app, in
 * next/og images (apple-icon, link previews) and, copied by hand, in app/icon.svg.
 */
export const LOGO_INK = "#121212";
export const LOGO_MARIGOLD = "#FFC53D";

export function LogoSvg({ size }: { size: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill={LOGO_MARIGOLD} />
      <rect x="38" width="10" height="64" fill={LOGO_INK} />
      <rect y="16" width="64" height="10" fill={LOGO_INK} />
    </svg>
  );
}
