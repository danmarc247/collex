/**
 * Burn, poison, shock and cold on the surface of an enemy: a tint and a pattern with a shape of its own
 * for each, computed in the material the enemy has anyway. No extra mesh, so no draw call. Nothing
 * blinks; with reduced motion or reduced flashing `ailmentTime` stays 0 and the patterns stand still.
 */
import {
  abs,
  clamp,
  color,
  float,
  floor,
  fract,
  length,
  max,
  min,
  mix,
  mod,
  sin,
  smoothstep,
  step,
  uniform,
  vec2,
  vec4,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import { AILMENT_COLOR } from '../fx/ailments/colors.data';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** Seconds the patterns have moved, written once per frame by the actors view. */
export const ailmentTime = uniform(0);

/** Light and cover at full strength. Below the light of the optics, so a figure keeps its face. */
const LOOK = { burn: 0.5, poison: 0.3, shock: 2, frost: 0.08, stain: 0.45, ice: 0.62 } as const;

/** Splits a sum of `AILMENT_BIT` flags into burn, poison, shock and cold, each 0 or 1. */
export function ailmentFlags(sum: F): V4 {
  const flag = (bit: number) => mod(floor(sum.add(0.5).div(bit)), 2);
  return vec4(flag(1), flag(2), flag(4), flag(8)) as unknown as V4;
}

export interface AilmentSurface {
  /** Puts stains and frost over the colour of the body. */
  tint(base: V3): V3;
  /** Light to add to the body. */
  readonly light: V3;
  /** 0 to 1: how much of the place is under any pattern. */
  readonly cover: F;
  /** 0 to 1: how much of the place is under ice. */
  readonly ice: F;
}

/** `around` runs across the body and `height` up from the feet, both in metres of a figure of 1.8 m. */
export function ailmentSurface(flags: V4, around: F, height: F): AilmentSurface {
  const t = ailmentTime as unknown as F;
  // Flying enemies are high above the floor and still get the whole pattern.
  const up = clamp(height, 0, 1.6) as F;

  // Upright tongues that lick upward, thinner toward the head.
  const lick = sin(height.mul(7).sub(t.mul(5)).add(around.mul(6))).mul(0.18) as F;
  const ridge = sin(around.mul(30).add(lick.mul(7)))
    .mul(0.5)
    .add(0.5) as F;
  const tongue = smoothstep(0.5, 0.95, ridge.add(lick).sub(up.mul(0.2))) as F;
  const burn = flags.x.mul(tongue.add(0.03)) as F;

  // Round drops in shifted columns, running down.
  const column = floor(around.mul(8)) as F;
  const fall = height.mul(5).add(t.mul(0.7)).add(column.mul(0.37)) as F;
  const inCell = vec2(fract(around.mul(8)).sub(0.5), fract(fall).sub(0.5).mul(0.8));
  const drop = float(1).sub(smoothstep(0.24, 0.34, length(inCell))) as F;
  const poison = flags.y.mul(drop.add(0.06)) as F;

  // Thin zigzag lines around the body that travel slowly.
  const zigzag = abs(fract(around.mul(6)).sub(0.5)).mul(0.34) as F;
  const band = abs(fract(height.add(zigzag).sub(t.mul(0.3)).div(0.3)).sub(0.5)) as F;
  const line = float(1).sub(smoothstep(0.08, 0.14, band)) as F;
  const shock = flags.z.mul(line) as F;

  // Hard-edged plates of frost, closed on head and shoulders and broken up below.
  const facetA = abs(fract(around.mul(5).add(height.mul(3))).sub(0.5)) as F;
  const facetB = abs(fract(height.mul(4).sub(around.mul(4))).sub(0.5)) as F;
  const plate = step(float(0.36).sub(up.mul(0.12)), min(max(facetA, facetB), 0.5)) as F;
  const ice = flags.w.mul(plate.mul(0.92).add(0.08)) as F;

  const of = (hex: number) => color(hex) as unknown as V3;
  const spark = mix(of(AILMENT_COLOR.shock), of(AILMENT_COLOR.shockCore), smoothstep(0.4, 1, line));
  return {
    tint(base) {
      const stained = mix(base, of(AILMENT_COLOR.poison), poison.mul(LOOK.stain));
      return mix(stained, of(AILMENT_COLOR.cryo), ice.mul(LOOK.ice)) as unknown as V3;
    },
    light: of(AILMENT_COLOR.burn)
      .mul(burn.mul(LOOK.burn))
      .add(of(AILMENT_COLOR.poison).mul(poison.mul(LOOK.poison)))
      .add(spark.mul(shock.mul(LOOK.shock)))
      .add(of(AILMENT_COLOR.cryo).mul(ice.mul(LOOK.frost))) as unknown as V3,
    cover: max(max(burn, poison), max(shock, ice)) as unknown as F,
    ice,
  };
}
