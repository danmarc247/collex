/** How the contracts of a run change the enemies of a floor, before they are spawned. */
import { createRng, deriveSeed } from '../../core';
import { denserPacks, type Level, type Spawn } from '../../level';
import type { Sim } from '../../world/sim';
import { hasContract } from './active';
import { CONTRACT_TUNING } from './tuning';

/**
 * Hierarchy: ordinary enemies replaced by elites of the same kind. They are paid like the enemies they
 * replace (`contractElite`), so a floor gives the same XP and as many items as before.
 */
export function promoteOrdinary(level: Level, spawns: readonly Spawn[]): Spawn[] {
  const rng = createRng(deriveSeed(level.seed, 'contract:hierarchy'));
  const ordinary = spawns.filter(
    (s) => !s.elite && !s.support && s.kind !== 'understudy' && s.pack !== level.point?.pack,
  );
  const chosen = new Set(
    rng.shuffle([...ordinary]).slice(0, Math.round(ordinary.length * CONTRACT_TUNING.eliteShare)),
  );
  return spawns.map((s) => (chosen.has(s) ? { ...s, elite: true, contractElite: true } : s));
}

/** The enemies of the floor being entered. An ordinary run gets its own list back unchanged. */
export function contractPopulation(sim: Sim, level: Level, spawns: Spawn[]): Spawn[] {
  let out = spawns;
  if (hasContract(sim, 'overpopulation')) out = denserPacks(level, out, CONTRACT_TUNING.packFactor);
  if (hasContract(sim, 'hierarchy')) out = promoteOrdinary(level, out);
  return out;
}
