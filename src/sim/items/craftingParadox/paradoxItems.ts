/** Rolling Paradox affixes and whole Tier 6 items. */

import type { Rng } from '../../core';
import { affixPool } from '../affixes';
import type { AffixDef } from '../affixTypes';
import { type GenOptions, generateItem } from '../generate';

import { clampLevel, levelScale, PARADOX_COUNT, PARADOX_FACTOR } from '../tuning';
import type { Affix, InventoryState, Item, ItemSlot, StatKey, WeaponClass } from '../types';
import { PARADOX_AFFIX_BY_ID, PARADOX_AFFIX_CATALOG } from './paradoxAffixes.data';
import { clampFriction, isGearSlot, paradoxFrictionScale } from './rules';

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
}

export type GenerateTier6ParadoxItemResult =
  | {
      readonly ok: true;
      readonly item: Item;
      readonly paradoxAffixes: readonly Affix[];
    }
  | {
      readonly ok: false;
      readonly reason: 'friction_required';
    };

/**
 * Friction unlocks the forge. The design determines both affixes.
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
    return { ok: true, item, paradoxAffixes: [] };
  }

  return { ok: true, item, paradoxAffixes: item.affixes };
}
