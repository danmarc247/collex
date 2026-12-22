/** Sector II: lookup of the death effect of an enemy. */

import type { EnemyKind } from '../../level';
import type { EnemyAffixCategory } from '../../systems/enemyAffixes';
import type { Act2EnemyKind } from '../act2FoundryRoster';
import {
  SECTOR2_DEATH_CHOREOGRAPHY,
  type Sector2BossDeathArchetype,
  type Sector2FloorResiduePaint,
  type Sector2RareDeathVariant,
} from './deathChoreography.data';
import type { Sector2ZoneId } from './zones.data';

export interface Sector2ResolvedDeathChoreography {
  readonly category: EnemyAffixCategory;
  readonly bossArchetype: Sector2BossDeathArchetype | null;
  readonly rareVariant: Sector2RareDeathVariant | null;
  readonly durationSeconds: number;
  readonly foamDissolveSteps: number;
  readonly residuePaint: Sector2FloorResiduePaint;
  readonly foleyPrefix: string;
}

export function resolveSector2DeathChoreography(input: {
  readonly category: EnemyAffixCategory;
  readonly zoneId: Sector2ZoneId;
  readonly foundryArchetype?: Act2EnemyKind;
  readonly baseKind?: EnemyKind;
}): Sector2ResolvedDeathChoreography {
  const residuePaint = SECTOR2_DEATH_CHOREOGRAPHY.commonResiduePaintByZone[input.zoneId];

  if (input.category === 'boss') {
    return {
      category: 'boss',
      bossArchetype: SECTOR2_DEATH_CHOREOGRAPHY.bossArchetype,
      rareVariant: null,
      durationSeconds: SECTOR2_DEATH_CHOREOGRAPHY.bossDurationSeconds,
      foamDissolveSteps: SECTOR2_DEATH_CHOREOGRAPHY.commonDissolveFoamSteps,
      residuePaint,
      foleyPrefix: SECTOR2_DEATH_CHOREOGRAPHY.bossFoleyPrefix,
    };
  }

  if (input.category === 'rare') {
    const rareVariant: Sector2RareDeathVariant = input.foundryArchetype
      ? SECTOR2_DEATH_CHOREOGRAPHY.rareVariantByFoundryArchetype[input.foundryArchetype]
      : input.baseKind && input.baseKind !== 'understudy'
        ? SECTOR2_DEATH_CHOREOGRAPHY.rareVariantByBaseKind[input.baseKind]
        : 'thermal_slag_meltdown';

    return {
      category: 'rare',
      bossArchetype: null,
      rareVariant,
      durationSeconds: SECTOR2_DEATH_CHOREOGRAPHY.rareDurationSeconds[rareVariant],
      foamDissolveSteps: SECTOR2_DEATH_CHOREOGRAPHY.commonDissolveFoamSteps,
      residuePaint,
      foleyPrefix: `rare_death_${rareVariant}`,
    };
  }

  return {
    category: 'common',
    bossArchetype: null,
    rareVariant: null,
    durationSeconds: 0.35,
    foamDissolveSteps: SECTOR2_DEATH_CHOREOGRAPHY.commonDissolveFoamSteps,
    residuePaint,
    foleyPrefix: 'common_dissolve_foam',
  };
}
