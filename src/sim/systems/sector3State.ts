/** What the Sector III behaviours remember about a floor (./sector3Behaviours.ts, ./sector3Boss.ts). */
import type { Entity } from 'koota';
import type { Act3AffixDef, Act3BeamSplitState, Act3EnemyKind } from '../enemies/act3GalleryRoster';
import type { EnemyKind } from '../level';
import type { Sim } from '../sim';
import type { GalleryZoneId } from '../zones/galleryArena';
import type { Blast } from './sectorBehaviourKit';

export interface Sector3EnemyState {
  /** Null for the zone boss. */
  readonly archetype: Act3EnemyKind | null;
  /** Damage factor of the floor it spawned on, as for its normal attacks. */
  readonly floorDamage: number;
  affix: Act3AffixDef | null;
  cloaked: boolean;
  /** Steps until the cloak switches. */
  cloakSteps: number;
  refractCooldown: number;
  barrierCooldown: number;
  immuneSteps: number;
  /** Boss: health at the end of the previous step. */
  lastHp: number;
  beam: Act3BeamSplitState | null;
  beamCooldown: number;
  x: number;
  z: number;
  level: number;
  kind: EnemyKind;
}

export interface Sector3Barrier {
  readonly x: number;
  readonly z: number;
  /** World facing (from +z) of the wall's front. */
  readonly angle: number;
  readonly width: number;
  /** Nav cells this barrier closed. */
  readonly cells: readonly number[];
  remainingSteps: number;
}

export interface Sector3Behaviours {
  readonly level: Sim['level'];
  readonly zoneId: GalleryZoneId;
  readonly enemies: Map<Entity, Sector3EnemyState>;
  barriers: Sector3Barrier[];
  flares: Blast[];
  /** Steps left in which the player takes more damage after an ambush. */
  vulnerabilitySteps: number;
  /** Enemies seen so far; seeds each elite's affix. */
  seen: number;
  /** Hostile bolts already looked at by Chromatic Split. */
  readonly bolts: Set<Entity>;
}
