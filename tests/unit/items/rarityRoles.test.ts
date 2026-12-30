import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import {
  AFFIX_BY_ID,
  affixCap,
  affixPair,
  affixPool,
  craftSlots,
  drawbacksOf,
  flexibleAffixes,
  type GenOptions,
  generateItem,
  generateTier6ParadoxItem,
  type Item,
  isLegalAffix,
  isPeakRoll,
  legalAffixes,
  peakRollOf,
  starterInventory,
  type Tier,
} from '../../../src/sim/items';
import { SKILL_CHANGES, UTILITY_SKILLS } from '../../../src/sim/items/tierRoles.data';
import { SKILL_DEFS } from '../../../src/sim/systems';
import { dropFingerprint } from './dropFingerprint';

const make = (n: number, opts: GenOptions, seed = 5): Item[] => {
  const rng = createRng(seed);
  const inv = starterInventory(rng);
  return Array.from({ length: n }, () => generateItem(rng, inv, opts));
};
const TIERS: readonly Tier[] = [1, 2, 3, 4, 5, 6];

describe('Existing drops stay where they are', () => {
  test('the loot stream, tiers, stats, skills and values are those from before the roles', () => {
    // Moved once since: a Tier 4 note now says "her goggles" (LORE.md 10.2). With the old word the old hashes return.
    expect([7, 11, 23].map(dropFingerprint)).toEqual([
      '008d8b928e4f825c',
      '6a1d366c08bd259e',
      '89d90129216021c7',
    ]);
  });
});

describe('Tier 1: a base for the bench', () => {
  test('it has no affix, two craft slots and accepts everything a Rare can carry freely', () => {
    for (const item of make(100, { tier: 1, level: 30 })) {
      expect(item.affixes).toEqual([]);
      expect(craftSlots(item)).toBe(2);
      const kind = item.kind as 'head';
      for (const def of affixPool(kind, item.weaponClass, 3)) expect(isLegalAffix(item, def.id)).toBe(true);
      expect(legalAffixes(item).some((d) => d.group === 'conditional' || d.group === 'paradox')).toBe(false);
    }
  });

  test('every other gear has one craft slot, a lens and the brick have none', () => {
    for (const tier of TIERS.slice(1))
      for (const item of make(5, { tier, level: 9 })) expect(craftSlots(item)).toBe(1);
    for (const kind of ['lens', 'prop'] as const) {
      const [item] = make(1, { kind, level: 9 });
      expect(item && craftSlots(item)).toBe(0);
      expect(item && legalAffixes(item)).toEqual([]);
    }
  });
});

describe('Tier 2: one peak roll', () => {
  // Scenario: A tier 2 peak roll beats the best tier 3 value
  test('some drops carry one affix above the best Rare roll of the same affix, never two', () => {
    const items = make(3000, { tier: 2, level: 30 });
    const peaks = items.filter((it) => peakRollOf(it));
    expect(peaks.length / items.length).toBeGreaterThan(0.25);
    expect(peaks.length / items.length).toBeLessThan(0.35);
    for (const it of peaks) {
      expect(it.affixes.filter((a) => isPeakRoll(it, a))).toHaveLength(1);
      const peak = peakRollOf(it);
      const def = AFFIX_BY_ID.get(peak?.id ?? '');
      if (!peak || !def) throw new Error('no peak');
      expect(peak.value).toBeGreaterThan(affixCap(def, it.level));
      expect(peak.value).toBeLessThanOrEqual(
        Math.max(affixCap(def, it.level) + 1, Math.round(affixCap(def, it.level) * 1.25)),
      );
    }
  });

  test('no other rarity rolls one', () => {
    for (const tier of [3, 4, 5, 6] as const)
      for (const it of make(500, { tier, level: 30 })) expect(peakRollOf(it)).toBeUndefined();
  });
});

describe('Tier 3 to 5: flexible, paired, changed', () => {
  test('Rare keeps the highest count of flexible affixes', () => {
    const most = (tier: Tier) =>
      Math.max(...make(400, { tier, level: 30 }).map((it) => flexibleAffixes(it).length));
    const rare = most(3);
    expect(rare).toBe(4);
    for (const tier of [1, 2, 4, 5, 6] as const) expect(most(tier)).toBeLessThan(rare);
    for (const it of make(50, { tier: 3, level: 9 }))
      expect(flexibleAffixes(it)).toHaveLength(it.affixes.length);
  });

  test('every Epic carries two affixes that support each other, and still its relic rule', () => {
    for (const level of [12, 30])
      for (const it of make(600, { tier: 4, level })) {
        const pair = affixPair(it);
        expect(pair, it.name).not.toBeNull();
        const ids = it.affixes.map((a) => a.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const id of pair?.affixes ?? []) expect(ids).toContain(id);
        expect(it.effects.length).toBe(1);
        expect(flexibleAffixes(it).some((i) => pair?.affixes.includes(it.affixes[i]?.id ?? ''))).toBe(false);
      }
  });

  test('every Legendary changes one skill that it grants itself', () => {
    for (const it of make(400, { tier: 5, level: 30 })) {
      expect(it.grantedSkills).toContain(it.skillChange?.skill);
      expect(Object.keys(SKILL_CHANGES)).toContain(it.skillChange?.change);
    }
    for (const tier of [1, 2, 3, 4, 6] as const)
      for (const it of make(50, { tier, level: 30 })) expect(it.skillChange).toBeUndefined();
  });

  test('a change that trades damage is never given to a skill without damage', () => {
    const quiet = Object.values(SKILL_DEFS)
      .filter((d) => d.damageMult === 0)
      .map((d) => d.id);
    expect([...UTILITY_SKILLS].sort()).toEqual(quiet.sort());
    for (const it of make(2000, { tier: 5, level: 30 })) {
      const { skill, change } = it.skillChange ?? { skill: '', change: 'quick' as const };
      if (UTILITY_SKILLS.has(skill)) expect(SKILL_CHANGES[change].damage).toBe(1);
    }
  });
});

describe('Tier 6: strong, and it says what it costs', () => {
  // Scenario: An Artifact states its drawback
  test('every Artifact drop states at least one drawback', () => {
    for (const it of make(500, { tier: 6, level: 30, friction: 0 })) {
      expect(drawbacksOf(it).length, it.name).toBeGreaterThan(0);
      for (const text of drawbacksOf(it)) expect(text).not.toBe('');
    }
  });

  test('an Artifact whose affixes already have a price gets no second one', () => {
    const rng = createRng(3);
    const inv = starterInventory(rng);
    for (let i = 0; i < 100; i++) {
      const made = generateTier6ParadoxItem(rng, inv, { kind: 'weapon', level: 30, friction: 60 });
      if (!made.ok) throw new Error('no item');
      expect(made.item.drawback).toBeUndefined();
      expect(drawbacksOf(made.item)).toHaveLength(made.paradoxAffixes.length);
    }
  });
});
