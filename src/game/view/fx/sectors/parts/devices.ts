/** Instruments point along +z. Luminous slots take the active sector warning colour. */
import type * as THREE from 'three/webgpu';
import { castKit } from '../../../level/props/propBuilders';
import { LAMP } from '../materials';

/** Height of a wall column when it is fully up. */
export const COLUMN_HEIGHT = 1.45;
/** Height at which an emitter's beam leaves. */
export const EMITTER_HEIGHT = 0.95;
/** Distance from an emitter's centre to its lens. */
export const EMITTER_REACH = 0.42;
/** How deep an emitter stands in the floor, so that its beam lies on its lane as seen from the camera. */
export const EMITTER_SUNK = 0.75;

export type Device =
  | 'column'
  | 'emitter'
  | 'mirror'
  | 'prism'
  | 'shard'
  | 'canister'
  | 'slab'
  | 'chevron'
  | 'plate'
  | 'front'
  | 'ice'
  | 'hatch'
  | 'anchor'
  | 'dish'
  | 'coil';

/** Builds the devices a Sector needs, and only those. */
export function buildDevices<D extends Device>(...names: readonly D[]): Record<D, THREE.BufferGeometry> {
  return buildDeviceSet(names, false);
}

export function buildDeviceSet<D extends Device>(
  names: readonly D[],
  compact: boolean,
): Record<D, THREE.BufferGeometry> {
  const prefix = compact ? 'economy_trap_' : 'trap_';
  return Object.fromEntries(names.map((n) => [n, castKit(prefix + n, LAMP)])) as Record<
    D,
    THREE.BufferGeometry
  >;
}
