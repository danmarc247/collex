/** What the size tier of a species means for its level and its affixes, the same in Sectors II and III. */

import type { EnemyAffixCategory } from '../systems/enemyAffixes';
import type { EnemyLevelRole } from '../systems/enemyLevelScaling';
import type { ScaleTier } from './ecology';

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
