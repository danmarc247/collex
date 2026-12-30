import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  addRule,
  compactLabel,
  createLootFilterCache,
  DEFAULT_LOOT_FILTER,
  evaluate,
  type LootRule,
  MAX_RULES,
  matchesPreset,
  parseLootFilter,
  presetFilter,
} from '../../src/game/lootFilter';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { generateItem } from '../../src/sim/items';
import type { Affix, Item, ItemKind, Tier } from '../../src/sim/items/types';
import { step } from '../../src/sim/step';
import { summarize } from '../../src/sim/summary';
import { spawnEnemy } from '../../src/sim/systems/combat';
import { inventory } from '../../src/sim/systems/internal';
import { spawnDrops } from '../../src/sim/systems/loot';
import { noActions } from '../../src/sim/world/actions';
import { Drop } from '../../src/sim/world/traits';

const item = (tier: Tier, kind: ItemKind, over: Partial<Item> = {}): Item => ({
  id: 1,
  kind,
  base: 'known_base',
  name: 'Test item',
  tier,
  level: 1,
  weaponClass: null,
  stats: {},
  affixes: [],
  effects: [],
  sockets: null,
  calibration: 0,
  flavor: '',
  value: 1,
  ...over,
});
const affix = (id: string, paradox = false): Affix => ({ id, stat: 'damage', value: 1, paradox });
const rule = (over: Partial<LootRule> = {}): LootRule => ({
  name: 'Rule',
  enabled: true,
  conditions: {},
  action: { label: 'hidden', beam: false, sound: 'none' },
  ...over,
});
const seen = new Set(['known_base']);
const FULL = { label: 'full', beam: true, sound: 'default' };
const hides = (r: LootRule, i: Item) => evaluate(i, [r], seen).label === 'hidden';

describe('Rule model', () => {
  test('Matching: tier and kind conditions both have to match', () => {
    const r = rule({ conditions: { tierMax: 2, kinds: ['boots', 'gloves'] } });
    expect(hides(r, item(2, 'boots'))).toBe(true);
    expect(hides(r, item(3, 'boots'))).toBe(false);
    expect(hides(r, item(2, 'head'))).toBe(false);
    expect(hides(rule({ conditions: { tierMin: 3 } }), item(2, 'boots'))).toBe(false);
  });

  test('Empty conditions match every item, also empty value lists', () => {
    expect(hides(rule(), item(1, 'weapon'))).toBe(true);
    expect(hides(rule({ conditions: { kinds: [], affixIds: [] } }), item(5, 'lens'))).toBe(true);
  });

  test('Affix condition, by id and by group', () => {
    const i = item(2, 'weapon', { affixes: [affix('flat_damage'), affix('plain_crit')] });
    expect(hides(rule({ conditions: { affixIds: ['flat_damage'] } }), i)).toBe(true);
    expect(hides(rule({ conditions: { affixIds: ['flat_armor'] } }), i)).toBe(false);
    expect(hides(rule({ conditions: { affixGroups: ['flat'] } }), i)).toBe(true);
    expect(hides(rule({ conditions: { affixGroups: ['refund'] } }), i)).toBe(false);
  });

  test('Base and weapon class conditions', () => {
    const gun = item(1, 'weapon', { weaponClass: 'shotgun' });
    expect(hides(rule({ conditions: { weaponClasses: ['shotgun'] } }), gun)).toBe(true);
    expect(hides(rule({ conditions: { weaponClasses: ['shotgun'] } }), item(1, 'boots'))).toBe(false);
    expect(hides(rule({ conditions: { bases: ['other'] } }), gun)).toBe(false);
  });

  test('Rule limit: a 33rd rule is refused', () => {
    const full = Array.from({ length: MAX_RULES }, () => rule());
    expect(MAX_RULES).toBe(32);
    expect(addRule(full, rule())).toBe(full);
    expect(addRule(full.slice(1), rule())).toHaveLength(32);
  });
});

describe('First match wins', () => {
  const hideLow = rule({ conditions: { tierMax: 2 } });
  const showGuns = rule({
    conditions: { weaponClasses: ['shotgun'] },
    action: { label: 'full', beam: true, sound: 'alert' },
  });
  const gun = item(2, 'weapon', { weaponClass: 'shotgun' });

  test('Order decides', () => expect(evaluate(gun, [hideLow, showGuns], seen).label).toBe('hidden'));
  test('Reordered', () =>
    expect(evaluate(gun, [showGuns, hideLow], seen)).toEqual({ label: 'full', beam: true, sound: 'alert' }));
  test('No rule matches', () => expect(evaluate(gun, [], seen)).toEqual(FULL));
  test('Disabled', () =>
    expect(evaluate(gun, [{ ...hideLow, enabled: false }, showGuns], seen).sound).toBe('alert'));
});

describe('Safety rules', () => {
  const hideAll = [rule()];
  test.each([
    ['Artifact is never hidden', item(6, 'weapon')],
    ['Paradox affix', item(5, 'weapon', { affixes: [affix('x', true)] })],
    ['First of a base', item(1, 'chest', { base: 'kevlar_rig' })],
  ])('%s', (_name, i) => {
    const r = evaluate(i, hideAll, seen);
    expect(r).toEqual({ label: 'full', beam: true, sound: 'none' });
  });

  test('A second item of the base is hidden', () => {
    const cache = createLootFilterCache(hideAll, seen);
    const rig = item(1, 'chest', { base: 'kevlar_rig' });
    expect(cache.get(1, rig).label).toBe('full');
    expect(cache.get(2, rig).label).toBe('hidden');
  });
});

describe('Presets and labels', () => {
  test('Strict preset', () => {
    const { rules } = presetFilter('strict');
    const at = (t: Tier) => evaluate(item(t, 'boots'), rules, seen);
    expect(at(1).label).toBe('hidden');
    expect(at(3).label).toBe('hidden');
    expect(at(4)).toMatchObject({ label: 'compact', sound: 'none' });
    expect(at(5)).toEqual({ label: 'full', beam: true, sound: 'alert' });
  });

  test.each([
    ['tier2', 1],
    ['tier3', 2],
  ] as const)('%s hides labels, beams and sounds up to tier %i', (id, top) => {
    const { rules } = presetFilter(id);
    const hidden = { label: 'hidden', beam: false, sound: 'none' };
    expect(evaluate(item(top, 'boots'), rules, seen)).toEqual(hidden);
    expect(evaluate(item((top + 1) as Tier, 'boots'), rules, seen)).toEqual(FULL);
  });

  test('Custom after edit', () => {
    const { rules } = presetFilter('tier2');
    expect(matchesPreset(rules)).toBe('tier2');
    expect(matchesPreset([{ ...(rules[0] as LootRule), enabled: false }])).toBe('custom');
  });

  test('Choosing a preset gives an independent copy', () => {
    (presetFilter('tier2').rules[0] as LootRule).name = 'edited';
    expect(matchesPreset(presetFilter('tier2').rules)).toBe('tier2');
  });

  test('Default hides nothing', () => {
    expect(DEFAULT_LOOT_FILTER).toEqual({ v: 1, preset: 'all', rules: [] });
    expect(matchesPreset([])).toBe('all');
  });

  test('Compact label', () => expect(compactLabel('Smuggled Speaker Hammer')).toBe('Speaker Hammer'));
});

describe('Persistence schema', () => {
  test('Round trip keeps rules and order', () => {
    const f = {
      v: 1 as const,
      preset: 'custom' as const,
      rules: ['a', 'b', 'c'].map((name) => rule({ name })),
    };
    expect(parseLootFilter(JSON.parse(JSON.stringify(f)))).toEqual(f);
  });
  test.each([
    ['missing', undefined],
    ['tierMin 9', { v: 1, preset: 'custom', rules: [rule({ conditions: { tierMin: 9 as Tier } })] }],
    ['33 rules', { v: 1, preset: 'custom', rules: Array.from({ length: 33 }, () => rule()) }],
    ['long name', { v: 1, preset: 'custom', rules: [rule({ name: 'x'.repeat(25) })] }],
  ])('%s gives the default', (_n, raw) => expect(parseLootFilter(raw)).toEqual(DEFAULT_LOOT_FILTER));
});

describe('Evaluation count', () => {
  test('Once per drop, and once more each when the rules change', () => {
    const cache = createLootFilterCache([rule()], seen);
    const frames = () => {
      for (let f = 0; f < 300; f++) for (let id = 0; id < 10; id++) cache.get(id, item(1, 'boots'));
    };
    frames();
    expect(cache.evaluations).toBe(10);
    cache.setRules([]);
    frames();
    expect(cache.evaluations).toBe(20);
  });

  test('A first-of-base drop stays shown when the rules change', () => {
    const cache = createLootFilterCache([], new Set());
    const i = item(1, 'boots');
    cache.get(1, i);
    cache.setRules([rule()]);
    expect(cache.get(1, i).label).toBe('full');
  });

  test('Results are shared objects, so evaluation allocates none', () => {
    const rules = [rule()];
    expect(evaluate(item(1, 'boots'), rules, seen)).toBe(evaluate(item(2, 'head'), rules, seen));
  });
});

describe('Simulation is unchanged', () => {
  /** Small arena, one enemy and one item every 300 steps: cheap, and drops are certain. */
  const play = (rules: readonly LootRule[]) => {
    const sim = createSim({ seed: 7, scene: 'reference' }) as SimInternal;
    const cache = createLootFilterCache(rules, seen);
    const a = noActions();
    let hidden = 0;
    try {
      for (let t = 0; t < 3600; t++) {
        if (t % 300 === 0) {
          spawnEnemy(sim, 'standin', 14, 12, { pack: t, elite: false, level: 1, awake: true });
          const base = generateItem(sim.rng.loot, inventory(sim.world), { tier: 1, level: 1, kind: 'boots' });
          spawnDrops(sim, 12, 12, [{ what: 'item', amount: 1, tier: 1, item: base }]);
        }
        a.moveX = [1, 0, -1, 0][(t >> 6) & 3] as number;
        a.moveZ = [0, 1, 0, -1][(t >> 6) & 3] as number;
        a.attack = t % 3 !== 0;
        step(sim, a);
        sim.world.query(Drop).forEach((e) => {
          const d = e.get(Drop);
          if (d?.item && cache.get(e.id(), d.item).label === 'hidden') hidden++;
        });
      }
      return { snapshot: summarize(sim), evaluations: cache.evaluations, hidden };
    } finally {
      destroySim(sim);
    }
  };

  test('Same snapshot after 3600 steps with the filter off and strict', () => {
    const strict = play(presetFilter('strict').rules);
    const off = play([]);
    expect(strict.snapshot).toEqual(off.snapshot);
    // The comparison means something only when the strict filter really hid drops.
    expect(strict.evaluations).toBeGreaterThanOrEqual(12);
    expect(strict.hidden).toBeGreaterThan(0);
    expect(off.hidden).toBe(0);
  });

  test('src/sim never imports the filter', () => {
    const root = join(process.cwd(), 'src/sim');
    expect(existsSync(root)).toBe(true);
    const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'));
    expect(files.filter((f) => /lootFilter/.test(readFileSync(join(root, f), 'utf8')))).toEqual([]);
  });
});
