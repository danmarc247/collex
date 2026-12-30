/**
 * The surface of figures that carry their own finish on every piece (scripts/forge-figures.mjs): colour,
 * roughness, metal and light per vertex. One material draws them all, so ceramic, cloth and nickel lie on
 * one body at the price of one draw call.
 */
import {
  attribute,
  clamp,
  dot,
  float,
  max,
  mix,
  normalView,
  normalViewGeometry,
  normalWorld,
  positionGeometry,
  positionViewDirection,
  pow,
  smoothstep,
  step,
  vec3,
} from 'three/tsl';
import type * as THREE from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { lampStreak } from '../lampBars';
import { metalBounce } from '../level/props/fieldSurface';
import { whiteFloor } from './hitTone';
import { press } from './patina';
import type { FigureSkin } from './skin/maps';
import { skinSurface } from './skin/surface';

type F = Node<'float'>;
type V = Node<'vec3'>;

/** Vertex attributes: colour, and roughness, metal and light (0 to 1). */
export const PIECE = { color: 'aColor', finish: 'aFinish' } as const;

export const PIECE_LOOK = {
  /** Light of a lamp, as a multiple of its colour. */
  lamp: 2,
  /** Polished metal mirrors a dark room and turns black: this share of it stays on dark floors. */
  metal: 0.35,
  /** Dark surfaces up to `below` are lifted by `by` on dark floors, so that cloth is not a hole. */
  lift: { below: 0.16, by: 0.03 },
  /** Share of its own colour a surface keeps where no lamp reaches, on dark floors: from the side, from above. */
  fill: { side: 0.13, above: 0.34 },
  /** Cool light along the upper outline on dark floors: sets a figure apart from the wall behind it. */
  edge: 1.7,
  /** Strength of the printed wear. */
  wear: 0.6,
} as const;

export interface PieceSurface {
  readonly color: V;
  readonly light: V;
  readonly roughness: F;
  readonly metalness: F;
}

/** The surface at rest, before hits and ailments. `lamp` tints the light, `own` replaces the colour of the file. */
export function pieceSurface(
  m: THREE.MeshStandardNodeMaterial,
  lamp: V,
  own = attribute<'vec3'>(PIECE.color, 'vec3') as unknown as V,
  skin: FigureSkin | null = null,
): PieceSurface {
  const look = PIECE_LOOK;
  const finish = attribute<'vec3'>(PIECE.finish, 'vec3') as unknown as V;
  const dark = whiteFloor.oneMinus() as unknown as F;
  const wear = skin ? null : press(m, positionGeometry, 1.9);
  // Below a half the value is street dirt (figure-skin.mjs), which the maps already show. It must not glow.
  const lit = step(0.5, finish.z) as unknown as F;
  const unlit = lit.oneMinus() as unknown as F;
  const deep = clamp(float(1).sub(max(own.x, own.y, own.z).div(look.lift.below)), 0, 1) as F;
  const lifted = own.add(
    vec3(0.92, 1, 1.12).mul(deep.mul(look.lift.by).mul(dark).mul(unlit)),
  ) as unknown as V;
  const real = skin ? skinSurface(m, skin, lifted, finish.x, finish.y) : null;
  const color = (real
    ? mix(lifted, real.color, unlit)
    : wear
      ? mix(lifted, wear.apply(lifted, look.wear), unlit)
      : lifted) as unknown as V;
  const metal = real ? real.metalness : finish.y;
  const metalness = metal.mul(mix(float(look.metal), float(1), whiteFloor)) as F;
  const away = float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1)) as F;
  const above = clamp(normalWorld.y.mul(0.6).add(0.4), 0, 1) as F;
  const edge = vec3(0.62, 0.74, 0.86).mul(pow(away, 2.6).mul(above).mul(look.edge).mul(dark)) as unknown as V;
  const open = real ? real.open : float(1);
  const upward = clamp(normalWorld.y, 0, 1) as F;
  const fill = color.mul(mix(float(look.fill.side), float(look.fill.above), upward).mul(dark).mul(unlit));
  const light = own
    .mul(lamp)
    .mul(lit.mul(look.lamp))
    .add(fill)
    .add(edge.mul(own.mul(0.7).add(0.12)).mul(unlit).mul(open))
    .add(metalBounce().mul(metal).mul(dark).mul(open)) as unknown as V;
  const roughness = (
    real ? real.roughness : wear ? clamp(finish.x.add(wear.rough.mul(0.5)), 0.08, 0.97) : finish.x
  ) as F;
  if (!real) return { color, light, roughness, metalness };
  // Lamps travel over what is painted as polished. Bare edges are smooth as well, but stay without a streak.
  const polished = smoothstep(0.24, 0.18, finish.x).mul(unlit);
  const shape = mix(normalViewGeometry, normalView, 0.3).normalize() as unknown as V;
  const streak = lampStreak(shape, roughness, color);
  return {
    color: color.mul(mix(float(1), streak.shade, polished)) as unknown as V,
    light: light.add(streak.light.mul(open, polished)) as unknown as V,
    roughness,
    metalness,
  };
}
