/** What the effects ask about the figures and stations of the level. */
import type { EnemyKind } from '../../../sim/level';
import type { StationSpot } from './calibrationCue';

export interface ActorLookup {
  /** World position of an entity's visual, false when unknown. */
  position(entity: number, out: { x: number; z: number }): boolean;
  /** Enemy kind of an entity (alive or corpse), null for the player or unknown. */
  kind(entity: number): EnemyKind | null;
  /** True while the entity can still strike (alive, winding up or striking). */
  canStrike(entity: number): boolean;
  player: { x: number; z: number; ok: boolean };
  /** Stations of the level, for effects at a bench. */
  stations?: readonly StationSpot[];
}
