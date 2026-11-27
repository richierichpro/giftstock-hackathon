import type { PricePoint } from "@/lib/market";
import { formatPrice } from "@/lib/money";

/*
 * Price charts as plain SVG, drawn on the server. No chart library, no gradients: a line in the
 * direction's color, with a light solid fill under it on the big chart.
 */

function scale(points: PricePoint[], width: number, height: number, pad: number) {
  const prices = points.map((p) => p.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = max - min || max * 0.01 || 1;
  const step = points.length > 1 ? width / (points.length - 1) : 0;
  const xy = points.map((p, i) => [i * step, pad + (1 - (p.price - min) / span) * (height - pad * 2)] as const);
  return { xy, min, max };
}

function linePath(xy: readonly (readonly [number, number])[]): string {
  return xy.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
}

function isUp(points: PricePoint[]): boolean {
  return points[points.length - 1].price >= points[0].price;
}

/**
 * Small 7-day trend line for a list row. Neutral grey on purpose: the row's colored pill is the
 * 24h change, and a red 7-day line next to a green 24h pill would look like a contradiction.
 */
export function Sparkline({ points, width = 52, height = 24 }: { points: PricePoint[]; width?: number; height?: number }) {
  const { xy } = scale(points, width, height, 2);
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="text-muted">
      <path d={linePath(xy)} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** The big chart on an asset's page, with its high and low marked. */
export function PriceChart({ points, label }: { points: PricePoint[]; label: string }) {
  const width = 400;
  const height = 180;
  const { xy, min, max } = scale(points, width, height, 10);
  const up = isUp(points);
  const line = linePath(xy);
  const area = `${line} L${width} ${height} L0 ${height} Z`;
  return (
    <figure className="m-0 flex flex-col gap-1.5">
      <div className="flex justify-end text-[12px] text-muted tabular-nums">High {formatPrice(max)}</div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${label}: from ${formatPrice(points[0].price)} to ${formatPrice(points[points.length - 1].price)}`}
        className={`h-[180px] w-full overflow-visible ${up ? "text-success" : "text-down"}`}
      >
        <path d={area} fill="currentColor" opacity={0.08} />
        <path
          d={line}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="text-[12px] text-muted tabular-nums">Low {formatPrice(min)}</div>
    </figure>
  );
}

/** A price change as a small colored pill: +0.77% in green, −1.20% in red. */
export function ChangePill({ pct, children }: { pct: number | null; children: React.ReactNode }) {
  if (pct === null) return <span className="text-[13px] text-muted">—</span>;
  const up = pct >= 0;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums ${
        up ? "bg-success-bg text-success" : "bg-down-bg text-down"
      }`}
    >
      {children}
    </span>
  );
}
