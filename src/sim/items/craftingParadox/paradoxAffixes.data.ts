/** Paradox affixes: upside, downside and the slots they appear on. */

import type { ItemSlot, StatKey, WeaponClass } from '../types';
import type { DoubleEdgedTradeoff } from './schemas';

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
    minFriction: 1,
    doubleEdged: {
      downsideStat: 'damageTakenPct',
      downsideValue: 18,
      downsideSummary: '+18% damage taken',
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
    minFriction: 15,
    doubleEdged: {
      downsideStat: 'energyRegenPct',
      downsideValue: -18,
      downsideSummary: '-18% energy regeneration',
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
    minFriction: 1,
    doubleEdged: {
      downsideStat: 'armor',
      downsideValue: -12,
      downsideSummary: '-12 flat Armor',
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
    minFriction: 20,
    doubleEdged: {
      downsideStat: 'selfDamagePctOnCrit',
      downsideValue: 2,
      downsideSummary: 'crits cost 2% of their damage as Retention',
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
    minFriction: 35,
    doubleEdged: {
      downsideStat: 'retention',
      downsideValue: -25,
      downsideSummary: '-25 max Retention',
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
    minFriction: 10,
    doubleEdged: {
      downsideStat: 'moveSpeedPct',
      downsideValue: -8,
      downsideSummary: '-8% Move Speed',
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
    minFriction: 50,
    doubleEdged: {
      downsideStat: 'armor',
      downsideValue: -16,
      downsideSummary: '-16 flat Armor',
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
    minFriction: 40,
    doubleEdged: {
      downsideStat: 'moveSpeedPct',
      downsideValue: -10,
      downsideSummary: '-10% Move Speed',
    },
  },
];

export const PARADOX_AFFIX_BY_ID: ReadonlyMap<string, ParadoxAffixSpec> = new Map(
  PARADOX_AFFIX_CATALOG.map((spec) => [spec.id, spec]),
);
