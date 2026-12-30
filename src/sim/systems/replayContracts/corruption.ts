/**
 * Corruption: an enemy that carries one modifier gets a second one that goes with it. Pairs never stack two
 * barriers or two ailments, and never add a blast on death, so every warning keeps its meaning.
 */
import { createRng, deriveSeed } from '../../core';
import type { EnemyAffixId } from '../../enemies';
import type { Sim } from '../../world/sim';
import { hasContract } from './active';

export const CORRUPT_PARTNERS: Readonly<Record<EnemyAffixId, readonly EnemyAffixId[]>> = {
  thermal_slag: ['overclocked_servos', 'reactive_plating', 'phase_flicker'],
  coolant_leak: ['kinetic_suppressor', 'vampiric_siphon', 'shield_projector'],
  arc_capacitor: ['overclocked_servos', 'reactive_plating', 'phase_flicker'],
  overclocked_servos: ['thermal_slag', 'arc_capacitor', 'split_volley'],
  reactive_plating: ['thermal_slag', 'arc_capacitor', 'signal_jammer'],
  shield_projector: ['coolant_leak', 'split_volley', 'signal_jammer'],
  kinetic_suppressor: ['coolant_leak', 'split_volley', 'signal_jammer'],
  split_volley: ['overclocked_servos', 'shield_projector', 'kinetic_suppressor'],
  signal_jammer: ['reactive_plating', 'shield_projector', 'kinetic_suppressor'],
  vampiric_siphon: ['coolant_leak', 'overclocked_servos'],
  phase_flicker: ['thermal_slag', 'arc_capacitor'],
  volatile_core: ['overclocked_servos', 'reactive_plating'],
};

/** The modifiers of an enemy under the active contracts; the same list when nothing changes. */
export function corruptedAffixes(
  sim: Sim,
  affixes: readonly EnemyAffixId[],
  enemyId: number,
): readonly EnemyAffixId[] {
  const [first] = affixes;
  if (!first || affixes.length !== 1 || !hasContract(sim, 'corruption')) return affixes;
  const rng = createRng(deriveSeed(sim.level.seed, `contract:corruption:${enemyId}`));
  return [first, rng.pick(CORRUPT_PARTNERS[first])];
}
