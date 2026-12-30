/**
 * Hardware of the floor hazards in Sectors IV and V. It is set into the floor and stays below 13 cm,
 * because the player walks over it. Front is +z.
 */
import type * as THREE from 'three/webgpu';
import { castKit } from '../../../level/props/propBuilders';
import { LAMP } from '../materials';
import { buildDevices } from './devices';

export type HazardPart = (typeof HAZARD_PARTS)[number];
export const HAZARD_PARTS = [
  'housing',
  'iris',
  'grille',
  'vent',
  'slab',
  'projector',
  'node',
  'ice',
  'chevron',
] as const;

export function buildHazardParts(): Record<HazardPart, THREE.BufferGeometry> {
  const shared = buildDevices('ice', 'chevron');
  return Object.fromEntries(
    HAZARD_PARTS.map((name) => [
      name,
      name === 'ice' || name === 'chevron' ? shared[name] : castKit(`floor_${name}`, LAMP),
    ]),
  ) as Record<HazardPart, THREE.BufferGeometry>;
}
