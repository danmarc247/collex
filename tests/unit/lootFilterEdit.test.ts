/** Edits and match counts behind the loot filter editor. */
import { describe, expect, test } from 'vitest';
import { type LootRule, MAX_RULES, presetFilter } from '../../src/game/lootFilter';
import {
  countMatches,
  filterOf,
  following,
  moveRule,
  newRule,
  SAMPLE_COUNT,
  sampleDrops,
  withTier,
  withValue,
} from '../../src/game/lootFilterEdit';

const named = (name: string): LootRule => ({ ...newRule(), name });

describe('loot filter edits', () => {
  test('sample drops are the same hundred for the same level', () => {
    const drops = sampleDrops(5);
    expect(drops).toHaveLength(SAMPLE_COUNT);
    expect(sampleDrops(5)).toEqual(drops);
    expect(countMatches(newRule(), drops)).toBe(drops.filter((d) => d.tier === 1).length);
    expect(countMatches({ ...newRule(), conditions: {} }, drops)).toBe(SAMPLE_COUNT);
  });

  test('moving keeps every rule and ignores a move over the edge', () => {
    const rules = ['a', 'b', 'c'].map(named);
    expect(moveRule(rules, 1, 0).map((r) => r.name)).toEqual(['b', 'a', 'c']);
    expect(moveRule(rules, 0, 2).map((r) => r.name)).toEqual(['b', 'c', 'a']);
    expect(moveRule(rules, 0, -1)).toBe(rules);
    expect(moveRule(rules, 2, 3)).toBe(rules);
  });

  test('the other end of the tier range follows, so a range is never empty', () => {
    expect(withTier({ tierMax: 2 }, 'tierMin', 4)).toEqual({ tierMin: 4, tierMax: 4 });
    expect(withTier({ tierMin: 5 }, 'tierMax', 3)).toEqual({ tierMin: 3, tierMax: 3 });
    expect(withTier({ tierMin: 2, tierMax: 3 }, 'tierMin', undefined)).toEqual({ tierMax: 3 });
  });

  test('values switch on and off; the last one off removes the condition', () => {
    const boots = withValue({}, 'kinds', 'boots');
    expect(boots).toEqual({ kinds: ['boots'] });
    expect(withValue(boots, 'kinds', 'head')).toEqual({ kinds: ['boots', 'head'] });
    expect(withValue(boots, 'kinds', 'boots')).toEqual({});
  });

  test('the filter names the preset its rules equal, else custom', () => {
    const { rules } = presetFilter('strict');
    expect(filterOf(rules).preset).toBe('strict');
    expect(filterOf(moveRule(rules, 0, 1)).preset).toBe('custom');
    expect(filterOf([]).preset).toBe('all');
    expect(filterOf(Array.from({ length: MAX_RULES }, newRule)).rules).toHaveLength(MAX_RULES);
  });

  test('a cycle button returns to its first value', () => {
    expect(following(['a', 'b'], 'a')).toBe('b');
    expect(following(['a', 'b'], 'b')).toBe('a');
  });
});
