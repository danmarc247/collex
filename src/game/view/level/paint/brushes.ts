/**
 * Paint brushes: how thrown paint lands on a 2D canvas.
 *
 * A splat is a cluster of overlapping soft ellipses stretched along the throw direction, a
 * tapering smear when it streaks, satellite drips flung further out and a spray of speckles.
 * Everything is seeded from the event, so the same fight paints the same floor.
 * Coordinates are canvas pixels; `ppm` converts metres to pixels.
 */
import { seedOf, type ViewRng, viewRng } from '../rng';
import { PAINT } from '../tuning';

export interface SplatShape {
  x: number;
  z: number;
  radius: number;
  angle: number;
  streak: number;
  kill?: true;
}

const STAMP_SIZE = 64;
const MAX_STAMP_CACHE = 96;
/** Quantized pigment tint buckets for kill splats so BrushStamps stays cache-hot after 3 kills. */
export const KILL_TINT_BUCKETS = [0.94, 1.0, 1.06] as const;

/** Pre-baked soft radial brush stamps keyed by 24-bit RGB hex (10–20x faster than per-blob radial gradients). */
export interface BrushStamps {
  get(hex: number): HTMLCanvasElement | null;
  dispose(): void;
}

function bakeStamp(hex: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = STAMP_SIZE;
  c.height = STAMP_SIZE;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g || typeof g.createRadialGradient !== 'function') return null;
  const half = STAMP_SIZE * 0.5;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, cssColor(hex, 1));
  grad.addColorStop(0.62, cssColor(hex, 0.92));
  grad.addColorStop(1, cssColor(hex, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, STAMP_SIZE, STAMP_SIZE);
  return c;
}

/** Pre-bakes soft radial stamps for every palette color plus kill tint variants so first kills never trigger lazy canvas baking or Skia GPU readbacks. */
export function createBrushStamps(palette: readonly number[] = PAINT.colors): BrushStamps {
  const cache = new Map<number, HTMLCanvasElement>();
  let supported = typeof document !== 'undefined';
  const prebake = (hex: number): void => {
    if (!supported || cache.has(hex)) return;
    const stamp = bakeStamp(hex);
    if (!stamp) {
      supported = false;
      return;
    }
    cache.set(hex, stamp);
  };
  for (let i = 1; i < palette.length && supported; i++) {
    const hex = palette[i];
    if (hex === undefined) continue;
    prebake(hex);
    for (const scale of KILL_TINT_BUCKETS) prebake(tint(hex, scale));
    prebake(tint(hex, 0.5));
  }
  return {
    get(hex: number): HTMLCanvasElement | null {
      if (!supported) return null;
      const existing = cache.get(hex);
      if (existing) return existing;
      if (cache.size >= MAX_STAMP_CACHE) {
        const firstKey = cache.keys().next().value;
        if (firstKey !== undefined) {
          const old = cache.get(firstKey);
          if (old) {
            old.width = 1;
            old.height = 1;
          }
          cache.delete(firstKey);
        }
      }
      const created = bakeStamp(hex);
      if (!created) {
        supported = false;
        return null;
      }
      cache.set(hex, created);
      return created;
    },
    dispose(): void {
      for (const c of cache.values()) {
        c.width = 1;
        c.height = 1;
      }
      cache.clear();
    },
  };
}

function cssColor(hex: number, alpha: number): string {
  return `rgba(${(hex >> 16) & 255},${(hex >> 8) & 255},${hex & 255},${alpha.toFixed(3)})`;
}

/** Soft-edged ellipse with a mostly solid core. Uses pre-baked stamp when provided. */
function blob(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  angle: number,
  hex: number,
  alpha: number,
  stamps?: BrushStamps,
): void {
  const stamp = stamps?.get(hex);
  if (stamp) {
    g.save();
    g.translate(cx, cy);
    if (angle !== 0) g.rotate(angle);
    g.globalAlpha = alpha;
    g.drawImage(stamp, -rx, -ry, rx * 2, ry * 2);
    g.restore();
    return;
  }
  g.save();
  g.translate(cx, cy);
  g.rotate(angle);
  g.scale(1, ry / Math.max(rx, 0.001));
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  grad.addColorStop(0, cssColor(hex, alpha));
  grad.addColorStop(0.62, cssColor(hex, alpha * 0.92));
  grad.addColorStop(1, cssColor(hex, 0));
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, rx, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Tapered smear from (x0,y0) along `angle` for `len` pixels, `w` pixels wide at the start. */
function smear(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  angle: number,
  len: number,
  w: number,
  hex: number,
  alpha: number,
  rng: ViewRng,
  stamps?: BrushStamps,
): void {
  const steps = Math.max(4, Math.ceil(len / Math.max(w * 0.35, 1)));
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const wobble = (rng() - 0.5) * w * 0.35;
    const px = x0 + c * len * t - s * wobble;
    const py = y0 + s * len * t + c * wobble;
    const r = w * (1 - t * 0.85) * (0.8 + rng() * 0.4);
    blob(g, px, py, r * 1.4, r, angle, hex, alpha * (1 - t * 0.5), stamps);
  }
}

function tint(hex: number, scale: number) {
  const channel = (shift: number) => Math.min(255, Math.round(((hex >> shift) & 255) * scale));
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

// Local +x follows the blow. Shorter hairs end before the tip.
function bristles(g: CanvasRenderingContext2D, len: number, width: number, hex: number, rng: ViewRng) {
  const count = 5 + Math.floor(rng() * 4);
  g.lineWidth = 1;
  g.strokeStyle = cssColor(tint(hex, 0.55), 0.4);
  for (let i = 0; i < count; i++) {
    const y = width * ((i + rng()) / count - 0.5);
    const fraction = 0.6 + rng() * 0.4;
    g.beginPath();
    g.moveTo(0, y);
    const reach = (len * fraction) / Math.hypot(len, y * 0.85);
    g.lineTo(len * reach, y * (1 - 0.85 * reach));
    g.stroke();
  }
}

function killBrush(
  g: CanvasRenderingContext2D,
  r: number,
  len: number,
  angle: number,
  hex: number,
  rng: ViewRng,
  stamps?: BrushStamps,
) {
  const bucket = Math.min(KILL_TINT_BUCKETS.length - 1, Math.floor(rng() * KILL_TINT_BUCKETS.length));
  const pigment = tint(hex, KILL_TINT_BUCKETS[bucket] ?? 1.0);
  g.rotate(angle);
  blob(g, 0, 0, r, 0.8 * r, 0, pigment, 0.92, stamps);
  for (const side of [-1, 1]) {
    const size = r * (0.45 + rng() * 0.15);
    blob(g, 0.6 * r, side * 0.35 * r * rng(), size, size, 0, pigment, 0.92, stamps);
  }
  const w = 0.55 * r;
  g.fillStyle = cssColor(pigment, 0.92);
  g.beginPath();
  g.moveTo(0, -w / 2);
  g.lineTo(len, -w * 0.075);
  g.lineTo(len, w * 0.075);
  g.lineTo(0, w / 2);
  g.closePath();
  g.fill();
  bristles(g, len, w, hex, rng);
  blob(g, 0.2 * r, 0, r * 0.6, r * 0.125, 0, tint(hex, 0.5), 0.35, stamps);
  for (let i = 0; i < PAINT.drips; i++) {
    const a = (rng() - 0.5) * 1.1;
    const d = r * (1.2 + 1.6 * rng());
    const dr = r * (0.08 + 0.14 * rng());
    const x = Math.cos(a) * d,
      y = Math.sin(a) * d;
    blob(g, x, y, dr * 1.6, dr, a, pigment, 0.95, stamps);
    blob(
      g,
      x - 1.6 * dr * Math.cos(a),
      y - 1.6 * dr * Math.sin(a),
      dr * 2,
      dr * 0.7,
      a,
      pigment,
      0.7,
      stamps,
    );
  }
  for (let i = 0; i < PAINT.speckles; i++) {
    const a = (rng() - 0.5) * 2.2;
    const d = r * (0.65 + 2.4 * rng());
    const size = 0.5 + rng();
    blob(g, d * Math.cos(a), d * Math.sin(a), size, size, 0, pigment, 0.85, stamps);
  }
}

/** Thrown paint. */
export function drawSplat(
  g: CanvasRenderingContext2D,
  ppm: number,
  shape: SplatShape,
  hex: number,
  stamps?: BrushStamps,
): void {
  const rng = viewRng(seedOf(shape.x, shape.z, shape.angle, shape.radius));
  const cx = shape.x * ppm;
  const cy = shape.z * ppm;
  const r = Math.max(shape.radius * ppm, 1.5);
  if (shape.kill) {
    g.save();
    g.translate(cx, cy);
    killBrush(g, r, shape.streak * ppm, shape.angle, hex, rng, stamps);
    g.restore();
    return;
  }
  const c = Math.cos(shape.angle);
  const s = Math.sin(shape.angle);

  // Core: jagged palette-knife / expressionist mixed-media scrapes (ref-08.jpg).
  const lobes = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < lobes; i++) {
    const along = (rng() - 0.3) * r * 0.85;
    const across = (rng() - 0.5) * r * 0.65;
    const lr = r * (0.45 + rng() * 0.5);
    const px = cx + c * along - s * across;
    const py = cy + s * along + c * across;
    blob(g, px, py, lr * 1.4, lr * 0.82, shape.angle + (rng() - 0.5) * 0.8, hex, 0.95, stamps);
    // Dry-brush scraped pigment slash + contrasting chalk-white / black expressionist flecks.
    g.save();
    g.translate(px, py);
    g.rotate(shape.angle + (rng() - 0.5) * 0.7);
    g.fillStyle = cssColor(i === 0 ? 0x0a0a0c : i === 1 ? 0xf2f0f5 : hex, i < 2 ? 0.42 : 0.78);
    g.beginPath();
    g.moveTo(-lr * 1.35, -lr * 0.22);
    g.lineTo(lr * 1.45, -lr * 0.06);
    g.lineTo(lr * 1.15, lr * 0.26);
    g.lineTo(-lr * 0.95, lr * 0.18);
    g.closePath();
    g.fill();
    g.restore();
  }

  if (shape.streak > 0) {
    const heading = shape.angle + (rng() - 0.5) * 0.15;
    smear(g, cx, cy, heading, shape.streak * ppm, r * 0.55, hex, 0.9, rng, stamps);
    g.save();
    g.translate(cx, cy);
    g.rotate(heading);
    bristles(g, shape.streak * ppm, r * 0.55, hex, viewRng(seedOf(cx, cy, heading)));
    g.restore();
  }

  // Drips flung beyond the core, each with a short tail pointing back.
  for (let i = 0; i < PAINT.poolDrips; i++) {
    const a = shape.angle + (rng() - 0.5) * 1.1;
    const d = r * (1.2 + rng() * 1.6) + shape.streak * ppm * rng() * 0.5;
    const dr = r * (0.08 + rng() * 0.14);
    const px = cx + Math.cos(a) * d;
    const py = cy + Math.sin(a) * d;
    blob(g, px, py, dr * 1.6, dr, a, hex, 0.95, stamps);
    smear(g, px, py, a + Math.PI, dr * 4, dr * 0.6, hex, 0.7, rng, stamps);
  }

  // Speckle spray, mostly forward.
  for (let i = 0; i < PAINT.poolSpeckles; i++) {
    const a = shape.angle + (rng() - 0.5) * 2.2;
    const d = r * (0.9 + rng() * 2.4);
    const sr = Math.max(0.6, r * (0.02 + rng() * 0.06));
    blob(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d, sr, sr, 0, hex, 0.85, stamps);
  }
}

/** Foam: pale, irregular, low-coverage clumps (extinguisher, slurry). */
export function drawFoam(
  g: CanvasRenderingContext2D,
  ppm: number,
  x: number,
  z: number,
  hex: number,
  stamps?: BrushStamps,
): void {
  const rng = viewRng(seedOf(x, z, 7));
  const cx = x * ppm;
  const cy = z * ppm;
  const r = 0.9 * ppm;
  for (let i = 0; i < 9; i++) {
    const a = rng() * Math.PI * 2;
    const d = rng() * r;
    const br = r * (0.25 + rng() * 0.4);
    blob(
      g,
      cx + Math.cos(a) * d,
      cy + Math.sin(a) * d,
      br,
      br * (0.7 + rng() * 0.3),
      a,
      hex,
      0.55 + rng() * 0.2,
      stamps,
    );
  }
}
