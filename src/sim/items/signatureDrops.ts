/** Chance and choice of a signature relic, and what a character's save remembers about them. */
import { z } from 'zod';
import { createRng, deriveSeed } from '../core';
import { affixPair } from './rarityRoles';
import { SIGNATURE_RELICS, type SignatureRelicDef } from './signatureRelics.data';
import { recomputeValue } from './stats';
import type { Item } from './types';

export const SIGNATURE_TIER = 4;

export const SIGNATURE_CHANCE = {
  /** Chance of the first kill, and what each earlier kill without a relic adds. */
  base: 0.2,
  perMiss: 0.1,
} as const;

/** One boss, by its zone. */
export interface SignatureRecord {
  kills: number;
  /** Kills since the last signature relic of this boss. */
  misses: number;
  /** Ids of its relics that have dropped at least once. */
  found: string[];
}

export type SignatureState = Record<string, SignatureRecord>;

const FORBIDDEN_RECORD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const SignatureStateSchema = z
  .unknown()
  .refine(
    (v) =>
      typeof v !== 'object' ||
      v === null ||
      Array.isArray(v) ||
      Object.keys(v as Record<string, unknown>).every((k) => !FORBIDDEN_RECORD_KEYS.has(k)),
    { error: 'forbidden record key' },
  )
  .pipe(
    z.record(
      z
        .string()
        .max(64)
        .refine((k) => !FORBIDDEN_RECORD_KEYS.has(k), { error: 'forbidden record key' }),
      z.object({
        kills: z.number().int().min(0),
        misses: z.number().int().min(0),
        found: z.array(z.string().max(64)).max(16),
      }),
    ),
  );

/** Takes the affix slots a relic pays with; the pair of its tier stays. Call once on the new item. */
export function payAffixes(item: Item, relic: Pick<SignatureRelicDef, 'affixes'>): void {
  if (relic.affixes === undefined || item.affixes.length <= relic.affixes) return;
  const pair: readonly string[] = affixPair(item)?.affixes ?? [];
  const kept = [...item.affixes].sort((a, b) => Number(pair.includes(b.id)) - Number(pair.includes(a.id)));
  item.affixes = kept.slice(0, relic.affixes);
  recomputeValue(item);
}

export const signatureRelicsOf = (zone: string): SignatureRelicDef[] =>
  SIGNATURE_RELICS.filter((r) => r.zone === zone);

/** Chance of the next kill, 0 to 1. */
export function signatureChance(record: Pick<SignatureRecord, 'misses'> | undefined): number {
  const percent = SIGNATURE_CHANCE.base * 100 + SIGNATURE_CHANCE.perMiss * 100 * (record?.misses ?? 0);
  return Math.min(1, Math.round(percent) / 100);
}

/**
 * Counts one kill of the boss of `zone` and decides its relic. `canDrop` is false below the level
 * that unlocks the tier: such a kill still raises the chance. A relic that was never found comes
 * first. The roll depends only on the seed and on how often this boss died, so it moves no other drop.
 * `weight` is that of a relic against none; `byWeight` says that only a weight above 1 brought it.
 */
export function recordSignatureKill(
  state: Readonly<SignatureState>,
  zone: string,
  seed: number,
  canDrop: boolean,
  weight = 1,
): { state: SignatureState; relic: SignatureRelicDef | null; byWeight: boolean } {
  const relics = signatureRelicsOf(zone);
  if (relics.length === 0) return { state, relic: null, byWeight: false };
  const old = state[zone] ?? { kills: 0, misses: 0, found: [] };
  const rng = createRng(deriveSeed(seed, `signature:${zone}:${old.kills}`));
  const chance = signatureChance(old);
  const roll = rng.next();
  const drops = canDrop && roll < (chance * weight) / (1 - chance + chance * weight);
  const missing = relics.filter((r) => !old.found.includes(r.id));
  const relic = drops ? rng.pick(missing.length > 0 ? missing : relics) : null;
  const record: SignatureRecord = {
    kills: old.kills + 1,
    misses: relic ? 0 : old.misses + 1,
    found: relic && !old.found.includes(relic.id) ? [...old.found, relic.id] : [...old.found],
  };
  return { state: { ...state, [zone]: record }, relic, byWeight: drops && roll >= chance };
}
