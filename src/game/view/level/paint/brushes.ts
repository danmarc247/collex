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
}

function cssColor(hex: number, alpha: number): string {
  return `rgba(${(hex >> 16) & 255},${(hex >> 8) & 255},${hex & 255},${alpha.toFixed(3)})`;
}

/** Soft-edged ellipse with a mostly solid core. */
function blob(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  angle: number,
  hex: number,
  alpha: number,
): void {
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
    blob(g, px, py, r * 1.4, r, angle, hex, alpha * (1 - t * 0.5));
  }
}

/** Thrown paint. */
export function drawSplat(g: CanvasRenderingContext2D, ppm: number, shape: SplatShape, hex: number): void {
  const rng = viewRng(seedOf(shape.x, shape.z, shape.angle, shape.radius));
  const cx = shape.x * ppm;
  const cy = shape.z * ppm;
  const r = Math.max(shape.radius * ppm, 1.5);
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
    blob(g, px, py, lr * 1.4, lr * 0.82, shape.angle + (rng() - 0.5) * 0.8, hex, 0.95);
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
    smear(g, cx, cy, shape.angle + (rng() - 0.5) * 0.15, shape.streak * ppm, r * 0.55, hex, 0.9, rng);
  }

  // Drips flung beyond the core, each with a short tail pointing back.
  for (let i = 0; i < PAINT.drips; i++) {
    const a = shape.angle + (rng() - 0.5) * 1.1;
    const d = r * (1.2 + rng() * 1.6) + shape.streak * ppm * rng() * 0.5;
    const dr = r * (0.08 + rng() * 0.14);
    const px = cx + Math.cos(a) * d;
    const py = cy + Math.sin(a) * d;
    blob(g, px, py, dr * 1.6, dr, a, hex, 0.95);
    smear(g, px, py, a + Math.PI, dr * 4, dr * 0.6, hex, 0.7, rng);
  }

  // Speckle spray, mostly forward.
  for (let i = 0; i < PAINT.speckles; i++) {
    const a = shape.angle + (rng() - 0.5) * 2.2;
    const d = r * (0.9 + rng() * 2.4);
    const sr = Math.max(0.6, r * (0.02 + rng() * 0.06));
    blob(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d, sr, sr, 0, hex, 0.85);
  }
}

/** Foam: pale, irregular, low-coverage clumps (extinguisher, slurry). */
export function drawFoam(g: CanvasRenderingContext2D, ppm: number, x: number, z: number, hex: number): void {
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
    );
  }
}
