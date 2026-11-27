import type { ReactNode } from "react";

import { downsample, project, smoothPath, type PricePoint } from "@/lib/chart-math";

/**
 * Small 24-hour trend line for a Markets row: smooth, in the direction's color, next to the 24h
 * change pill so the two always tell the same story. A faint dotted line marks where the day began.
 */
export function Sparkline({ points: raw, width = 56, height = 28 }: { points: PricePoint[]; width?: number; height?: number }) {
  const points = downsample(raw, 24);
  const { xy, y } = project(points, width, height, 3);
  const up = points[points.length - 1].price >= points[0].price;
  const start = y(points[0].price);
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className={up ? "text-success" : "text-down"}>
      <line x1={0} x2={width} y1={start} y2={start} stroke="var(--color-muted)" strokeWidth={1} strokeDasharray="1.5 3" opacity={0.5} />
      <path d={smoothPath(xy)} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** A price change as a small colored pill: +0.77% in green, −1.20% in red. */
export function ChangePill({ pct, children }: { pct: number | null; children: ReactNode }) {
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
