/** Sector II: archetype and size tier of an enemy. */

import type { EnemyAffixCategory } from '../../systems/enemyAffixes';
import type { EnemyLevelRole } from '../../systems/enemyLevelScaling';
import type { Act2EnemyKind } from '../act2FoundryRoster';
import type { ScaleTier, SpeciesSpec } from '../ecology';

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

export function scaleTierToLevelRole(tier: ScaleTier): EnemyLevelRole {
  switch (tier) {
    case 'swarm':
      return 'swarm';
    case 'core':
      return 'core';
    case 'heavy':
      return 'heavy';
    case 'elite':
      return 'elite';
    case 'boss':
      return 'boss';
  }
}

export function scaleTierToAffixCategory(tier: ScaleTier): EnemyAffixCategory {
  if (tier === 'boss') return 'boss';
  if (tier === 'elite') return 'rare';
  return 'common';
}
