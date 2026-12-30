import { expect, test, vi } from 'vitest';
import { createHeroLoadout } from '../../../src/game/view/actors/heroLoadout';
import { drawnJoints } from '../../../src/game/view/actors/heroStance';

test('chassis selects one distinct silhouette while retaining the same equipped armor', () => {
  const kit = createHeroLoadout(drawnJoints);
  const { geometry: g } = kit;
  const active = () => Array.from(g.index?.array.slice(0, g.drawRange.count) ?? []);
  const sets = new Set<number>();
  let armor: number[] | undefined;
  for (const profile of ['vanguard_breacher', 'arc_technician', 'optic_marksman'] as const) {
    kit.sync(profile);
    const base = active();
    expect(base.length).toBeGreaterThan(0);
    for (const v of base) expect(sets.has(v)).toBe(false);
    for (const v of base) sets.add(v);
    kit.sync(profile, { chest: { tier: 2 } });
    const indices = active();
    expect(indices.slice(0, base.length)).toEqual(base);
    const chest = indices.slice(base.length);
    expect(chest.length).toBeGreaterThan(0);
    if (armor) expect(chest).toEqual(armor);
    armor = chest;
  }
  kit.dispose();
});

test('same-tier replacements do not upload, tier changes recolor and removing armor restores the bare chassis', () => {
  const kit = createHeroLoadout(drawnJoints);
  const g = kit.geometry;
  const before = g.drawRange.count;
  const colors = g.getAttribute('color');
  const sync = (tier: 1 | 3) => kit.sync('vanguard_breacher', { boots: { tier } });
  expect(sync(1)).toBe(true);
  const version = g.index?.version;
  const original = colors.array.slice();
  expect(sync(1)).toBe(false);
  expect(g.index?.version).toBe(version);
  expect(sync(3)).toBe(true);
  expect(colors.array).not.toEqual(original);
  kit.sync('vanguard_breacher');
  expect(g.drawRange.count).toBe(before);
  const dispose = vi.fn();
  g.addEventListener('dispose', dispose);
  kit.dispose();
  expect(dispose).toHaveBeenCalledOnce();
});
