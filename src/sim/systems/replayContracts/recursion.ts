/**
 * Recursion: the Zone boss fights with the patterns of its next phase, and every attack comes back once.
 * Warnings, damage, speed and health stay those of the phase the fight is in.
 */
import type { BossPhase } from '../../enemies';
import type { Sim } from '../../world/sim';
import { hasContract } from './active';

/** From which phase's list the next attack comes, and its place there. */
export interface PatternSource {
  readonly phase: BossPhase;
  readonly index: number;
}

/** Null in any other run: the boss keeps its own order. */
export function recursedPattern(sim: Sim, phase: BossPhase, attackIndex: number): PatternSource | null {
  if (!hasContract(sim, 'recursion')) return null;
  return { phase: Math.min(3, phase + 1) as BossPhase, index: Math.floor(attackIndex / 2) };
}
