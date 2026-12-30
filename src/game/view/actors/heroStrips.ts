/**
 * The light strips in K-04's suit (scripts/blender/hero_body.py, `strips`). They share the lamp map with the visor
 * ring, so that the body stays one draw call, and draw the outline for the camera above and behind on dark floors.
 */
import {
  color,
  dot,
  float,
  max,
  mix,
  normalViewGeometry,
  positionGeometry,
  sin,
  smoothstep,
  step,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import { whiteFloor } from './hitTone';

type F = Node<'float'>;
type V = Node<'vec3'>;

/** Emission of a strip against the calm signal, and the most it may reach (bloom starts at 0.94). */
export const STRIP = { gain: 1.7, most: 0.92, onWhite: 0.2, faint: 0.35 } as const;

/** The faulty strip drops out for a moment about every five seconds, twice in a row at most. */
export function stripFault(time: number, still: boolean): number {
  if (still) return 0.7;
  const at = ((time % 5.3) + 5.3) % 5.3;
  if (at < 0.12 || (at > 0.62 && at < 0.98)) return STRIP.faint;
  return 0.85;
}

/** Light of the lamp map: the ring keeps `calm`, strips are brighter. `inPlay`: white floors turn them down. */
export function stripLight(calm: F, fault: F, inPlay: boolean): F {
  const p = positionGeometry;
  const ring = step(1.42, p.y).mul(step(0.03, p.z));
  const faulty = smoothstep(0.12, 0.15, p.x).mul(step(1.15, p.y), step(p.x, 0.38));
  // Old light tape: no two places are equally bright.
  const uneven = sin(p.y.mul(31).add(p.x.mul(47)))
    .mul(0.12)
    .add(0.88);
  const floor = inPlay ? mix(float(1), float(STRIP.onWhite), whiteFloor) : float(1);
  const strip = calm
    .mul(STRIP.gain)
    .min(STRIP.most)
    .mul(uneven, mix(float(1), fault, faulty), floor);
  return mix(strip, max(calm, 0), ring) as F;
}

/** What lifts K-04 off a dark floor: a little of its own paint, and a cold edge on the upper left of the picture. */
export const OFF_FLOOR = { fill: 0.17, edge: 0.85, from: [-0.8, 0.6, 0] } as const;

/** Light for dark floors only. `outline`: 0 in the middle of the figure, 1 where it turns away. */
export function offFloor(paint: V, outline: F): V {
  const side = smoothstep(0.05, 0.6, dot(normalViewGeometry, vec3(...OFF_FLOOR.from)));
  const cold = color(0x8fa9c4).mul(outline.mul(side, OFF_FLOOR.edge));
  return paint.mul(OFF_FLOOR.fill).add(cold).mul(whiteFloor.oneMinus()) as unknown as V;
}
