/** Shared constants, numeric helpers, friction scaling and Zod schemas for Paradox crafting. */

import { z } from 'zod';
import { linear } from '../../core';
import { ITEM_SLOTS, type ItemSlot, STAT_KEYS } from '../types';

// --- Socket constants ---

/** The two kinds of socket a Rig Frame has. */
export const SOCKET_SLOT_KINDS = ['lens', 'cue'] as const;
export type SocketSlotKind = (typeof SOCKET_SLOT_KINDS)[number];

// --- Numeric helpers ---

/** Rounds a number to `decimals` places deterministically to prevent binary float drift. */
export function roundFixed(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const scale = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * scale) / scale;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function clampFriction(friction: number): number {
  if (!Number.isFinite(friction) || friction <= 0) return 0;
  return Math.min(100, friction);
}

export function isGearSlot(kind: string): kind is ItemSlot {
  return (ITEM_SLOTS as readonly string[]).includes(kind);
}

// --- Friction scaling ---

/**
 * Deterministic Friction multiplier (`0` at `friction <= 0`; `1.0`..`1.5` for `friction` in `1..100`).
 * It raises the rolled value when the affix is made; the downside is fixed.
 */
export function paradoxFrictionScale(friction: number): number {
  const clamped = clampFriction(friction);
  if (clamped <= 0) return 0;
  return roundFixed(linear(1, 0.005, clamped), 4);
}

// --- Schemas & types ---

export const SocketSlotKindSchema: z.ZodType<SocketSlotKind> = z.enum(SOCKET_SLOT_KINDS);

export const SocketCostSchema = z.object({
  scrip: z.number().int().min(0),
  tape: z.number().int().min(0),
  redactions: z.number().int().min(0),
});
export type SocketCost = z.infer<typeof SocketCostSchema>;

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
  minFriction: z.number().min(1).max(100),
  doubleEdged: DoubleEdgedTradeoffSchema,
});
