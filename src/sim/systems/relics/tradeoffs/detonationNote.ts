/** What the ailment combos report to Second Blast Badge. It only writes down what happened. */
import type { Entity } from 'koota';
import type { ComboDetonationResult } from '../../ailmentCombos/types';
import type { SimInternal } from '../../internal';
import { tickOf } from '../runtime';
import { tradeoffRuntime } from './runtime';
import { TRADEOFF_RULES } from './tuning.data';

/** A detonation went off. `damage` is its strength before the splash share and the boss limit. */
export function noteDetonation(
  sim: SimInternal,
  host: Entity,
  { combo, x, z }: ComboDetonationResult,
  damage: number,
  hitDamage?: number,
): void {
  if (!sim.p.effects.has('fault_memory')) return;
  const at = tickOf(sim) + TRADEOFF_RULES.memory.delaySteps;
  tradeoffRuntime(sim).echoes.push({ at, combo, host, x, z, damage, hitDamage });
}
