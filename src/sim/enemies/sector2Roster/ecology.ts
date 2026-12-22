/** Sector II: archetype of an enemy. */

import type { Act2EnemyKind } from '../act2FoundryRoster';
import type { SpeciesSpec } from '../ecology';

/** Maps any Sector 2 ecology species (`SpeciesSpec`) to its Foundry tactical archetype. */
export function resolveFoundryArchetypeForSpecies(species: SpeciesSpec): Act2EnemyKind {
  switch (species.baseKind) {
    case 'runner':
      return 'ferrofluid_hound';
    case 'drone':
      return 'sodium_arc_drone';
    case 'heretic':
      return 'foundry_smelter';
    case 'enforcer':
      return 'slag_brute';
    case 'standin':
    case 'understudy':
      return species.tier === 'heavy' || species.tier === 'elite' ? 'slag_brute' : 'foundry_smelter';
  }
}
