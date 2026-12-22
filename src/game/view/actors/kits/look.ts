/**
 * How light the plates of the kits are. The owner picks one: change `KIT_LOOK`, nothing else.
 *
 * Polished metal mirrors its surroundings, so in a dark zone it turns black. The lighter looks only
 * change numbers of the same materials: no new material and no new shader program.
 */

import { attribute, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { TilesetId } from '../../level/tilesets';
import type { Finish } from '../enemyMesh';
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

/** Both plate finishes use the same shader. The geometry supplies the surface properties. */
export function createPlateMaterial(): THREE.MeshStandardNodeMaterial {
  const material = new THREE.MeshStandardNodeMaterial();
  const surface = attribute('kitSurface', 'vec3');
  material.metalnessNode = surface.x;
  material.roughnessNode = surface.y;
  material.emissiveNode = vec3(surface.z);
  return material;
}

export function setPlateSurface(geometry: THREE.BufferGeometry, finish: Plates, look: KitLook): void {
  const { metalness, roughness, fill } = LOOKS[look][finish];
  const surface = new THREE.BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 3), 3);
  for (let i = 0; i < surface.count; i++) surface.setXYZ(i, metalness, roughness, fill);
  geometry.setAttribute('kitSurface', surface);
}

/** Lightens the plates of a freshly read kit. Glowing parts keep their colour. */
export function liftColors(parts: readonly KitPart[], look: KitLook): void {
  for (const part of parts) {
    const finish = part.key.split(':')[3] as Finish;
    if (finish !== 'optic') part.color.offsetHSL(0, 0, LOOKS[look][finish].lift);
  }
}
