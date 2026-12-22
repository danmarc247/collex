/** Rare affixes and the boss of Sector I, as the threat dossier shows them. */
import type { Tier } from '../../items';
import type { Sector1WingIndex } from './wings.data';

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
  readonly bossId: 'vulc9_slag_construct';
  readonly archetype: 'ochre_sovereign';
  readonly title: string;
  readonly subtitle: string;
  readonly silhouetteId: 'vulc9_slag_construct';
  readonly arenaWing: Sector1WingIndex;
  readonly arenaName: string;
  readonly baseHp: number;
  readonly introWindupSteps: number;
  readonly staggerWindowSteps: number;
  readonly staggerDamageMultiplier: number;
  readonly guaranteedRewardTier: Tier;
  readonly phaseWarnings: readonly BossPhaseWarning[];
  readonly tacticalNote: string;
}

export const SECTOR1_CAPSTONE_BOSS: CapstoneBossSummary = {
  bossId: 'vulc9_slag_construct',
  archetype: 'ochre_sovereign',
  title: 'VULC-9 SLAG CONSTRUCT',
  subtitle: 'SECTOR 01 CAPSTONE // OCHRE SOVEREIGN CLASS',
  silhouetteId: 'vulc9_slag_construct',
  arenaWing: 5,
  arenaName: 'Boss Vault',
  baseHp: 1000,
  introWindupSteps: 120,
  staggerWindowSteps: 180,
  staggerDamageMultiplier: 1.5,
  guaranteedRewardTier: 3,
  phaseWarnings: [
    {
      phase: 1,
      hpRange: '100% - 65% HP',
      title: 'Slag Slam Choreography',
      warning: '60-step heavy slam telegraphs. Parry or dodge through impact to build stagger gauge.',
    },
    {
      phase: 2,
      hpRange: '65% - 30% HP',
      title: 'Thermal Floor Zones & Arc Barrages',
      warning: 'Ignites arena slag zones and sweeps arc volleys across mid-range lanes.',
    },
    {
      phase: 3,
      hpRange: '< 30% HP',
      title: 'Enraged Overdrive & Add Wave',
      warning: 'Attack cadence accelerates by 30% and 3 slag add units deploy into the vault.',
    },
  ],
  tacticalNote:
    'Fill the stagger gauge by parrying or dodging heavy slams to trigger a 180-step 1.5x vulnerability phase.',
} as const;
