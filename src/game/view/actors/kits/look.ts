/**
 * How light the plates of the kits are. The owner picks one: change `KIT_LOOK`, nothing else.
 *
 * Polished metal mirrors its surroundings, so in a dark zone it turns black. The lighter looks only
 * change numbers of the same materials: no new material and no new shader program.
 */

import type * as THREE from 'three/webgpu';
import type { TilesetId } from '../../level/tilesets';
import type { Finish } from '../finish';
import type { KitPart } from './motion';

export type KitLook = 'metal' | 'painted' | 'clear';

export const KIT_LOOK: KitLook = 'clear';

/** On white floors a lighter enemy is harder to see, so these zones keep the dark metal. */
const WHITE_ZONES: ReadonlySet<TilesetId> = new Set(['white_void', 'schematic_vellum', 'frost_monolith']);

interface Surface {
  readonly metalness: number;
  readonly roughness: number;
  /** Added to the lightness of the kit's own colour, 0 to 1 in linear light. */
  readonly lift: number;
  /** Grey light of the surface itself, so that a side no lamp reaches is not black. */
  readonly fill: number;
}

type Plates = Exclude<Finish, 'optic'>;

const LOOKS: Readonly<Record<KitLook, Readonly<Record<Plates, Surface>>>> = {
  metal: {
    plate: { metalness: 0.78, roughness: 0.28, lift: 0, fill: 0 },
    dark: { metalness: 0.62, roughness: 0.48, lift: 0, fill: 0 },
  },
  painted: {
    plate: { metalness: 0.25, roughness: 0.45, lift: 0, fill: 0 },
    dark: { metalness: 0.3, roughness: 0.6, lift: 0, fill: 0 },
  },
  clear: {
    plate: { metalness: 0.15, roughness: 0.5, lift: 0.14, fill: 0.05 },
    dark: { metalness: 0.2, roughness: 0.6, lift: 0.035, fill: 0.008 },
  },
};

export function lookOf(tileset: TilesetId): KitLook {
  return WHITE_ZONES.has(tileset) ? 'metal' : KIT_LOOK;
}

export function applyLook(
  finishes: Readonly<Record<Finish, THREE.MeshStandardNodeMaterial>>,
  look: KitLook,
): void {
  for (const finish of ['plate', 'dark'] as const) {
    finishes[finish].metalness = LOOKS[look][finish].metalness;
    finishes[finish].roughness = LOOKS[look][finish].roughness;
    finishes[finish].emissive.setScalar(LOOKS[look][finish].fill);
  }
}

/** Lightens one colour. Glowing parts keep theirs. */
export function liftColor(color: THREE.Color, finish: Finish, look: KitLook): THREE.Color {
  return finish === 'optic' ? color : color.offsetHSL(0, 0, LOOKS[look][finish].lift);
}

/** Lightens the plates of a freshly read kit. */
export function liftColors(parts: readonly KitPart[], look: KitLook): void {
  for (const part of parts) liftColor(part.color, part.key.split(':')[3] as Finish, look);
}
