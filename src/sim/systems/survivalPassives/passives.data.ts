/** The survival passives: ids, names, values and how each is unlocked. */
import type { Stats } from '../../items';

export const SURVIVAL_PASSIVE_IDS = [
  'emergency_capacitor',
  'reactive_carapace',
  'kinetic_siphon',
  'thermal_grounding',
  'evade_phase',
  'adrenaline_surge',
  'auto_stim_injector',
  'reinforced_bulkhead',
] as const;

export type SurvivalPassiveId = (typeof SURVIVAL_PASSIVE_IDS)[number];

export type PassiveUnlockSource = 'item' | 'rig' | 'level' | 'debug';

export interface PassiveDefBase {
  readonly id: SurvivalPassiveId;
  readonly code: string;
  readonly name: string;
  readonly unlockLevel: number | null;
  readonly cooldownSteps: number;
  readonly staticStats: Readonly<Stats>;
  readonly [key: string]: unknown;
}

export const PASSIVE_DEFS = {
  emergency_capacitor: {
    id: 'emergency_capacitor',
    code: 'CAP',
    name: 'Emergency Capacitor',
    unlockLevel: 18,
    cooldownSteps: 2700,
    hpFloorPct: 0.15,
    shieldDurationSteps: 120,
    shieldMaxPct: 0.5,
    minShieldAmount: 25,
    staticStats: { retention: 12 } as Readonly<Stats>,
  },
  reactive_carapace: {
    id: 'reactive_carapace',
    code: 'CAR',
    name: 'Reactive Carapace',
    unlockLevel: 7,
    cooldownSteps: 0,
    durationSteps: 240,
    maxStacks: 5,
    drPerStack: 0.07,
    maxDr: 0.35,
    armorPerStack: 8,
    staticStats: { armor: 6 } as Readonly<Stats>,
  },
  kinetic_siphon: {
    id: 'kinetic_siphon',
    code: 'SIP',
    name: 'Kinetic Siphon',
    unlockLevel: 5,
    cooldownSteps: 0,
    critHpRestore: 3,
    critShieldRestore: 6,
    killHpRestore: 6,
    killShieldRestore: 12,
    shieldCapBase: 50,
    shieldCapPct: 0.4,
    shieldDurationSteps: 300,
    staticStats: { leechPct: 2 } as Readonly<Stats>,
  },
  thermal_grounding: {
    id: 'thermal_grounding',
    code: 'GND',
    name: 'Thermal Grounding',
    unlockLevel: 9,
    cooldownSteps: 0,
    buildupMult: 0.7,
    dotMult: 0.75,
    staticStats: { armor: 4, retention: 6 } as Readonly<Stats>,
  },
  evade_phase: {
    id: 'evade_phase',
    code: 'EVD',
    name: 'Evade Phase',
    unlockLevel: 11,
    cooldownSteps: 0,
    windowSteps: 90,
    damageReduction: 0.3,
    deflectCharges: 1,
    staticStats: { dodgeDistancePct: 6 } as Readonly<Stats>,
  },
  adrenaline_surge: {
    id: 'adrenaline_surge',
    code: 'ADR',
    name: 'Adrenaline Surge',
    unlockLevel: 13,
    cooldownSteps: 0,
    hpThresholdPct: 0.35,
    moveSpeedBonusPct: 25,
    energyRegenBonusPct: 40,
    energyRegenMult: 1.4,
    dodgeCooldownRateMult: 1.5,
    staticStats: { caffeine: 10 } as Readonly<Stats>,
  },
  auto_stim_injector: {
    id: 'auto_stim_injector',
    code: 'STM',
    name: 'Auto-Stim Injector',
    unlockLevel: 15,
    cooldownSteps: 600,
    hpThresholdPct: 0.2,
    staticStats: { retention: 8 } as Readonly<Stats>,
  },
  reinforced_bulkhead: {
    id: 'reinforced_bulkhead',
    code: 'BLK',
    name: 'Reinforced Bulkhead',
    unlockLevel: 3,
    cooldownSteps: 0,
    stillThresholdSteps: 15,
    coverRange: 1.25,
    overShieldMaxBase: 30,
    overShieldMaxPct: 0.3,
    regenPerStep: 0.5,
    decayPerStep: 0.15,
    decayGraceSteps: 90,
    staticStats: { armor: 8 } as Readonly<Stats>,
  },
} as const satisfies Record<SurvivalPassiveId, PassiveDefBase>;
