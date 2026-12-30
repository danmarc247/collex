/**
 * Flooded slabs that broke into plates: water stands only on the plates that sank, the others dried and show the
 * scan. A closed sheet of water mirrors its bright surroundings evenly, and beside a black floor that reads as a
 * missing slab. Shapes come from the baked wear picture; nothing moves.
 */
import { max, positionWorld, smoothstep, texture, vec2 } from 'three/tsl';
import type { FloatNode } from '../../../../engine/fx';
import { getWearAtlas, WEAR_ATLAS_METRES } from '../harmony/wearAtlas';

export const PLATES = {
  /** How much larger than on a joint the cells of the picture lie: plates of about 40 cm. */
  scale: 3.1,
  /** Metres from one side of a crack to the other. */
  crack: 0.014,
  /** Plates lower than this hold water. Heights run from 0.1 to 0.9 round 0.5. */
  waterline: 0.42,
  /** Wetness of a sunken plate; a closed sheet has 0.88. */
  water: 0.6,
  /** Water without the baked picture, on the lower tiers. */
  plain: 0.4,
  /** Mirror of the surroundings, as a part of that of other floors. */
  mirror: 0.22,
} as const;

export interface PlateNodes {
  /** Height of the plate, 0..1. */
  height: FloatNode;
  /** 1 in the gap between two plates. */
  crack: FloatNode;
  /** 0 dry .. PLATES.water on the sunken plates. */
  wet: FloatNode;
}

export function brokenPlates(): PlateNodes {
  const span = WEAR_ATLAS_METRES * PLATES.scale;
  const at = positionWorld.xz.div(span).add(0.61);
  const step = PLATES.crack / span;
  const read = (x: number, y: number) =>
    texture(getWearAtlas(), at.add(vec2(x, y))).g as unknown as FloatNode;
  const height = read(0, 0);
  const jump = max(height.sub(read(step, 0)).abs(), height.sub(read(0, step)).abs());
  const crack = smoothstep(0.035, 0.09, jump) as unknown as FloatNode;
  const wet = smoothstep(PLATES.waterline - 0.03, PLATES.waterline + 0.03, height)
    .oneMinus()
    .mul(PLATES.water) as unknown as FloatNode;
  return { height, crack, wet };
}
