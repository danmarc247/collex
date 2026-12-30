/**
 * The pens of the pictures: lines, repeated rules and contour lines, each filtered to the size of a pixel. What is
 * too fine for the screen melts into its even tone, so a picture neither shimmers nor turns into dots far away.
 */
import { clamp, float, fract, fwidth, mix, smoothstep } from 'three/tsl';
import type { FloatNode as F, Vec2Node as P } from '../../../../engine/fx';

export const TAU = Math.PI * 2;

/** How much ink of the leading hue and of the accent lies on a point, 0 to 1 each. */
export interface Ink {
  readonly lead: F;
  readonly accent: F;
}

/**
 * `p`: place on the glass, one unit high, 0 in the middle, y upwards; a screen reaches about 0.9 to each side.
 * `t`: 0 to 1 once per cycle, and the picture at 1 is the picture at 0. `px`: size of a pixel in the same units.
 */
export type Motif = (p: P, t: F, px: F) => Ink;

/** A number or a node, as a node. */
export const num = (v: number | F): F => (typeof v === 'number' ? (float(v) as F) : v);

/** Size of a pixel in picture units. */
export const pixelOf = (p: P): F => fwidth(p.x).max(fwidth(p.y)).max(1e-5) as F;

/** A line where `d`, a distance in picture units, is 0. `half` is half its width. */
export function line(d: F, half: number | F, px: F): F {
  const w = num(half);
  const drawn = w.max(px.mul(0.5));
  return clamp(drawn.sub(d.abs()).div(px).add(0.5), 0, 1).mul(w.div(drawn).max(0.3)) as F;
}

/** 1 inside, where `d` is below 0. */
export const inside = (d: F, px: F): F => clamp(d.negate().div(px).add(0.5), 0, 1) as F;

/** Distance to the nearest whole multiple of `gap`. */
export const toRule = (v: F, gap: number | F): F => fract(v.div(gap).add(0.5)).sub(0.5).abs().mul(gap) as F;

/** Parallel lines, one every `gap`. */
export function rules(v: F, gap: number, half: number | F, px: F): F {
  const tone = num(half).mul(2 / gap);
  return mix(line(toRule(v, gap), half, px), tone, smoothstep(0.3 * gap, 0.6 * gap, px)) as F;
}

/** Contour lines of the smooth field `f`, one every `step`, `half` wide wherever the field is steep or flat. */
export function contours(f: F, step: number, half: number, px: F): F {
  // On a summit the field is flat and its slope is noise: a least slope keeps the innermost line a clean dot.
  const slope = fwidth(f)
    .max(px.mul(step * 4))
    .max(1e-5);
  const away = toRule(f, step).div(slope).mul(px) as F;
  return line(away, half, px).mul(smoothstep(0.35 * step, 0.7 * step, slope).oneMinus()) as F;
}
