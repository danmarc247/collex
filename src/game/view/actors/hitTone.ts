/**
 * The colours of a hit. On dark floors a struck body lights up. On a white floor light would melt it into
 * the ground, so it turns deep red there instead.
 */
import { float, mix, uniform, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';

type F = Node<'float'>;
type V = Node<'vec3'>;

const RED = [0.52, 0.001, 0.004] as const;
/** 1 while the level has a white floor. All figures share it, because their materials outlive a level. */
const onWhite = uniform(0);
/** For surfaces that look different on a white floor. Read only. */
export const whiteFloor = onWhite;

export function setWhiteFloor(white: boolean): void {
  onWhite.value = white ? 1 : 0;
}

export const isWhiteFloor = (): boolean => onWhite.value === 1;

/** Against white floors the active hit replaces the light from lenses and reflective plates. */
export function whiteHit(strength: F): F {
  return onWhite.mul(strength) as F;
}

/** Surface colour under a hit of strength `hit`; `light` is the share of white at full strength on dark floors. */
export function hitSurface(base: V, hit: F, light: number): V {
  const share = hit.mul(mix(float(light), float(0.9), onWhite));
  const tone = mix(vec3(1, 1, 1), vec3(...RED), onWhite);
  return mix(base, tone, share) as unknown as V;
}

/** Light of a hit of strength `hit`: `glow` on dark floors, a faint red on white ones. */
export function hitLight(glow: V, hit: F): V {
  return mix(glow, vec3(...RED), onWhite).mul(hit) as unknown as V;
}

/** Share of the colour split of a hit on a white floor, where a wide split smears outlines and warning rings. */
export const HIT_SPLIT = { white: 0.25 } as const;

/** How far a hit of strength `pulse` splits the colours of the whole picture. */
export const hitSplit = (pulse: number): number => (isWhiteFloor() ? pulse * HIT_SPLIT.white : pulse);
