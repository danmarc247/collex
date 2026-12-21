/**
 * Pure simulation rules for Rig Frame Lens + Cue socketing, pair synergy resolution,
 * Rig Calibration defense curves, Dubbing affix rerolls, and Tier 6 Unredacted Paradox
 * affix generation and friction-gated double-edged modifiers.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock timers, zero ambient RNG.
 */

import { z } from 'zod';
import { linear } from '../curves';
import type { Rng } from '../rng';
import { PLAYER } from '../tuning';
import { type AffixDef, affixPool } from './affixes';
import { GEM_BY_ID } from './bases';
import { type GenOptions, generateItem, rerollAffix } from './generate';
import { addItem, findOwned, removeItem } from './inventory';
import { recomputeValue } from './stats';
import { clampLevel, levelScale, MAX_CALIBRATION, PARADOX_COUNT, PARADOX_FACTOR } from './tuning';
import {
  type Affix,
  type Currencies,
  INVENTORY_CAPACITY,
  type InventoryState,
  ITEM_SLOTS,
  type Item,
  type ItemSlot,
  STAT_KEYS,
  type StatKey,
  type Stats,
  type WeaponClass,
} from './types';

/* ---------- Constants & Zod Schemas ---------- */

export const LENS_EFFECT_IDS = [
  'sodium_overdrive',
  'chromatic_shearing',
  'industrial_cyan',
  'monochrome_bleach',
] as const;
export type LensEffectId = (typeof LENS_EFFECT_IDS)[number];

export const CUE_EFFECT_IDS = ['missed_mark', 'budget_cut', 'second_take', 'cut_to_black'] as const;
export type CueEffectId = (typeof CUE_EFFECT_IDS)[number];

export const SOCKET_SLOT_KINDS = ['lens', 'cue'] as const;
export type SocketSlotKind = (typeof SOCKET_SLOT_KINDS)[number];

export const NORMAL_CRIT_CHANCE_CAP_PCT = 100;
export const PARADOX_CRIT_CHANCE_CAP_PCT = 300;
export const NORMAL_COOLDOWN_CAP_PCT = 60;
export const PARADOX_COOLDOWN_CAP_PCT = 85;
export const NORMAL_RESIST_CAP_PCT = 75;
export const PARADOX_RESIST_CAP_PCT = 90;

export const RIG_CALIBRATION_ARMOR_PER_LEVEL = 10;
export const RIG_CALIBRATION_SHIELD_PER_LEVEL = 20;

export const LensEffectSchema: z.ZodType<LensEffectId> = z.enum(LENS_EFFECT_IDS);
export const CueEffectSchema: z.ZodType<CueEffectId> = z.enum(CUE_EFFECT_IDS);
export const SocketSlotKindSchema: z.ZodType<SocketSlotKind> = z.enum(SOCKET_SLOT_KINDS);

export const SocketCostSchema = z.object({
  scrip: z.number().int().min(0),
  tape: z.number().int().min(0),
  redactions: z.number().int().min(0),
});
export type SocketCost = z.infer<typeof SocketCostSchema>;

export const CraftingConsumablesSchema = z.object({
  dubbing: z.number().int().min(0),
});
export type CraftingConsumables = z.infer<typeof CraftingConsumablesSchema>;

export type CapBreakKind = 'critPct' | 'cooldownPct' | 'resistPct';
export const CapBreakKindSchema: z.ZodType<CapBreakKind> = z.enum(['critPct', 'cooldownPct', 'resistPct']);

export type ParadoxDownsideStat =
  'armor' | 'retention' | 'moveSpeedPct' | 'energyRegenPct' | 'damageTakenPct' | 'selfDamagePctOnCrit';

export const ParadoxDownsideStatSchema: z.ZodType<ParadoxDownsideStat> = z.enum([
  'armor',
  'retention',
  'moveSpeedPct',
  'energyRegenPct',
  'damageTakenPct',
  'selfDamagePctOnCrit',
]);

export const DoubleEdgedTradeoffSchema = z.object({
  upsideSummary: z.string().min(1),
  downsideStat: ParadoxDownsideStatSchema,
  downsideValue: z.number().finite(),
  downsideSummary: z.string().min(1),
});
export type DoubleEdgedTradeoff = z.infer<typeof DoubleEdgedTradeoffSchema>;

export const ParadoxAffixSpecSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  stat: z.enum(STAT_KEYS),
  kinds: z.array(z.enum(ITEM_SLOTS)).min(1),
  min: z.number().finite(),
  max: z.number().finite(),
  perLevel: z.number().finite().min(0),
  breaksCap: CapBreakKindSchema.nullable(),
  minFriction: z.number().min(1).max(100),
  doubleEdged: DoubleEdgedTradeoffSchema,
});

/* ---------- Deterministic Fixed-Point Rounding ---------- */

/** Rounds a number to `decimals` places deterministically to prevent binary float drift. */
export function roundFixed(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const scale = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * scale) / scale;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function clampFriction(friction: number): number {
  if (!Number.isFinite(friction) || friction <= 0) return 0;
  return Math.min(100, friction);
}

function isGearSlot(kind: string): kind is ItemSlot {
  return (ITEM_SLOTS as readonly string[]).includes(kind);
}

/* ---------- Lens Gem & Cue Core Modifier Profiles ---------- */

export interface LensModifierProfile {
  readonly effect: LensEffectId;
  readonly attackSpeedPct: number;
  readonly thermalConversionPct: number;
  readonly critDamagePct: number;
  readonly moveSpeedPct: number;
  readonly compliancePct: number;
  readonly multiHitCount: number;
  readonly multiHitDamageSharePct: number;
}

export interface CueModifierProfile {
  readonly effect: CueEffectId;
  readonly critDamagePct: number;
  readonly energyRegenPct: number;
  readonly dodgeCooldownPct: number;
  readonly resourceDrainOnMiss: number;
  readonly fragilityBonusPct: number;
}

export const LENS_MODIFIER_PROFILES: Readonly<Record<LensEffectId, LensModifierProfile>> = {
  sodium_overdrive: {
    effect: 'sodium_overdrive',
    attackSpeedPct: 15,
    thermalConversionPct: 25,
    critDamagePct: 0,
    moveSpeedPct: 0,
    compliancePct: 0,
    multiHitCount: 1,
    multiHitDamageSharePct: 100,
  },
  chromatic_shearing: {
    effect: 'chromatic_shearing',
    attackSpeedPct: 5,
    thermalConversionPct: 0,
    critDamagePct: 20,
    moveSpeedPct: 0,
    compliancePct: 0,
    multiHitCount: 3,
    multiHitDamageSharePct: 40,
  },
  industrial_cyan: {
    effect: 'industrial_cyan',
    attackSpeedPct: 10,
    thermalConversionPct: 0,
    critDamagePct: 0,
    moveSpeedPct: 12,
    compliancePct: 0,
    multiHitCount: 1,
    multiHitDamageSharePct: 100,
  },
  monochrome_bleach: {
    effect: 'monochrome_bleach',
    attackSpeedPct: 0,
    thermalConversionPct: 0,
    critDamagePct: 30,
    moveSpeedPct: 0,
    compliancePct: 25,
    multiHitCount: 1,
    multiHitDamageSharePct: 100,
  },
};

export const CUE_MODIFIER_PROFILES: Readonly<Record<CueEffectId, CueModifierProfile>> = {
  missed_mark: {
    effect: 'missed_mark',
    critDamagePct: 25,
    energyRegenPct: -10,
    dodgeCooldownPct: 12,
    resourceDrainOnMiss: 4,
    fragilityBonusPct: 0,
  },
  budget_cut: {
    effect: 'budget_cut',
    critDamagePct: 45,
    energyRegenPct: -15,
    dodgeCooldownPct: 0,
    resourceDrainOnMiss: 0,
    fragilityBonusPct: 35,
  },
  second_take: {
    effect: 'second_take',
    critDamagePct: 35,
    energyRegenPct: -10,
    dodgeCooldownPct: 8,
    resourceDrainOnMiss: 0,
    fragilityBonusPct: 15,
  },
  cut_to_black: {
    effect: 'cut_to_black',
    critDamagePct: 120,
    energyRegenPct: -30,
    dodgeCooldownPct: 0,
    resourceDrainOnMiss: 8,
    fragilityBonusPct: 0,
  },
};

export function isLensEffectId(id: string): id is LensEffectId {
  return (LENS_EFFECT_IDS as readonly string[]).includes(id);
}

export function isCueEffectId(id: string): id is CueEffectId {
  return (CUE_EFFECT_IDS as readonly string[]).includes(id);
}

/** Extracts the canonical Lens effect id from a gem `Item` (from `effects` or `base`). */
export function resolveGemLensEffect(
  gem: Pick<Item, 'kind' | 'base' | 'effects'> | null,
): LensEffectId | null {
  if (gem?.kind !== 'lens') return null;
  for (const fx of gem.effects) {
    if (isLensEffectId(fx)) return fx;
  }
  const baseDef = GEM_BY_ID.get(gem.base);
  if (baseDef && isLensEffectId(baseDef.effect)) return baseDef.effect;
  return null;
}

/** Extracts the canonical Cue effect id from a gem `Item` (from `effects` or `base`). */
export function resolveGemCueEffect(gem: Pick<Item, 'kind' | 'base' | 'effects'> | null): CueEffectId | null {
  if (gem?.kind !== 'cue') return null;
  for (const fx of gem.effects) {
    if (isCueEffectId(fx)) return fx;
  }
  const baseDef = GEM_BY_ID.get(gem.base);
  if (baseDef && isCueEffectId(baseDef.effect)) return baseDef.effect;
  return null;
}

/* ---------- Lens + Cue Pair Synergy Resolution ---------- */

export type SynergyGrade = 'signature' | 'harmonic';

export interface SocketPairSynergyExtra {
  readonly thermalConversionPct: number;
  readonly energyRegenPct: number;
  readonly compliancePct: number;
  readonly overcritDamagePct: number;
}

export interface SocketPairSynergy {
  readonly id: string;
  readonly name: string;
  readonly lens: LensEffectId;
  readonly cue: CueEffectId;
  readonly grade: SynergyGrade;
  readonly stats: Readonly<Stats>;
  readonly extra: SocketPairSynergyExtra;
  readonly summary: string;
}

const makeSynergy = (
  id: string,
  name: string,
  lens: LensEffectId,
  cue: CueEffectId,
  grade: SynergyGrade,
  stats: Readonly<Stats>,
  extra: Partial<SocketPairSynergyExtra>,
  summary: string,
): SocketPairSynergy => ({
  id,
  name,
  lens,
  cue,
  grade,
  stats,
  extra: {
    thermalConversionPct: extra.thermalConversionPct ?? 0,
    energyRegenPct: extra.energyRegenPct ?? 0,
    compliancePct: extra.compliancePct ?? 0,
    overcritDamagePct: extra.overcritDamagePct ?? 0,
  },
  summary,
});

export const SOCKET_PAIR_SYNERGIES: readonly SocketPairSynergy[] = [
  // Sodium Overdrive pairs
  makeSynergy(
    'amber_freeze',
    'Amber Freeze',
    'sodium_overdrive',
    'missed_mark',
    'harmonic',
    { attackSpeedPct: 6, cooldownPct: 8, splatterPct: 12 },
    { thermalConversionPct: 10 },
    'Sodium smears chill dodge-struck targets longer and extend thermal splatter.',
  ),
  makeSynergy(
    'kiln_reduction',
    'Kiln Reduction',
    'sodium_overdrive',
    'budget_cut',
    'harmonic',
    { damagePct: 12, attackSpeedPct: 8, scripPct: 10 },
    { thermalConversionPct: 10 },
    'Fragile packs ignite under sodium floodlight, amplifying thermal burst and scrip yield.',
  ),
  makeSynergy(
    'hot_standin',
    'Hot Proxy Frame',
    'sodium_overdrive',
    'second_take',
    'harmonic',
    { splatterPct: 18, attackSpeedPct: 8, leechPct: 2 },
    { thermalConversionPct: 10 },
    'Second Take decoys detonate in amber paint that returns Retention on hit.',
  ),
  makeSynergy(
    'eclipse_burn',
    'Eclipse Burn',
    'sodium_overdrive',
    'cut_to_black',
    'signature',
    { critDamagePct: 35, attackSpeedPct: 10, splatterPct: 20 },
    { thermalConversionPct: 15, energyRegenPct: 10 },
    'Signature pair: amber crits superheat Cut to Black void tiles and offset energy drain.',
  ),

  // Chromatic Shearing pairs
  makeSynergy(
    'triple_feint',
    'Triple Feint',
    'chromatic_shearing',
    'missed_mark',
    'harmonic',
    { critPct: 6, cooldownPct: 10, dodgeDistancePct: 10 },
    {},
    'Three-hit shear ripples around your dodge shadow for faster evasion recovery.',
  ),
  makeSynergy(
    'razor_props',
    'Razor Props',
    'chromatic_shearing',
    'budget_cut',
    'harmonic',
    { damagePct: 14, critPct: 5, staggerPct: 15 },
    {},
    'Multi-hit shearing shatters fragile Budget Cut packs in a single volley.',
  ),
  makeSynergy(
    'double_exposure',
    'Double Exposure',
    'chromatic_shearing',
    'second_take',
    'signature',
    { attackSpeedPct: 12, critPct: 8, critDamagePct: 25 },
    { overcritDamagePct: 20 },
    'Signature pair: sheared attacks echo through Second Take decoys for cascading crits.',
  ),
  makeSynergy(
    'prism_void',
    'Prism Void',
    'chromatic_shearing',
    'cut_to_black',
    'harmonic',
    { critPct: 7, critDamagePct: 30, splatterPct: 15 },
    { overcritDamagePct: 15 },
    'Every third sheared strike deepens void crit multipliers.',
  ),

  // Industrial Cyan pairs
  makeSynergy(
    'cyan_ghost',
    'Cyan Ghost',
    'industrial_cyan',
    'missed_mark',
    'signature',
    { moveSpeedPct: 10, cooldownPct: 14, dodgeDistancePct: 15 },
    { energyRegenPct: 10 },
    'Signature pair: cyan slicks accelerate dodge cycling and freeze pursuing shadows.',
  ),
  makeSynergy(
    'assembly_line',
    'Assembly Line',
    'industrial_cyan',
    'budget_cut',
    'harmonic',
    { moveSpeedPct: 8, attackSpeedPct: 8, scripPct: 12 },
    {},
    'Sprint speed across cyan paint chains packs directly into Budget Cut windows.',
  ),
  makeSynergy(
    'wet_rehearsal',
    'Wet Rehearsal',
    'industrial_cyan',
    'second_take',
    'harmonic',
    { moveSpeedPct: 8, splatterPct: 16, leechPct: 2 },
    {},
    'Slain Proxy Frames burst into high-slip cyan puddles that sustain momentum.',
  ),
  makeSynergy(
    'neon_blackout',
    'Neon Blackout',
    'industrial_cyan',
    'cut_to_black',
    'harmonic',
    { critDamagePct: 25, moveSpeedPct: 10, attackSpeedPct: 6 },
    { energyRegenPct: 5 },
    'Cyan acceleration keeps pressure high despite Cut to Black energy draw.',
  ),

  // Monochrome Bleach pairs
  makeSynergy(
    'stark_still',
    'Stark Still',
    'monochrome_bleach',
    'missed_mark',
    'harmonic',
    { armor: 12, cooldownPct: 10, critDamagePct: 18 },
    { compliancePct: 10 },
    'Bleached shadows lock targets in place while hardening your stance.',
  ),
  makeSynergy(
    'redacted_print',
    'Redacted Print',
    'monochrome_bleach',
    'budget_cut',
    'signature',
    { damagePct: 18, scripPct: 18, critDamagePct: 25 },
    { compliancePct: 20 },
    'Signature pair: white-out kills accelerate Compliance and strip enemy durability.',
  ),
  makeSynergy(
    'ghost_reel',
    'Ghost Reel',
    'monochrome_bleach',
    'second_take',
    'harmonic',
    { splatterPct: 20, critDamagePct: 20, detection: 3 },
    { compliancePct: 15 },
    'Bleached Proxy Frames burst in pale slurry that widens cue clarity and Compliance.',
  ),
  makeSynergy(
    'silver_halide',
    'Silver Halide',
    'monochrome_bleach',
    'cut_to_black',
    'harmonic',
    { critDamagePct: 40, critPct: 6 },
    { compliancePct: 15, overcritDamagePct: 15 },
    'High-contrast bleach and void frames push critical multipliers to extremes.',
  ),
];

export const SOCKET_PAIR_SYNERGY_BY_KEY: ReadonlyMap<string, SocketPairSynergy> = new Map(
  SOCKET_PAIR_SYNERGIES.map((s) => [`${s.lens}+${s.cue}`, s]),
);

/** Resolves the pair synergy for a `(lens, cue)` effect combination. */
export function resolvePairSynergy(
  lens: LensEffectId | null,
  cue: CueEffectId | null,
): SocketPairSynergy | null {
  if (!lens || !cue) return null;
  return SOCKET_PAIR_SYNERGY_BY_KEY.get(`${lens}+${cue}`) ?? null;
}

/** Resolves the active pair synergy on a single socketed gear frame. */
export function resolveFramePairSynergy(frame: Pick<Item, 'sockets'> | null): SocketPairSynergy | null {
  if (!frame?.sockets) return null;
  const lens = resolveGemLensEffect(frame.sockets.lens);
  const cue = resolveGemCueEffect(frame.sockets.cue);
  return resolvePairSynergy(lens, cue);
}

export interface EquippedPairSynergySummary {
  readonly synergies: readonly SocketPairSynergy[];
  readonly stats: Stats;
  readonly extra: SocketPairSynergyExtra;
}

/** Resolves all unique active Lens+Cue pair synergies across an equipped loadout. */
export function resolveEquippedPairSynergies(
  equipped: InventoryState['equipped'],
): EquippedPairSynergySummary {
  const synergies: SocketPairSynergy[] = [];
  const seenIds = new Set<string>();
  const stats: Stats = {};
  let thermalConversionPct = 0;
  let energyRegenPct = 0;
  let compliancePct = 0;
  let overcritDamagePct = 0;

  for (const slot of ITEM_SLOTS) {
    const item = equipped[slot];
    if (!item) continue;
    const synergy = resolveFramePairSynergy(item);
    if (!synergy || seenIds.has(synergy.id)) continue;
    seenIds.add(synergy.id);
    synergies.push(synergy);
    for (const key of STAT_KEYS) {
      const val = synergy.stats[key];
      if (val !== undefined) {
        stats[key] = roundFixed((stats[key] ?? 0) + val);
      }
    }
    thermalConversionPct = roundFixed(thermalConversionPct + synergy.extra.thermalConversionPct);
    energyRegenPct = roundFixed(energyRegenPct + synergy.extra.energyRegenPct);
    compliancePct = roundFixed(compliancePct + synergy.extra.compliancePct);
    overcritDamagePct = roundFixed(overcritDamagePct + synergy.extra.overcritDamagePct);
  }

  return {
    synergies,
    stats,
    extra: {
      thermalConversionPct,
      energyRegenPct,
      compliancePct,
      overcritDamagePct,
    },
  };
}

export interface ResolvedSocketProfile {
  readonly lensEffects: readonly LensEffectId[];
  readonly cueEffects: readonly CueEffectId[];
  readonly synergies: readonly SocketPairSynergy[];
  readonly attackSpeedPct: number;
  readonly thermalConversionPct: number;
  readonly critDamagePct: number;
  readonly moveSpeedPct: number;
  readonly compliancePct: number;
  readonly dodgeCooldownPct: number;
  readonly energyRegenPct: number;
  readonly resourceDrainOnMiss: number;
  readonly fragilityBonusPct: number;
  readonly overcritDamagePct: number;
  readonly multiHitCount: number;
  readonly multiHitDamageSharePct: number;
  readonly bonusStats: Stats;
}

function emptySocketProfile(): ResolvedSocketProfile {
  return {
    lensEffects: [],
    cueEffects: [],
    synergies: [],
    attackSpeedPct: 0,
    thermalConversionPct: 0,
    critDamagePct: 0,
    moveSpeedPct: 0,
    compliancePct: 0,
    dodgeCooldownPct: 0,
    energyRegenPct: 0,
    resourceDrainOnMiss: 0,
    fragilityBonusPct: 0,
    overcritDamagePct: 0,
    multiHitCount: 1,
    multiHitDamageSharePct: 100,
    bonusStats: {},
  };
}

function accumulateFrameSockets(items: readonly (Item | null | undefined)[]): ResolvedSocketProfile {
  const lensEffects: LensEffectId[] = [];
  const cueEffects: CueEffectId[] = [];
  const synergies: SocketPairSynergy[] = [];
  const seenSynergyIds = new Set<string>();
  const bonusStats: Stats = {};

  let attackSpeedPct = 0;
  let thermalConversionPct = 0;
  let critDamagePct = 0;
  let moveSpeedPct = 0;
  let compliancePct = 0;
  let dodgeCooldownPct = 0;
  let energyRegenPct = 0;
  let resourceDrainOnMiss = 0;
  let fragilityBonusPct = 0;
  let overcritDamagePct = 0;
  let multiHitCount = 1;
  let multiHitDamageSharePct = 100;

  for (const item of items) {
    if (!item?.sockets) continue;
    const lensFx = resolveGemLensEffect(item.sockets.lens);
    const cueFx = resolveGemCueEffect(item.sockets.cue);

    if (lensFx) {
      if (!lensEffects.includes(lensFx)) lensEffects.push(lensFx);
      const profile = LENS_MODIFIER_PROFILES[lensFx];
      attackSpeedPct = roundFixed(attackSpeedPct + profile.attackSpeedPct);
      thermalConversionPct = roundFixed(thermalConversionPct + profile.thermalConversionPct);
      critDamagePct = roundFixed(critDamagePct + profile.critDamagePct);
      moveSpeedPct = roundFixed(moveSpeedPct + profile.moveSpeedPct);
      compliancePct = roundFixed(compliancePct + profile.compliancePct);
      if (profile.multiHitCount > multiHitCount) {
        multiHitCount = profile.multiHitCount;
        multiHitDamageSharePct = profile.multiHitDamageSharePct;
      }
    }

    if (cueFx) {
      if (!cueEffects.includes(cueFx)) cueEffects.push(cueFx);
      const profile = CUE_MODIFIER_PROFILES[cueFx];
      critDamagePct = roundFixed(critDamagePct + profile.critDamagePct);
      energyRegenPct = roundFixed(energyRegenPct + profile.energyRegenPct);
      dodgeCooldownPct = roundFixed(dodgeCooldownPct + profile.dodgeCooldownPct);
      resourceDrainOnMiss = roundFixed(resourceDrainOnMiss + profile.resourceDrainOnMiss);
      fragilityBonusPct = roundFixed(fragilityBonusPct + profile.fragilityBonusPct);
    }

    const synergy = resolvePairSynergy(lensFx, cueFx);
    if (synergy && !seenSynergyIds.has(synergy.id)) {
      seenSynergyIds.add(synergy.id);
      synergies.push(synergy);
      for (const key of STAT_KEYS) {
        const val = synergy.stats[key];
        if (val !== undefined) {
          bonusStats[key] = roundFixed((bonusStats[key] ?? 0) + val);
        }
      }
      attackSpeedPct = roundFixed(attackSpeedPct + (synergy.stats.attackSpeedPct ?? 0));
      critDamagePct = roundFixed(critDamagePct + (synergy.stats.critDamagePct ?? 0));
      moveSpeedPct = roundFixed(moveSpeedPct + (synergy.stats.moveSpeedPct ?? 0));
      dodgeCooldownPct = roundFixed(dodgeCooldownPct + (synergy.stats.cooldownPct ?? 0));
      thermalConversionPct = roundFixed(thermalConversionPct + synergy.extra.thermalConversionPct);
      energyRegenPct = roundFixed(energyRegenPct + synergy.extra.energyRegenPct);
      compliancePct = roundFixed(compliancePct + synergy.extra.compliancePct);
      overcritDamagePct = roundFixed(overcritDamagePct + synergy.extra.overcritDamagePct);
    }
  }

  return {
    lensEffects,
    cueEffects,
    synergies,
    attackSpeedPct,
    thermalConversionPct,
    critDamagePct,
    moveSpeedPct,
    compliancePct,
    dodgeCooldownPct,
    energyRegenPct,
    resourceDrainOnMiss,
    fragilityBonusPct,
    overcritDamagePct,
    multiHitCount,
    multiHitDamageSharePct,
    bonusStats,
  };
}

/** Resolves all Lens, Cue, and pair synergy modifiers on a single gear frame. */
export function resolveFrameSocketProfile(frame: Item | null | undefined): ResolvedSocketProfile {
  if (!frame) return emptySocketProfile();
  return accumulateFrameSockets([frame]);
}

/** Resolves aggregated Lens, Cue, and pair synergy modifiers across all equipped gear slots. */
export function resolveEquippedSocketProfile(equipped: InventoryState['equipped']): ResolvedSocketProfile {
  return accumulateFrameSockets(ITEM_SLOTS.map((slot) => equipped[slot]));
}

/* ---------- Socket Insertion, Extraction, Cost & Lock Protection ---------- */

export type SocketActionFailureReason =
  | 'frame_not_found'
  | 'no_sockets'
  | 'frame_locked'
  | 'gem_not_found'
  | 'invalid_gem'
  | 'gem_locked'
  | 'socket_occupied'
  | 'existing_gem_locked'
  | 'socket_empty'
  | 'inventory_full'
  | 'insufficient_currencies';

export interface SocketInsertOptions {
  /** Whether an already-occupied socket can be swapped with the new gem (default: `true`). */
  readonly allowReplace?: boolean;
  /** Whether to require and deduct currencies (default: `true`). */
  readonly payCost?: boolean;
}

export interface SocketExtractOptions {
  /** Whether to require and deduct currencies (default: `true`). */
  readonly payCost?: boolean;
}

export type SocketInsertResult =
  | {
      readonly ok: true;
      readonly frame: Item;
      readonly insertedGem: Item;
      readonly displacedGem: Item | null;
      readonly cost: SocketCost;
      readonly synergy: SocketPairSynergy | null;
    }
  | {
      readonly ok: false;
      readonly reason: SocketActionFailureReason;
      readonly cost: SocketCost | null;
    };

export type SocketExtractResult =
  | {
      readonly ok: true;
      readonly frame: Item;
      readonly extractedGem: Item;
      readonly cost: SocketCost;
      readonly synergy: SocketPairSynergy | null;
    }
  | {
      readonly ok: false;
      readonly reason: SocketActionFailureReason;
      readonly cost: SocketCost | null;
    };

/** Returns true if an item is a gear piece capable of holding Lens/Cue sockets (Tier 5–6 Rig Frame). */
export function hasSocketSupport(item: Pick<Item, 'kind' | 'tier' | 'sockets'> | null | undefined): boolean {
  return Boolean(item && isGearSlot(item.kind) && item.sockets !== null);
}

/** Returns true if an item is protected by the player lock flag (`locked: true`). */
export function isItemLockedForCrafting(item: Pick<Item, 'locked'> | null | undefined): boolean {
  return item?.locked === true;
}

/** Deterministic currency cost for inserting (or replacing) a Lens/Cue gem into a Rig Frame. */
export function calculateSocketInsertCost(
  frame: Pick<Item, 'tier' | 'level' | 'sockets'>,
  gem: Pick<Item, 'kind' | 'tier' | 'level'>,
): SocketCost {
  const lv = clampLevel(frame.level);
  const gemLv = clampLevel(gem.level);
  const tierMult = frame.tier >= 6 ? 1.5 : 1;
  const replacing = (gem.kind === 'lens' || gem.kind === 'cue') && frame.sockets?.[gem.kind] != null ? 15 : 0;
  return {
    scrip: Math.max(1, Math.round((20 + lv * 4 + gem.tier * 8 + replacing) * tierMult)),
    tape: Math.max(1, Math.floor(2 + frame.tier + Math.floor(gemLv / 5))),
    redactions: 0,
  };
}

/** Deterministic currency cost for extracting a socketed Lens/Cue gem back into the inventory. */
export function calculateSocketExtractCost(
  frame: Pick<Item, 'tier' | 'level'>,
  gem: Pick<Item, 'kind' | 'tier' | 'level'>,
): SocketCost {
  const lv = clampLevel(frame.level);
  const gemLv = clampLevel(gem.level);
  const tierMult = frame.tier >= 6 ? 1.5 : 1;
  return {
    scrip: Math.max(1, Math.round((30 + lv * 6 + gemLv * 3 + gem.tier * 10) * tierMult)),
    tape: Math.max(1, Math.floor(3 + frame.tier + Math.floor(gemLv / 4))),
    redactions: 0,
  };
}

export function canAffordSocketCost(currencies: Readonly<Currencies>, cost: Readonly<SocketCost>): boolean {
  return (
    currencies.scrip >= cost.scrip && currencies.tape >= cost.tape && currencies.redactions >= cost.redactions
  );
}

function spendSocketCost(currencies: Currencies, cost: Readonly<SocketCost>): void {
  currencies.scrip -= cost.scrip;
  currencies.tape -= cost.tape;
  currencies.redactions -= cost.redactions;
}

/**
 * Deterministically inserts a Lens Gem or Cue Core from `inv.items` into a Rig Frame (`items` or `equipped`).
 * Enforces locked-item protection on the frame, the incoming gem, and any existing gem being displaced,
 * calculates and deducts crafting costs atomically, and resolves resulting pair synergies.
 */
export function insertSocketGem(
  inv: InventoryState,
  frameId: number,
  gemId: number,
  opts: SocketInsertOptions = {},
): SocketInsertResult {
  const frame = findOwned(inv, frameId);
  if (!frame) return { ok: false, reason: 'frame_not_found', cost: null };
  if (!isGearSlot(frame.kind) || frame.sockets === null) {
    return { ok: false, reason: 'no_sockets', cost: null };
  }
  if (isItemLockedForCrafting(frame)) {
    return { ok: false, reason: 'frame_locked', cost: null };
  }

  const gem = inv.items.find((it) => it.id === gemId);
  if (!gem) return { ok: false, reason: 'gem_not_found', cost: null };
  if (gem.kind !== 'lens' && gem.kind !== 'cue') {
    return { ok: false, reason: 'invalid_gem', cost: null };
  }
  if (isItemLockedForCrafting(gem)) {
    return { ok: false, reason: 'gem_locked', cost: null };
  }

  const existing = frame.sockets[gem.kind];
  if (existing) {
    if (opts.allowReplace === false) {
      return { ok: false, reason: 'socket_occupied', cost: null };
    }
    if (isItemLockedForCrafting(existing)) {
      return { ok: false, reason: 'existing_gem_locked', cost: null };
    }
  }

  const cost = calculateSocketInsertCost(frame, gem);
  if (opts.payCost !== false && !canAffordSocketCost(inv.currencies, cost)) {
    return { ok: false, reason: 'insufficient_currencies', cost };
  }

  if (opts.payCost !== false) {
    spendSocketCost(inv.currencies, cost);
  }
  removeItem(inv, gemId);
  frame.sockets[gem.kind] = gem;
  if (existing) {
    addItem(inv, existing);
  }
  recomputeValue(frame);

  return {
    ok: true,
    frame,
    insertedGem: gem,
    displacedGem: existing,
    cost,
    synergy: resolveFramePairSynergy(frame),
  };
}

/**
 * Deterministically extracts a socketed Lens Gem or Cue Core from a Rig Frame back into `inv.items`.
 * Enforces locked-item protection on both the frame and socketed gem, bag capacity, and crafting cost.
 */
export function extractSocketGem(
  inv: InventoryState,
  frameId: number,
  slotKind: SocketSlotKind,
  opts: SocketExtractOptions = {},
): SocketExtractResult {
  const frame = findOwned(inv, frameId);
  if (!frame) return { ok: false, reason: 'frame_not_found', cost: null };
  if (!isGearSlot(frame.kind) || frame.sockets === null) {
    return { ok: false, reason: 'no_sockets', cost: null };
  }
  if (isItemLockedForCrafting(frame)) {
    return { ok: false, reason: 'frame_locked', cost: null };
  }

  const gem = frame.sockets[slotKind];
  if (!gem) return { ok: false, reason: 'socket_empty', cost: null };
  if (isItemLockedForCrafting(gem)) {
    return { ok: false, reason: 'gem_locked', cost: null };
  }
  if (inv.items.length >= INVENTORY_CAPACITY) {
    return { ok: false, reason: 'inventory_full', cost: null };
  }

  const cost = calculateSocketExtractCost(frame, gem);
  if (opts.payCost !== false && !canAffordSocketCost(inv.currencies, cost)) {
    return { ok: false, reason: 'insufficient_currencies', cost };
  }

  if (opts.payCost !== false) {
    spendSocketCost(inv.currencies, cost);
  }
  frame.sockets[slotKind] = null;
  addItem(inv, gem);
  recomputeValue(frame);

  return {
    ok: true,
    frame,
    extractedGem: gem,
    cost,
    synergy: resolveFramePairSynergy(frame),
  };
}

/* ---------- Rig Calibration 0–15 Defense Scaling & Dubbing Rerolls ---------- */

export interface RigCalibrationDefenseResult {
  readonly calibration: number;
  readonly bonusArmor: number;
  readonly bonusMaxShield: number;
  readonly totalArmor: number;
  readonly totalMaxShield: number;
}

/**
 * Computes fixed-step integer Rig Calibration defense bonuses for calibration level `0..15`.
 * Level 0 -> +0 armor / +0 shield; Level 15 -> +150 armor / +300 max shield.
 */
export function computeRigCalibrationDefense(
  calibration: number,
  baseArmor = 0,
  baseMaxShield = 0,
): RigCalibrationDefenseResult {
  const clamped = Number.isFinite(calibration)
    ? Math.max(0, Math.min(MAX_CALIBRATION, Math.floor(calibration)))
    : 0;
  const bonusArmor = clamped * RIG_CALIBRATION_ARMOR_PER_LEVEL;
  const bonusMaxShield = clamped * RIG_CALIBRATION_SHIELD_PER_LEVEL;
  return {
    calibration: clamped,
    bonusArmor,
    bonusMaxShield,
    totalArmor: Math.round(baseArmor) + bonusArmor,
    totalMaxShield: Math.round(baseMaxShield) + bonusMaxShield,
  };
}

export type DubbingRerollFailureReason =
  'item_locked' | 'insufficient_dubbing' | 'invalid_slot' | 'invalid_affix_index' | 'no_alternative';

export type DubbingRerollResult =
  | {
      readonly ok: true;
      readonly item: Item;
      readonly previousAffix: Affix;
      readonly newAffix: Affix;
      readonly remainingDubbing: number;
    }
  | {
      readonly ok: false;
      readonly reason: DubbingRerollFailureReason;
      readonly remainingDubbing: number;
    };

/**
 * Deterministically rerolls a gear affix using 1 `dubbing` consumable.
 * Protects locked items and keeps slot types and paradox status consistent.
 */
export function rerollAffixWithDubbing(
  rng: Rng,
  item: Item,
  affixIndex: number,
  consumables: CraftingConsumables,
): DubbingRerollResult {
  if (isItemLockedForCrafting(item)) {
    return { ok: false, reason: 'item_locked', remainingDubbing: consumables.dubbing };
  }
  if (!isGearSlot(item.kind)) {
    return { ok: false, reason: 'invalid_slot', remainingDubbing: consumables.dubbing };
  }
  const previous = item.affixes[affixIndex];
  if (!previous) {
    return { ok: false, reason: 'invalid_affix_index', remainingDubbing: consumables.dubbing };
  }
  if (consumables.dubbing < 1) {
    return { ok: false, reason: 'insufficient_dubbing', remainingDubbing: consumables.dubbing };
  }

  const previousCopy: Affix = { ...previous };
  const changed = rerollAffix(rng, item, affixIndex);
  if (!changed) {
    return { ok: false, reason: 'no_alternative', remainingDubbing: consumables.dubbing };
  }

  consumables.dubbing -= 1;
  const updated = item.affixes[affixIndex] as Affix;
  return {
    ok: true,
    item,
    previousAffix: previousCopy,
    newAffix: { ...updated },
    remainingDubbing: consumables.dubbing,
  };
}

/* ---------- Tier 6 Unredacted Paradox Rules ---------- */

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

/** Returns true when `friction` satisfies the Tier 6 Paradox activation threshold. */
export function isParadoxFrictionEligible(friction: number, minFriction = 1): boolean {
  const clamped = clampFriction(friction);
  return clamped > 0 && clamped >= minFriction;
}

/**
 * Deterministic Friction multiplier (`0` at `friction <= 0`; `1.0`..`1.5` for `friction` in `1..100`).
 * Scales both Paradox affix potency and double-edged backlash consistently.
 */
export function paradoxFrictionScale(friction: number): number {
  const clamped = clampFriction(friction);
  if (clamped <= 0) return 0;
  return roundFixed(linear(1, 0.005, clamped), 4);
}

/** Builds a valid Tier 6 Paradox `Affix` entry (`paradox: true`). */
export function createParadoxAffix(id: string, value: number, stat?: StatKey): Affix {
  const spec = PARADOX_AFFIX_BY_ID.get(id);
  const resolvedStat = stat ?? spec?.stat ?? 'critPct';
  return {
    id,
    stat: resolvedStat,
    value: Math.max(1, Math.round(value)),
    paradox: true,
  };
}

export interface GenerateParadoxAffixesOptions {
  readonly kind: ItemSlot;
  readonly weaponClass: WeaponClass | null;
  readonly level: number;
  readonly friction: number;
  readonly count?: number;
  readonly excludeIds?: readonly string[];
}

/**
 * Deterministically generates Tier 6 Paradox affixes for a given gear slot, level, and Friction.
 * Returns `[]` whenever `friction <= 0`.
 */
export function generateParadoxAffixes(rng: Rng, opts: GenerateParadoxAffixesOptions): Affix[] {
  const friction = clampFriction(opts.friction);
  if (friction <= 0) return [];

  const level = clampLevel(opts.level);
  const frictionScale = paradoxFrictionScale(friction);
  const excluded = new Set(opts.excludeIds ?? []);

  const pool = PARADOX_AFFIX_CATALOG.filter(
    (spec) =>
      !excluded.has(spec.id) &&
      spec.minFriction <= friction &&
      spec.kinds.includes(opts.kind) &&
      (!spec.classes || (opts.weaponClass !== null && spec.classes.includes(opts.weaponClass))),
  );

  if (pool.length === 0) {
    // Fallback to core paradox affixes if custom friction threshold filtered all catalog entries.
    const fallbackDefs: AffixDef[] = affixPool(opts.kind, opts.weaponClass, 6, ['paradox']).filter(
      (d) => !excluded.has(d.id),
    );
    if (fallbackDefs.length === 0) return [];
    const targetCount = opts.count ?? rng.int(PARADOX_COUNT[0], PARADOX_COUNT[1]);
    const picked: Affix[] = [];
    const remaining = [...fallbackDefs];
    while (picked.length < targetCount && remaining.length > 0) {
      const def = rng.pick(remaining);
      remaining.splice(remaining.indexOf(def), 1);
      const val = Math.max(
        1,
        Math.round(
          def.max * levelScale(level, def.perLevel) * rng.range(PARADOX_FACTOR[0], PARADOX_FACTOR[1]),
        ),
      );
      picked.push({ id: def.id, stat: def.stat, value: val, paradox: true });
    }
    return picked;
  }

  const targetCount = Math.max(1, opts.count ?? rng.int(PARADOX_COUNT[0], PARADOX_COUNT[1]));
  const remaining = [...pool];
  const out: Affix[] = [];
  while (out.length < targetCount && remaining.length > 0) {
    const spec = rng.pick(remaining);
    remaining.splice(remaining.indexOf(spec), 1);
    const scaled =
      rng.range(spec.min, spec.max) * levelScale(level, spec.perLevel) * (1 + (frictionScale - 1) * 0.5);
    out.push({
      id: spec.id,
      stat: spec.stat,
      value: Math.max(1, Math.round(scaled)),
      paradox: true,
    });
  }
  return out;
}

export interface GenerateTier6ParadoxItemOptions extends Omit<GenOptions, 'tier'> {
  readonly friction: number;
  readonly paradoxCount?: number;
  readonly guaranteedParadoxId?: string;
}

export type GenerateTier6ParadoxItemResult =
  | {
      readonly ok: true;
      readonly item: Item;
      readonly paradoxAffixes: readonly Affix[];
      readonly doubleEdgedModifiers: readonly ActiveParadoxModifier[];
    }
  | {
      readonly ok: false;
      readonly reason: 'friction_required';
    };

/**
 * Generates a Tier 6 Unredacted Paradox item gated on `friction > 0`, equipped with dual
 * sockets (`{ lens: null, cue: null }`) and friction-scaled Paradox affixes.
 */
export function generateTier6ParadoxItem(
  rng: Rng,
  inv: Pick<InventoryState, 'nextId'>,
  opts: GenerateTier6ParadoxItemOptions,
): GenerateTier6ParadoxItemResult {
  const friction = clampFriction(opts.friction);
  if (friction <= 0) {
    return { ok: false, reason: 'friction_required' };
  }

  const item = generateItem(rng, inv, {
    ...opts,
    tier: 6,
    friction,
  });

  if (!isGearSlot(item.kind)) {
    return { ok: true, item, paradoxAffixes: [], doubleEdgedModifiers: [] };
  }

  const nonParadox = item.affixes.filter((a) => !a.paradox);
  const generatedParadox = generateParadoxAffixes(rng, {
    kind: item.kind,
    weaponClass: item.weaponClass,
    level: item.level,
    friction,
    count: opts.paradoxCount,
  });

  if (opts.guaranteedParadoxId && !generatedParadox.some((a) => a.id === opts.guaranteedParadoxId)) {
    const spec = PARADOX_AFFIX_BY_ID.get(opts.guaranteedParadoxId);
    if (spec && spec.minFriction <= friction) {
      const value = Math.max(
        1,
        Math.round(spec.max * levelScale(item.level, spec.perLevel) * paradoxFrictionScale(friction)),
      );
      const forced = createParadoxAffix(spec.id, value, spec.stat);
      if (generatedParadox.length > 0) {
        generatedParadox[0] = forced;
      } else {
        generatedParadox.push(forced);
      }
    }
  }

  item.affixes = [...generatedParadox, ...nonParadox];
  if (item.sockets === null) {
    item.sockets = { lens: null, cue: null };
  }
  recomputeValue(item);

  const doubleEdgedModifiers = resolveItemParadoxModifiers(item, friction);
  return {
    ok: true,
    item,
    paradoxAffixes: generatedParadox,
    doubleEdgedModifiers,
  };
}

/* ---------- Friction-Gated Double-Edged Modifiers & Cap Overrides ---------- */

export interface ActiveParadoxModifier {
  readonly affixId: string;
  readonly name: string;
  readonly active: boolean;
  readonly minFriction: number;
  readonly breaksCap: CapBreakKind | null;
  readonly upsideStat: StatKey;
  readonly upsideValue: number;
  readonly downsideStat: ParadoxDownsideStat;
  readonly downsideValue: number;
}

export interface ParadoxDownsideTotals {
  readonly armor: number;
  readonly retention: number;
  readonly moveSpeedPct: number;
  readonly energyRegenPct: number;
  readonly damageTakenPct: number;
  readonly selfDamagePctOnCrit: number;
}

export interface ResolvedParadoxProfile {
  readonly friction: number;
  readonly active: boolean;
  readonly modifiers: readonly ActiveParadoxModifier[];
  readonly breaksCritCap: boolean;
  readonly breaksCooldownCap: boolean;
  readonly breaksResistCap: boolean;
  readonly upsideStats: Stats;
  readonly downsides: ParadoxDownsideTotals;
}

function fallbackDoubleEdgedForAffix(af: Affix): {
  name: string;
  minFriction: number;
  breaksCap: CapBreakKind | null;
  downsideStat: ParadoxDownsideStat;
  downsideValue: number;
} {
  if (af.stat === 'critPct') {
    return {
      name: af.id,
      minFriction: 1,
      breaksCap: 'critPct',
      downsideStat: 'damageTakenPct',
      downsideValue: 18,
    };
  }
  if (af.stat === 'cooldownPct') {
    return {
      name: af.id,
      minFriction: 1,
      breaksCap: 'cooldownPct',
      downsideStat: 'energyRegenPct',
      downsideValue: -15,
    };
  }
  return {
    name: af.id,
    minFriction: 1,
    breaksCap: null,
    downsideStat: 'armor',
    downsideValue: -10,
  };
}

/** Resolves friction-gated double-edged Paradox modifiers on a single item. */
export function resolveItemParadoxModifiers(
  item: Item | null | undefined,
  friction: number,
): ActiveParadoxModifier[] {
  if (!item) return [];
  const clampedFriction = clampFriction(friction);
  const scale = paradoxFrictionScale(clampedFriction);
  const out: ActiveParadoxModifier[] = [];

  for (const af of item.affixes) {
    if (!af.paradox) continue;
    const spec = PARADOX_AFFIX_BY_ID.get(af.id);
    const meta = spec
      ? {
          name: spec.name,
          minFriction: spec.minFriction,
          breaksCap: spec.breaksCap,
          downsideStat: spec.doubleEdged.downsideStat,
          downsideValue: spec.doubleEdged.downsideValue,
        }
      : fallbackDoubleEdgedForAffix(af);

    const active = clampedFriction > 0 && clampedFriction >= meta.minFriction;
    const scaledDownside = active ? Math.round(meta.downsideValue * scale) : 0;

    out.push({
      affixId: af.id,
      name: meta.name,
      active,
      minFriction: meta.minFriction,
      breaksCap: active ? meta.breaksCap : null,
      upsideStat: af.stat,
      upsideValue: active ? af.value : 0,
      downsideStat: meta.downsideStat,
      downsideValue: scaledDownside,
    });
  }

  return out;
}

/**
 * Resolves all friction-gated double-edged Paradox modifiers and cap-break flags across equipped gear.
 * At `friction <= 0`, all double-edged modifiers remain dormant (`active: false`).
 */
export function resolveEquippedParadoxProfile(
  equipped: InventoryState['equipped'],
  friction: number,
): ResolvedParadoxProfile {
  const clampedFriction = clampFriction(friction);
  const modifiers: ActiveParadoxModifier[] = [];
  const upsideStats: Stats = {};
  let armorPenalty = 0;
  let retentionPenalty = 0;
  let moveSpeedPenaltyPct = 0;
  let energyRegenPenaltyPct = 0;
  let damageTakenPct = 0;
  let selfDamagePctOnCrit = 0;

  let breaksCritCap = false;
  let breaksCooldownCap = false;
  let breaksResistCap = false;

  for (const slot of ITEM_SLOTS) {
    const item = equipped[slot];
    if (!item) continue;
    for (const mod of resolveItemParadoxModifiers(item, clampedFriction)) {
      modifiers.push(mod);
      if (!mod.active) continue;
      upsideStats[mod.upsideStat] = roundFixed((upsideStats[mod.upsideStat] ?? 0) + mod.upsideValue);
      if (mod.breaksCap === 'critPct') breaksCritCap = true;
      if (mod.breaksCap === 'cooldownPct') breaksCooldownCap = true;
      if (mod.breaksCap === 'resistPct') breaksResistCap = true;

      switch (mod.downsideStat) {
        case 'armor':
          armorPenalty += mod.downsideValue;
          break;
        case 'retention':
          retentionPenalty += mod.downsideValue;
          break;
        case 'moveSpeedPct':
          moveSpeedPenaltyPct += mod.downsideValue;
          break;
        case 'energyRegenPct':
          energyRegenPenaltyPct += mod.downsideValue;
          break;
        case 'damageTakenPct':
          damageTakenPct += mod.downsideValue;
          break;
        case 'selfDamagePctOnCrit':
          selfDamagePctOnCrit += mod.downsideValue;
          break;
      }
    }
  }

  return {
    friction: clampedFriction,
    active: modifiers.some((m) => m.active),
    modifiers,
    breaksCritCap,
    breaksCooldownCap,
    breaksResistCap,
    upsideStats,
    downsides: {
      armor: armorPenalty,
      retention: retentionPenalty,
      moveSpeedPct: moveSpeedPenaltyPct,
      energyRegenPct: energyRegenPenaltyPct,
      damageTakenPct,
      selfDamagePctOnCrit,
    },
  };
}

/* ---------- Cap-Bypass Evaluation & Deterministic Overcrit Cascading ---------- */

export interface ParadoxCombatEvaluation {
  readonly effectiveCritChancePct: number;
  readonly critChanceCapped: boolean;
  readonly critMult: number;
  readonly effectiveCooldownPct: number;
  readonly cooldownCapped: boolean;
  readonly effectiveResistCapPct: number;
  readonly energyRegenMult: number;
}

/**
 * Evaluates effective crit chance percentage (`0..100` normally; up to `300%` when a crit-cap-breaking
 * Tier 6 Paradox affix such as `overcapped_singularity` is active).
 */
export function evaluateEffectiveCritChancePct(
  stats: Stats,
  breaksCritCap: boolean,
  extraCritPct = 0,
): number {
  const raw = PLAYER.baseCritPct + (stats.critPct ?? 0) + extraCritPct;
  if (raw <= 0) return 0;
  const cap = breaksCritCap ? PARADOX_CRIT_CHANCE_CAP_PCT : NORMAL_CRIT_CHANCE_CAP_PCT;
  return roundFixed(Math.min(cap, raw));
}

/**
 * Evaluates effective cooldown reduction percentage (`0..60%` normally; up to `85%` when a
 * cooldown-cap-breaking Tier 6 Paradox affix such as `temporal_breach` is active).
 */
export function evaluateEffectiveCooldownPct(stats: Stats, breaksCooldownCap: boolean, extraPct = 0): number {
  const raw = Math.max(0, (stats.cooldownPct ?? 0) + extraPct);
  const cap = breaksCooldownCap ? PARADOX_COOLDOWN_CAP_PCT : NORMAL_COOLDOWN_CAP_PCT;
  return roundFixed(Math.min(cap, raw));
}

/** Evaluates combined socket + Tier 6 Paradox combat modifiers on an equipped loadout. */
export function evaluateParadoxCombatStats(
  baseSheetStats: Stats,
  equipped: InventoryState['equipped'],
  friction: number,
): ParadoxCombatEvaluation {
  const socketProfile = resolveEquippedSocketProfile(equipped);
  const paradoxProfile = resolveEquippedParadoxProfile(equipped, friction);

  const totalCritPct = roundFixed((baseSheetStats.critPct ?? 0) + (socketProfile.bonusStats.critPct ?? 0));
  const totalCritDamagePct = roundFixed(
    (baseSheetStats.critDamagePct ?? 0) + socketProfile.critDamagePct + socketProfile.overcritDamagePct,
  );
  const totalCooldownPct = roundFixed((baseSheetStats.cooldownPct ?? 0) + socketProfile.dodgeCooldownPct);

  const effectiveCritChancePct = evaluateEffectiveCritChancePct(
    { critPct: totalCritPct },
    paradoxProfile.breaksCritCap,
  );
  const effectiveCooldownPct = evaluateEffectiveCooldownPct(
    { cooldownPct: totalCooldownPct },
    paradoxProfile.breaksCooldownCap,
  );
  const effectiveResistCapPct = paradoxProfile.breaksResistCap
    ? PARADOX_RESIST_CAP_PCT
    : NORMAL_RESIST_CAP_PCT;
  const critMult = roundFixed(PLAYER.critMult + totalCritDamagePct / 100, 4);
  const combinedEnergyRegenPct = roundFixed(
    socketProfile.energyRegenPct + paradoxProfile.downsides.energyRegenPct,
  );
  const energyRegenMult = roundFixed(Math.max(0.1, 1 + combinedEnergyRegenPct / 100), 4);

  return {
    effectiveCritChancePct,
    critChanceCapped:
      !paradoxProfile.breaksCritCap && PLAYER.baseCritPct + totalCritPct > NORMAL_CRIT_CHANCE_CAP_PCT,
    critMult,
    effectiveCooldownPct,
    cooldownCapped: !paradoxProfile.breaksCooldownCap && totalCooldownPct > NORMAL_COOLDOWN_CAP_PCT,
    effectiveResistCapPct,
    energyRegenMult,
  };
}

export interface OvercritCascadeResult {
  readonly effectiveCritChancePct: number;
  readonly guaranteedCritTiers: number;
  readonly excessCritChancePct: number;
  readonly triggeredTiers: number;
  readonly isOvercrit: boolean;
  readonly cascadeMultiplier: number;
  readonly finalDamage: number;
  readonly expectedDamage: number;
}

/**
 * Computes deterministic overcrit cascading damage when `effectiveCritChancePct` exceeds `100%`
 * (e.g., `145%` guarantees 1 crit tier + a `45%` chance for a 2nd cascading crit tier).
 *
 * Cascade multiplier formula: `1 + tiers * (critMult - 1)` for `tiers >= 1`, `1` for `0`.
 * When `rng` is omitted, `triggeredTiers` equals `guaranteedCritTiers` deterministically.
 */
export function computeOvercritCascade(
  baseDamage: number,
  effectiveCritChancePct: number,
  critMult: number,
  rng?: Rng,
): OvercritCascadeResult {
  const safeDamage = Math.max(0, baseDamage);
  const safeCritPct = Math.max(0, effectiveCritChancePct);
  const safeCritMult = Math.max(1, critMult);

  const guaranteedCritTiers = Math.floor(safeCritPct / 100);
  const excessCritChancePct = roundFixed(safeCritPct - guaranteedCritTiers * 100);
  const rollPct = rng ? rng.next() * 100 : null;
  const bonusTier = rollPct !== null && rollPct < excessCritChancePct ? 1 : 0;
  const triggeredTiers = guaranteedCritTiers + bonusTier;

  const multForTiers = (tiers: number) => (tiers <= 0 ? 1 : roundFixed(1 + tiers * (safeCritMult - 1), 4));

  const cascadeMultiplier = multForTiers(triggeredTiers);
  const finalDamage = roundFixed(safeDamage * cascadeMultiplier);

  const pExcess = excessCritChancePct / 100;
  const expectedMult =
    (1 - pExcess) * multForTiers(guaranteedCritTiers) + pExcess * multForTiers(guaranteedCritTiers + 1);
  const expectedDamage = roundFixed(safeDamage * expectedMult);

  return {
    effectiveCritChancePct: roundFixed(safeCritPct),
    guaranteedCritTiers,
    excessCritChancePct,
    triggeredTiers,
    isOvercrit: triggeredTiers > 1 || (guaranteedCritTiers >= 1 && excessCritChancePct > 0),
    cascadeMultiplier,
    finalDamage,
    expectedDamage,
  };
}
