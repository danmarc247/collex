/** The enemy traits and the last boss of Sector I, as the threat dossier shows them. */
import { BOSS_PHASE_THRESHOLDS } from '../../ai/bossChoreography';
import type { Tier } from '../../items';
import { SECTOR1_ZONE_BOSS_SPECS } from '../bossChoreography/specs';

export interface BossPhaseWarning {
  readonly phase: 1 | 2 | 3;
  readonly hpRange: string;
  readonly title: string;
  readonly warning: string;
}

export interface CapstoneBossSummary {
  readonly zoneId: 'cyanotype_vault';
  readonly title: string;
  readonly subtitle: string;
  readonly arenaName: string;
  readonly guaranteedRewardTier: Tier;
  readonly phaseWarnings: readonly BossPhaseWarning[];
  readonly tacticalNote: string;
}

const PHASE_2 = Math.round(BOSS_PHASE_THRESHOLDS.phase2MaxRatio * 100);
const PHASE_3 = Math.round(BOSS_PHASE_THRESHOLDS.phase3MaxRatio * 100);

/** The boss of the last Zone of Sector I. Name, limits and attacks are those of the live fight. */
export const SECTOR1_CAPSTONE_BOSS: CapstoneBossSummary = {
  zoneId: 'cyanotype_vault',
  title: SECTOR1_ZONE_BOSS_SPECS.cyanotype_vault.bossName,
  subtitle: 'LAST BOSS OF SECTOR 01',
  arenaName: 'Cyanotype Vault',
  guaranteedRewardTier: 3,
  phaseWarnings: [
    {
      phase: 1,
      hpRange: `100% - ${PHASE_2}% HP`,
      title: 'Fissures and Sweeps',
      warning: 'Cracks run through the floor in lines. A wide sweep hits everything in front of it.',
    },
    {
      phase: 2,
      hpRange: `${PHASE_2}% - ${PHASE_3}% HP`,
      title: 'Rings',
      warning: 'It attacks faster, hits harder and adds rings that spread around it.',
    },
    {
      phase: 3,
      hpRange: `${PHASE_3}% HP and below`,
      title: 'Lance',
      warning: 'It is at its fastest and adds a long, narrow beam aimed at you.',
    },
  ],
  tacticalNote: `At ${PHASE_2}% and ${PHASE_3}% health it cannot be hurt for a moment and pushes you away. Fill its stagger gauge to interrupt it.`,
};
