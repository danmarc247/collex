/**
 * Soft glow shapes for additive decals and sprites, as functions of a quad uv in [0, 1]^2.
 */
import { float, length, smoothstep, vec2 } from 'three/tsl';
import type { FloatNode, Vec2Node } from './tsl';

/** Round falloff: 1 at the centre, 0 at the rim, shaped by `power` (2 = soft pool, 6 = hot core). */
export function softDisc(uv: Vec2Node, power: number): FloatNode {
  const d = length(uv.sub(0.5).mul(2));
  return float(1).sub(d).max(0).pow(power);
}

/** Ring of radius `r` (0..1 of the half size) and thickness `w`. */
export function ring(uv: Vec2Node, r: FloatNode, w: number): FloatNode {
  const d = length(uv.sub(0.5).mul(2));
  return smoothstep(float(w), float(0), d.sub(r).abs());
}

/** Long soft streak along uv.y, narrow along uv.x (reflection streaks, light shafts). */
export function softStreak(uv: Vec2Node, sharpness: number): FloatNode {
  const across = float(1).sub(uv.x.sub(0.5).mul(2).abs()).max(0).pow(sharpness);
  const along = smoothstep(float(0), float(0.25), uv.y).mul(smoothstep(float(1), float(0.6), uv.y));
  return across.mul(along);
}

/** Recentre a uv to [-1, 1]. */
export const centred = (uv: Vec2Node): Vec2Node => uv.sub(vec2(0.5, 0.5)).mul(2);
