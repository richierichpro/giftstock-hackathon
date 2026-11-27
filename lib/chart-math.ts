/**
 * Pure helpers for drawing price charts (used on the server for sparklines and in the browser for
 * the interactive chart). No dependencies.
 */

export interface PricePoint {
  t: string;
  price: number;
}

export type Range = "1d" | "7d" | "1m";

/**
 * A smooth SVG path through the points that never overshoots them (monotone cubic interpolation,
 * Fritsch–Carlson), so a curve can't show a high or low that didn't happen.
 */
export function smoothPath(xy: readonly (readonly [number, number])[]): string {
  const n = xy.length;
  if (n === 0) return "";
  if (n === 1) return `M${xy[0][0]} ${xy[0][1]}`;
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = xy[i + 1][0] - xy[i][0] || 1e-6;
    slope[i] = (xy[i + 1][1] - xy[i][1]) / dx[i];
  }
  const tangent: number[] = new Array(n);
  tangent[0] = slope[0];
  tangent[n - 1] = slope[n - 2];
  for (let i = 1; i < n - 1; i++) {
    tangent[i] = slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2;
  }
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      tangent[i] = 0;
      tangent[i + 1] = 0;
      continue;
    }
    const a = tangent[i] / slope[i];
    const b = tangent[i + 1] / slope[i];
    const s = a * a + b * b;
    if (s > 9) {
      const k = 3 / Math.sqrt(s);
      tangent[i] = k * a * slope[i];
      tangent[i + 1] = k * b * slope[i];
    }
  }
  let d = `M${xy[0][0].toFixed(2)} ${xy[0][1].toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    const [x0, y0] = xy[i];
    const [x1, y1] = xy[i + 1];
    d += ` C${(x0 + h).toFixed(2)} ${(y0 + tangent[i] * h).toFixed(2)} ${(x1 - h).toFixed(2)} ${(y1 - tangent[i + 1] * h).toFixed(2)} ${x1.toFixed(2)} ${y1.toFixed(2)}`;
  }
  return d;
}

/** Maps prices to pixel coordinates inside a box, with vertical padding. */
export function project(points: readonly PricePoint[], width: number, height: number, padY: number) {
  const prices = points.map((p) => p.price);
  let min = Math.min(...prices);
  let max = Math.max(...prices);
  if (max - min < max * 0.002) {
    // Nearly flat: give it a little room so it draws as a calm line, not a zigzag.
    min -= max * 0.001;
    max += max * 0.001;
  }
  const step = points.length > 1 ? width / (points.length - 1) : 0;
  const y = (price: number) => padY + (1 - (price - min) / (max - min)) * (height - padY * 2);
  const xy = points.map((p, i) => [i * step, y(p.price)] as const);
  return { xy, min, max, y };
}

/** Round price levels between min and max (at least two), for gridlines and axis labels. */
export function niceTicks(min: number, max: number, count = 3): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
  const ticks: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) ticks.push(Number(v.toFixed(10)));
  // A narrow range can leave a single level; ask for finer steps so the axis has a scale.
  return ticks.length < 2 && count < 12 ? niceTicks(min, max, count * 2) : ticks;
}

/**
 * Fewer points for a small chart: the average of each slice, keeping the true first and last
 * price, so a 56-pixel sparkline shows the trend instead of every 15-minute wiggle.
 */
export function downsample(points: readonly PricePoint[], target: number): PricePoint[] {
  if (points.length <= target) return [...points];
  const out: PricePoint[] = [points[0]];
  const size = (points.length - 2) / (target - 2);
  for (let i = 0; i < target - 2; i++) {
    const from = 1 + Math.floor(i * size);
    const to = Math.max(from + 1, 1 + Math.floor((i + 1) * size));
    const slice = points.slice(from, to);
    out.push({ t: slice[Math.floor(slice.length / 2)].t, price: slice.reduce((s, p) => s + p.price, 0) / slice.length });
  }
  out.push(points[points.length - 1]);
  return out;
}

/** Axis label for a price level: no cents on big numbers ($61,000), cents on small ones ($3.50). */
export function axisPrice(v: number): string {
  if (v >= 1000) return `$${Math.round(v).toLocaleString("en-US")}`;
  if (v >= 1) return `$${v.toFixed(v >= 100 ? 0 : 2)}`;
  return `$${v.toPrecision(2)}`;
}

/** Bottom-axis label for a moment, by range: "3 PM", "Mon", "Nov 23". */
export function axisTime(t: string, range: Range): string {
  const d = new Date(t);
  if (range === "1d") return d.toLocaleTimeString("en-US", { hour: "numeric" });
  if (range === "7d") return d.toLocaleDateString("en-US", { weekday: "short" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Full label for a scrubbed moment: "3:30 PM", "Mon, Nov 23, 6 AM", "Nov 23". */
export function pointTime(t: string, range: Range): string {
  const d = new Date(t);
  if (range === "1d") return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (range === "7d") return d.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
