"use client";

import { useEffect, useRef, useState } from "react";

import { axisPrice, axisTime, niceTicks, pointTime, project, smoothPath, type PricePoint, type Range } from "@/lib/chart-math";
import { formatPrice } from "@/lib/money";

const RANGE_PHRASE: Record<Range, string> = { "1d": "Past day", "7d": "Past week", "1m": "Past month" };

const PLOT_HEIGHT = 210;
const AXIS_GUTTER = 58; // room for the price labels on the right
const PAD_Y = 14;

/**
 * The price chart on an asset page. Smooth line in the direction's color, a dotted line at the
 * range's starting price, price gridlines on the right and times along the bottom. Drag or hover
 * to scrub: a crosshair follows, and the big price above shows that moment's price and change.
 */
export function InteractiveChart({
  points,
  range,
  currentPrice,
  name,
}: {
  points: PricePoint[];
  range: Range;
  currentPrice: number | null;
  name: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(350);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(200, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const plotWidth = width - AXIS_GUTTER;
  const { xy, min, max, y } = project(points, plotWidth, PLOT_HEIGHT, PAD_Y);
  const first = points[0].price;
  const last = points[points.length - 1].price;
  const up = last >= first;
  const tone = up ? "text-success" : "text-down";
  const ticks = niceTicks(min, max, 3);

  const shownIndex = hover ?? points.length - 1;
  const shownPrice = hover === null ? (currentPrice ?? last) : points[hover].price;
  const change = shownPrice - first;
  const changePct = (change / first) * 100;
  const shownUp = change >= 0;

  const [hx, hy] = xy[shownIndex];
  const xLabels = [0, Math.floor((points.length - 1) / 2), points.length - 1];

  function indexAt(clientX: number, target: Element): number {
    const rect = target.getBoundingClientRect();
    const x = Math.min(Math.max(clientX - rect.left, 0), plotWidth);
    return Math.round((x / plotWidth) * (points.length - 1));
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <span className="font-display text-[44px] leading-none font-bold tracking-[-0.035em] tabular-nums">
          {formatPrice(shownPrice)}
        </span>
        <span className="flex flex-wrap items-baseline gap-x-2 text-[14px]">
          <span className={`font-semibold tabular-nums ${shownUp ? "text-success" : "text-down"}`}>
            {shownUp ? "+" : "−"}
            {formatPrice(Math.abs(change))} ({shownUp ? "+" : "−"}
            {Math.abs(changePct).toFixed(2)}%)
          </span>
          <span className="text-muted" suppressHydrationWarning>
            {hover === null ? RANGE_PHRASE[range] : pointTime(points[hover].t, range)}
          </span>
        </span>
      </div>

      <div ref={boxRef} className="relative w-full select-none">
        <svg
          width={width}
          height={PLOT_HEIGHT}
          viewBox={`0 0 ${width} ${PLOT_HEIGHT}`}
          role="img"
          aria-label={`${name} price, ${RANGE_PHRASE[range].toLowerCase()}: from ${formatPrice(first)} to ${formatPrice(last)}`}
          className="block touch-pan-y"
          onPointerMove={(e) => setHover(indexAt(e.clientX, e.currentTarget))}
          onPointerDown={(e) => setHover(indexAt(e.clientX, e.currentTarget))}
          onPointerLeave={() => setHover(null)}
          onPointerCancel={() => setHover(null)}
        >
          {/* Gridlines with price labels on the right */}
          {ticks.map((v) => (
            <g key={v}>
              <line x1={0} x2={plotWidth} y1={y(v)} y2={y(v)} stroke="var(--color-divider)" strokeWidth={1} />
              <text x={plotWidth + 8} y={y(v) + 4} fontSize={11} fill="var(--color-muted)" className="tabular-nums">
                {axisPrice(v)}
              </text>
            </g>
          ))}
          {/* Where the range started */}
          <line
            x1={0}
            x2={plotWidth}
            y1={y(first)}
            y2={y(first)}
            stroke="var(--color-muted)"
            strokeWidth={1}
            strokeDasharray="2 4"
            opacity={0.6}
          />
          {/* The price line, drawn in on load */}
          <path
            key={`${range}-${points.length}`}
            d={smoothPath(xy)}
            pathLength={1}
            fill="none"
            stroke="currentColor"
            strokeWidth={2.25}
            strokeLinejoin="round"
            strokeLinecap="round"
            className={`gs-draw-line ${tone}`}
          />
          {hover !== null ? (
            <line x1={hx} x2={hx} y1={0} y2={PLOT_HEIGHT} stroke="var(--color-ink)" strokeWidth={1} opacity={0.35} />
          ) : null}
          <circle cx={hx} cy={hy} r={9} fill="currentColor" opacity={0.15} className={`${tone} ${hover === null ? "gs-pulse" : ""}`} />
          <circle cx={hx} cy={hy} r={4.5} fill="currentColor" stroke="var(--color-card)" strokeWidth={2} className={tone} />
        </svg>

        <div className="relative mt-1.5 h-4 text-[11px] text-muted" style={{ width: plotWidth }} suppressHydrationWarning>
          {xLabels.map((i, k) => (
            <span
              key={k}
              className="absolute top-0 whitespace-nowrap"
              style={{
                left: `${(i / Math.max(1, points.length - 1)) * 100}%`,
                transform: k === 0 ? "none" : k === 2 ? "translateX(-100%)" : "translateX(-50%)",
              }}
              suppressHydrationWarning
            >
              {axisTime(points[i].t, range)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
