/** Paradox affixes: upside, downside and the slots they appear on. */

import type { ItemSlot, StatKey, WeaponClass } from '../types';
import type { CapBreakKind, DoubleEdgedTradeoff } from './schemas';

const ARMOR_SLOTS: readonly ItemSlot[] = ['head', 'chest', 'gloves', 'boots', 'lanyard'];
const ALL_SLOTS: readonly ItemSlot[] = ['weapon', ...ARMOR_SLOTS];

export interface ParadoxAffixSpec {
  readonly id: string;
  readonly name: string;
  readonly stat: StatKey;
  readonly kinds: readonly ItemSlot[];
  readonly classes?: readonly WeaponClass[];
  readonly min: number;
  readonly max: number;
  readonly perLevel: number;
  readonly breaksCap: CapBreakKind | null;
  readonly minFriction: number;
  readonly doubleEdged: DoubleEdgedTradeoff;
}

export const PARADOX_AFFIX_CATALOG: readonly ParadoxAffixSpec[] = [
  {
    id: 'overcapped_singularity',
    name: 'Overcapped Singularity',
    stat: 'critPct',
    kinds: ['weapon', 'head', 'gloves'],
    min: 55,
    max: 72,
    perLevel: 0.02,
    breaksCap: 'critPct',
    minFriction: 1,
    doubleEdged: {
      upsideSummary: 'Breaks the 100% Crit Chance cap for cascading overcrits',
      downsideStat: 'damageTakenPct',
      downsideValue: 18,
      downsideSummary: '+18% damage taken while Paradox resonance is active',
    },
  },
  {
    id: 'temporal_breach',
    name: 'Temporal Breach',
    stat: 'cooldownPct',
    kinds: ['lanyard', 'boots', 'head'],
    min: 22,
    max: 32,
    perLevel: 0.02,
    breaksCap: 'cooldownPct',
    minFriction: 15,
    doubleEdged: {
      upsideSummary: 'Bypasses the 60% dodge cooldown cap up to 85%',
      downsideStat: 'energyRegenPct',
      downsideValue: -18,
      downsideSummary: '-18% energy regeneration while Paradox resonance is active',
    },
  },
  {
    id: 'unbounded_impact',
    name: 'Unbounded Impact',
    stat: 'critDamagePct',
    kinds: ['weapon', 'head', 'gloves'],
    min: 35,
    max: 55,
    perLevel: 0.03,
    breaksCap: null,
    minFriction: 1,
    doubleEdged: {
      upsideSummary: 'Extreme critical multiplier surge',
      downsideStat: 'armor',
      downsideValue: -12,
      downsideSummary: '-12 flat Armor while Paradox resonance is active',
    },
  },
  {
    id: 'redacted_velocity',
    name: 'Redacted Velocity',
    stat: 'attackSpeedPct',
    kinds: ['weapon', 'gloves'],
    min: 18,
    max: 28,
    perLevel: 0.02,
    breaksCap: null,
    minFriction: 20,
    doubleEdged: {
      upsideSummary: 'Extreme attack cadence compression',
      downsideStat: 'selfDamagePctOnCrit',
      downsideValue: 2,
      downsideSummary: 'Crits recoil for 2% of hit damage',
    },
  },
  {
    id: 'entropy_surge',
    name: 'Entropy Surge',
    stat: 'damagePct',
    kinds: ['weapon'],
    min: 24,
    max: 36,
    perLevel: 0.03,
    breaksCap: null,
    minFriction: 35,
    doubleEdged: {
      upsideSummary: 'Massive raw weapon amplification',
      downsideStat: 'retention',
      downsideValue: -25,
      downsideSummary: '-25 max Audience Retention while Paradox resonance is active',
    },
  },
  {
    id: 'ruptured_horizon',
    name: 'Ruptured Horizon',
    stat: 'splatterPct',
    kinds: ['weapon', 'gloves'],
    min: 45,
    max: 70,
    perLevel: 0.03,
    breaksCap: null,
    minFriction: 10,
    doubleEdged: {
      upsideSummary: 'Colossal paint splatter expansion',
      downsideStat: 'moveSpeedPct',
      downsideValue: -8,
      downsideSummary: '-8% Move Speed while Paradox resonance is active',
    },
  },
  {
    id: 'bleedthrough_leech',
    name: 'Bleedthrough Leech',
    stat: 'leechPct',
    kinds: ALL_SLOTS,
    min: 4,
    max: 7,
    perLevel: 0.02,
    breaksCap: null,
    minFriction: 50,
    doubleEdged: {
      upsideSummary: 'High-friction Retention siphon on every hit',
      downsideStat: 'armor',
      downsideValue: -16,
      downsideSummary: '-16 flat Armor while Paradox resonance is active',
    },
  },
  {
    id: 'redacted_plating',
    name: 'Redacted Plating',
    stat: 'armor',
    kinds: ARMOR_SLOTS,
    min: 10,
    max: 16,
    perLevel: 0.15,
    breaksCap: 'resistPct',
    minFriction: 40,
    doubleEdged: {
      upsideSummary: 'Hardened anomaly plating that raises resistance cap to 90%',
      downsideStat: 'moveSpeedPct',
      downsideValue: -10,
      downsideSummary: '-10% Move Speed while Paradox resonance is active',
    },
  },
];

export const PARADOX_AFFIX_BY_ID: ReadonlyMap<string, ParadoxAffixSpec> = new Map(
  PARADOX_AFFIX_CATALOG.map((spec) => [spec.id, spec]),
);
