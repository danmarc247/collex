/** Rare affixes and the boss of Sector I, as the threat dossier shows them. */
import { BOSS_PHASE_THRESHOLDS } from '../../ai/bossChoreography';
import type { Tier } from '../../items';
import { SECTOR1_ZONE_BOSS_SPECS } from '../bossChoreography/specs';

export const SECTOR1_RARE_AFFIX_IDS = [
  'thermal_slag',
  'arc_charged',
  'corrosive_leak',
  'armored_carapace',
  'pack_commander',
] as const;
export type Sector1RareAffixId = (typeof SECTOR1_RARE_AFFIX_IDS)[number];

export interface RareAffixIntel {
  readonly id: Sector1RareAffixId;
  readonly name: string;
  readonly threatTag: string;
  readonly summary: string;
  readonly countermeasure: string;
  readonly hpMultiplier: number;
  readonly damageMultiplier: number;
  readonly radiusMultiplier: number;
}

export const SECTOR1_RARE_AFFIXES: readonly RareAffixIntel[] = [
  {
    id: 'thermal_slag',
    name: 'Thermal Slag',
    threatTag: 'BURN // AREA HAZARD',
    summary: 'Leaves superheated slag pools every 60 ticks and applies thermal burn on proximity or hit.',
    countermeasure: 'Kite out of glowing slag trails and clear burn stacks before closing distance.',
    hpMultiplier: 2.6,
    damageMultiplier: 1.4,
    radiusMultiplier: 1.2,
  },
  {
    id: 'arc_charged',
    name: 'Arc-Charged',
    threatTag: 'SHOCK // CHAIN BOLT',
    summary: 'Discharges periodic chain lightning bolts against up to 3 nearby targets, inflicting Shock.',
    countermeasure: 'Maintain spacing from pack mates during discharge windows and burst between cycles.',
    hpMultiplier: 2.6,
    damageMultiplier: 1.4,
    radiusMultiplier: 1.2,
  },
  {
    id: 'corrosive_leak',
    name: 'Corrosive Leak',
    threatTag: 'ACID // ARMOR SHRED',
    summary: 'Ruptures acid pools upon taking 50+ damage, reducing player armor by 30% inside the spill.',
    countermeasure: 'Reposition immediately after heavy strikes to avoid fighting inside corrosive puddles.',
    hpMultiplier: 2.6,
    damageMultiplier: 1.4,
    radiusMultiplier: 1.2,
  },
  {
    id: 'armored_carapace',
    name: 'Armored Carapace',
    threatTag: 'DEFLECT // FRONTAL',
    summary: 'Reduces frontal projectile damage by 75% and deflects straight-on ballistic rounds.',
    countermeasure: 'Flank behind the forward arc via dodge-roll or deploy wide melee sweeps.',
    hpMultiplier: 2.6,
    damageMultiplier: 1.4,
    radiusMultiplier: 1.2,
  },
  {
    id: 'pack_commander',
    name: 'Pack Commander',
    threatTag: 'AURA // SQUAD RALLY',
    summary: 'Grants nearby minions within 8m +25% attack speed and +30% movement speed.',
    countermeasure: 'Focus down the Pack Commander first or isolate escorts outside the 8m command aura.',
    hpMultiplier: 2.6,
    damageMultiplier: 1.4,
    radiusMultiplier: 1.2,
  },
] as const;

export const RARE_AFFIX_BY_ID: Readonly<Record<Sector1RareAffixId, RareAffixIntel>> = {
  thermal_slag: SECTOR1_RARE_AFFIXES[0] as RareAffixIntel,
  arc_charged: SECTOR1_RARE_AFFIXES[1] as RareAffixIntel,
  corrosive_leak: SECTOR1_RARE_AFFIXES[2] as RareAffixIntel,
  armored_carapace: SECTOR1_RARE_AFFIXES[3] as RareAffixIntel,
  pack_commander: SECTOR1_RARE_AFFIXES[4] as RareAffixIntel,
};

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
