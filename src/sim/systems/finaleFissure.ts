/**
 * The ground fissure of the Pale Sovereign: cracks fork out from it toward the player, are shown for the
 * whole warning and strike where they were shown. Shape and timing are those of the other Zone bosses.
 * Spec: six-boss-archetypes.
 */

import type { BossPhase } from '../ai/bossCadence';
import {
  type BossAttackInstance,
  createBossAttackInstance,
  isPointInBossAttack,
} from '../ai/bossChoreography';

export interface FissureAttack {
  readonly attack: BossAttackInstance;
  /** Steps since the warning began. */
  step: number;
}

export function createFissure(
  phase: BossPhase,
  seed: number,
  index: number,
  from: { x: number; z: number },
  to: { x: number; z: number },
): FissureAttack {
  return {
    attack: createBossAttackInstance('ground_fissure', phase, seed, index, from.x, from.z, to.x, to.z),
    step: 0,
  };
}

/** One step. `progress` runs from 0 to 1 during the warning; `hit` only after it. */
export function stepFissure(
  f: FissureAttack,
  player: { x: number; z: number; radius: number },
): { progress: number; hit: boolean; done: boolean } {
  const { windupTicks, activeTicks } = f.attack;
  f.step++;
  if (f.step <= windupTicks) return { progress: f.step / windupTicks, hit: false, done: false };
  return {
    progress: 1,
    hit: isPointInBossAttack(f.attack, player.x, player.z, player.radius),
    done: f.step >= windupTicks + activeTicks,
  };
}
