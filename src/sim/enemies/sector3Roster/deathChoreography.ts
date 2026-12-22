/** Sector III: lookup of the death effect of an enemy. */

import type { EnemyKind } from '../../level';
import type { EnemyAffixCategory } from '../../systems/enemyAffixes';
import type { Act3EnemyKind } from '../act3GalleryRoster';
import {
  SECTOR3_DEATH_CHOREOGRAPHY,
  type Sector3BossDeathArchetype,
  type Sector3FloorResiduePaint,
  type Sector3RareDeathVariant,
} from './deathChoreography.data';
import type { Sector3ZoneId } from './zones.data';

export interface Sector3ResolvedDeathChoreography {
  readonly category: EnemyAffixCategory;
  readonly bossArchetype: Sector3BossDeathArchetype | null;
  readonly rareVariant: Sector3RareDeathVariant | null;
  readonly durationSeconds: number;
  readonly foamDissolveSteps: number;
  readonly residuePaint: Sector3FloorResiduePaint;
  readonly foleyPrefix: string;
}

export function resolveSector3DeathChoreography(input: {
  readonly category: EnemyAffixCategory;
  readonly zoneId: Sector3ZoneId;
  readonly galleryArchetype?: Act3EnemyKind;
  readonly baseKind?: EnemyKind;
}): Sector3ResolvedDeathChoreography {
  const residuePaint = SECTOR3_DEATH_CHOREOGRAPHY.commonResiduePaintByZone[input.zoneId];

  if (input.category === 'boss') {
    return {
      category: 'boss',
      bossArchetype: SECTOR3_DEATH_CHOREOGRAPHY.bossArchetype,
      rareVariant: null,
      durationSeconds: SECTOR3_DEATH_CHOREOGRAPHY.bossDurationSeconds,
      foamDissolveSteps: SECTOR3_DEATH_CHOREOGRAPHY.commonDissolveFoamSteps,
      residuePaint,
      foleyPrefix: SECTOR3_DEATH_CHOREOGRAPHY.bossFoleyPrefix,
    };
  }

  if (input.category === 'rare') {
    const rareVariant: Sector3RareDeathVariant = input.galleryArchetype
      ? SECTOR3_DEATH_CHOREOGRAPHY.rareVariantByGalleryArchetype[input.galleryArchetype]
      : input.baseKind && input.baseKind !== 'understudy'
        ? SECTOR3_DEATH_CHOREOGRAPHY.rareVariantByBaseKind[input.baseKind]
        : 'prism_refraction_shatter';

    return {
      category: 'rare',
      bossArchetype: null,
      rareVariant,
      durationSeconds: SECTOR3_DEATH_CHOREOGRAPHY.rareDurationSeconds[rareVariant],
      foamDissolveSteps: SECTOR3_DEATH_CHOREOGRAPHY.commonDissolveFoamSteps,
      residuePaint,
      foleyPrefix: `rare_death_${rareVariant}`,
    };
  }

  return {
    category: 'common',
    bossArchetype: null,
    rareVariant: null,
    durationSeconds: 0.35,
    foamDissolveSteps: SECTOR3_DEATH_CHOREOGRAPHY.commonDissolveFoamSteps,
    residuePaint,
    foleyPrefix: 'common_dissolve_foam',
  };
}
