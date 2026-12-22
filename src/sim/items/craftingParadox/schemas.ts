/** Schemas and types of socket costs, consumables and Paradox affixes. */

import { z } from 'zod';
import { ITEM_SLOTS, STAT_KEYS } from '../types';
import {
  CUE_EFFECT_IDS,
  type CueEffectId,
  LENS_EFFECT_IDS,
  type LensEffectId,
  SOCKET_SLOT_KINDS,
  type SocketSlotKind,
} from './constants';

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
