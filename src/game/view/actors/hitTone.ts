/**
 * The colours of a hit. On dark floors a struck body flashes as a cold negative of itself. On a white floor
 * light would melt it into the ground, so it turns to ink there instead.
 */
import { clamp, dot, mix, normalView, normalWorld, positionViewDirection, uniform, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';

type F = Node<'float'>;
type V = Node<'vec3'>;

/** Linear RGB. Blue leads in both: nothing here may look like skin. */
const ASH = [0.4, 0.47, 0.54] as const;
const INK = [0.006, 0.008, 0.012] as const;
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

/** What a hit leaves of the paint, so that no warm lamp can colour the struck body. */
const KEEPS = 0.2;

/** Surface colour under a hit of strength `hit`: the lamps let go of it on dark floors, on white ones it turns to ink. */
export function hitSurface(base: V, hit: F): V {
  const tone = mix(base.mul(KEEPS), vec3(...INK), onWhite);
  return mix(base, tone, hit.mul(0.92)) as unknown as V;
}

/**
 * Light of a hit of strength `hit` on dark floors: a cold print of the body in reverse, its dark parts pale and its pale
 * parts dark. It comes from above and falls off to the outline, so the shape stays. On white floors there is none.
 */
export function hitLight(paint: V, hit: F): V {
  const bright = clamp(dot(paint, vec3(0.2126, 0.7152, 0.0722)).mul(3), 0, 1);
  const facing = clamp(dot(normalView, positionViewDirection), 0, 1);
  const form = facing.mul(normalWorld.y.mul(0.4).add(0.6)).add(0.06);
  return vec3(...ASH).mul(form, bright.mul(0.75).oneMinus(), hit, onWhite.oneMinus()) as unknown as V;
}

/** Share of the colour split of a hit on a white floor, where a wide split smears outlines and warning rings. */
export const HIT_SPLIT = { white: 0.25 } as const;

/** How far a hit of strength `pulse` splits the colours of the whole picture. */
export const hitSplit = (pulse: number): number => (isWhiteFloor() ? pulse * HIT_SPLIT.white : pulse);
