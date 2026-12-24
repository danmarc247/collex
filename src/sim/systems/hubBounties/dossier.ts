/** The threat dossier of a wing: active rare affixes and the boss. */

import { createRng, deriveSeed } from '../../core';
import type { EnemyAffixId } from '../../enemies';
import { capTierForLevel, type RarityStatus, rarityStatusFor } from '../../items';
import { getWingDeploymentOptions, type Sector1DeploymentOption } from './deployment';
import { type RareAffixIntel, SECTOR1_RARE_AFFIXES } from './enemyTraits';
import { type CapstoneBossSummary, SECTOR1_CAPSTONE_BOSS } from './threats.data';
import type { HubBountiesState } from './types';
import type { Sector1WingIndex } from './wings.data';

export interface ThreatDossierInput {
  /** The character's level; it alone decides which rarities are named. */
  readonly level?: number;
  readonly sectorsCleared?: number;
  readonly sector1BossDefeated?: boolean;
  readonly activeAffixIds?: readonly EnemyAffixId[];
  readonly activeAffixCount?: number;
}

export interface Sector1ThreatDossier {
  readonly sectorId: 'corroded_noir';
  readonly sectorLabel: string;
  readonly seed: number;
  readonly runCount: number;
  readonly activeRareAffixes: readonly RareAffixIntel[];
  readonly allRareAffixes: readonly RareAffixIntel[];
  readonly capstoneBoss: CapstoneBossSummary & { readonly defeated: boolean };
  readonly rarityStatus: RarityStatus;
  readonly deployment: {
    readonly highestUnlockedWing: Sector1WingIndex;
    readonly selectedDeployWing: Sector1WingIndex;
    readonly options: readonly Sector1DeploymentOption[];
  };
}

/**
 * The traits a shift's dossier explains: `count` of those Sector I has, fixed per seed and run.
 */
export function selectActiveSector1RareAffixes(seed: number, runCount: number, count = 3): RareAffixIntel[] {
  const clampedCount = Math.max(1, Math.min(SECTOR1_RARE_AFFIXES.length, Math.floor(count)));
  const rng = createRng(deriveSeed(seed | 0, `sector1-rare-affixes:${Math.max(0, Math.floor(runCount))}`));
  const pool = [...SECTOR1_RARE_AFFIXES];
  rng.shuffle(pool);
  return pool.slice(0, clampedCount);
}

/**
 * Builds the Sector 01 Threat Dossier payload consumed by the Outpost-04 Dispatch & Bounty HUD.
 */
export function buildSector1ThreatDossier(
  state: HubBountiesState,
  input: ThreatDossierInput = {},
): Sector1ThreatDossier {
  const named = input.activeAffixIds;
  const activeRareAffixes = named
    ? SECTOR1_RARE_AFFIXES.filter((trait) => named.includes(trait.id))
    : selectActiveSector1RareAffixes(state.seed, state.runCount, input.activeAffixCount ?? 3);

  const level = input.level ?? 1;
  const defeated = Boolean(input.sector1BossDefeated) || (input.sectorsCleared ?? 0) >= 1;

  return {
    sectorId: 'corroded_noir',
    sectorLabel: 'SECTOR 01 // CORRODED NOIR',
    seed: state.seed,
    runCount: state.runCount,
    activeRareAffixes,
    allRareAffixes: SECTOR1_RARE_AFFIXES,
    capstoneBoss: {
      ...SECTOR1_CAPSTONE_BOSS,
      guaranteedRewardTier: capTierForLevel(SECTOR1_CAPSTONE_BOSS.guaranteedRewardTier, level),
      defeated,
    },
    rarityStatus: rarityStatusFor(level),
    deployment: {
      highestUnlockedWing: state.highestUnlockedWing,
      selectedDeployWing: state.selectedDeployWing,
      options: getWingDeploymentOptions(state),
    },
  };
}
