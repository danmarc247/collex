/**
 * Rain ripples: expanding rings where drops hit standing water, as a normal perturbation.
 *
 * Space is cut into a grid of cells; each cell owns one ring with a hashed centre and phase.
 * A ring grows from its centre while fading out, then restarts at its next phase. Two layers
 * with different cell sizes and speeds hide the grid. Pure function of position and a time
 * uniform, so it is deterministic and costs no textures.
 *
 * Returns vec3(tiltX, tiltZ, ring): add tilt to the xz of a world-space up normal and use ring
 * (0..1) for extra sparkle or darkening.
 */
import { cos, float, floor, fract, length, max, normalize, smoothstep, vec2, vec3 } from 'three/tsl';
import { hash32 } from './hash';
import type { FloatNode, Vec2Node, Vec3Node } from './tsl';

export interface RippleOptions {
  /** Cells per metre of the first layer. */
  density: number;
  /** Ring cycles per second. */
  speed: number;
  /** Strength of the normal tilt. */
  strength: number;
}

function ringLayer(p: Vec2Node, t: FloatNode, density: number, speed: number, salt: number): Vec3Node {
  const q = p.mul(density).add(salt);
  const cell = floor(q);
  const f = fract(q);
  const rnd = hash32(cell.add(salt * 7.13));
  const centre = vec2(rnd.x, rnd.y).mul(0.5).add(0.25);
  const phase = fract(t.mul(speed * (0.75 + 0.5 * 0.5)).add(rnd.z));
  const d = f.sub(centre);
  const r = length(d);
  const radius = phase.mul(0.42);
  const w = r.sub(radius);
  // A soft travelling wave packet, fading smoothly as the ring grows.
  const envelope = smoothstep(0.11, 0.0, w.abs()).mul(float(1).sub(phase).pow(2.2));
  const wave = cos(w.mul(52)).mul(envelope).mul(0.8);
  const dir = normalize(d.add(vec2(1e-4, 0)));
  // Cells where no drop is currently falling stay calm.
  const alive = smoothstep(0.15, 0.3, rnd.z.add(rnd.x).mul(0.5));
  const tilt = dir.mul(wave).mul(alive);
  return vec3(tilt.x, tilt.y, max(envelope.mul(alive), 0));
}

/** Two layers of rain rings at world position `p` (metres, xz). */
export function rainRipples(p: Vec2Node, t: FloatNode, opts: RippleOptions): Vec3Node {
  const a = ringLayer(p, t, opts.density, opts.speed, 0);
  const b = ringLayer(p, t.add(0.37), opts.density * 1.73, opts.speed * 1.31, 3.7);
  const sum = a.add(b);
  return vec3(sum.x.mul(opts.strength), sum.y.mul(opts.strength), sum.z.min(1));
}
