/**
 * Combat & progression FX cue helpers and actor lookup interface.
 */

import type { EnemyKind } from '../../../sim/level';
import type { SimEvent } from '../../../sim/world/events';
import { PAL } from './fx-tuning';
import type { Particles } from './particles';
import type { Trails } from './trails';

export interface StationSpot {
  readonly kind: string;
  readonly x: number;
  readonly z: number;
}

/** What the effects ask about the figures and stations of the level. */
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

/** The mark of a hit that did no harm, by a passive or a precise dodge: a ring outward, or a still ring that fades. */
export function passiveCue(
  phase: string,
  hero: { x: number; z: number; ok: boolean },
  trails: Trails,
  time: number,
  calm: boolean,
): void {
  if (!hero.ok) return;
  if (phase === 'deflect') trails.shock('deflect', hero.x, hero.z, 1, time, calm);
  else if (phase === 'cheatDeath') trails.shock('lastStand', hero.x, hero.z, 1, time, calm);
  else if (phase === 'preciseDodge') trails.shock('precise', hero.x, hero.z, 1, time, calm);
}

/** The mark a level-up leaves at the hero: a ring running outward and sparks, or a still ring that fades. */
export function levelUpCue(
  hero: { x: number; z: number; ok: boolean },
  trails: Trails,
  particles: Particles,
  amount: number,
  time: number,
  calm: boolean,
): void {
  if (!hero.ok) return;
  trails.shock('levelUp', hero.x, hero.z, 1, time, calm);
  if (!calm) particles.burst('sparks', hero.x, 0.4, hero.z, 0, PAL.amber, amount);
}

const BENCH_TOP_M = 1.05;

/** The mark of a calibration at the bench: sparks and a ring at the prop table, or a still ring that fades. */
export function calibrationCue(
  e: Extract<SimEvent, { type: 'vendor' }>,
  stations: readonly StationSpot[] | undefined,
  trails: Pick<Trails, 'shock'>,
  particles: Pick<Particles, 'burst'>,
  amount: number,
  time: number,
  calm: boolean,
): void {
  if (e.action !== 'calibrate') return;
  const bench = stations?.find((s) => s.kind === e.station);
  if (!bench) return;
  trails.shock('calibrate', bench.x, bench.z, 1, time, calm);
  if (!calm) particles.burst('sparks', bench.x, BENCH_TOP_M, bench.z, 0, PAL.amber, amount);
}
