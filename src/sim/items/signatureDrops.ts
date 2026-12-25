/** Chance and choice of a signature relic, and what a character's save remembers about them. */
import { z } from 'zod';
import { createRng, deriveSeed } from '../core';
import { SIGNATURE_RELICS, type SignatureRelicDef } from './signatureRelics.data';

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
 */
export function recordSignatureKill(
  state: Readonly<SignatureState>,
  zone: string,
  seed: number,
  canDrop: boolean,
): { state: SignatureState; relic: SignatureRelicDef | null } {
  const relics = signatureRelicsOf(zone);
  if (relics.length === 0) return { state, relic: null };
  const old = state[zone] ?? { kills: 0, misses: 0, found: [] };
  const rng = createRng(deriveSeed(seed, `signature:${zone}:${old.kills}`));
  const drops = canDrop && rng.chance(signatureChance(old));
  const missing = relics.filter((r) => !old.found.includes(r.id));
  const relic = drops ? rng.pick(missing.length > 0 ? missing : relics) : null;
  const record: SignatureRecord = {
    kills: old.kills + 1,
    misses: relic ? 0 : old.misses + 1,
    found: relic && !old.found.includes(relic.id) ? [...old.found, relic.id] : [...old.found],
  };
  return { state: { ...state, [zone]: record }, relic };
}
