import { expect, test, vi } from 'vitest';
import { resolveReview, reviews } from '../../../src/game/contracts/reviews';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { destroySim } from '../../../src/sim/create';
import { inventory, run } from '../../../src/sim/systems/internal';
import { Enemy } from '../../../src/sim/traits';

test('review links require debug access, never test mode or unknown names', () => {
  expect(resolveReview('?review=walk', false)).toBeUndefined();
  expect(resolveReview('?debug=1&review=walk&test=1', true)).toBeUndefined();
  expect(resolveReview('?debug=1&review=unknown', true)).toBeUndefined();
  expect(resolveReview('?debug=1&review=walk', false)?.id).toBe('walk');
});
test('all jumps load a distinct, reproducible live preset without a character', () => {
  expect(new Set(reviews.map((r) => r.id)).size).toBe(reviews.length);
  for (const review of reviews) {
    const opts = {
      review,
      settings: DEFAULT_SETTINGS,
      seed: 61,
      scene: 'stacks',
      testMode: false,
      useSaves: true,
      get rawSave() {
        throw Error('read a save');
      },
    } as unknown as GameOptions;
    const { sim, seed, save, useSaves } = createStartState(opts);
    try {
      expect([seed, save, useSaves, sim.level.theme, run(sim.world).level], review.id).toEqual([
        7,
        null,
        false,
        'zone' in review ? 'tenement' : review.scene,
        review.level,
      ]);
      if ('zone' in review) expect(sim.level.zoneId).toBe(review.zone);
      expect(inventory(sim.world).equipped.weapon?.weaponClass ?? null).toBe(review.weapon);
      if (review.scene === 'foundry') expect(sim.world.query(Enemy).length).toBeGreaterThan(0);
    } finally {
      destroySim(sim);
    }
  }
});
test('review storage never touches real browser data', async () => {
  vi.resetModules();
  const access = vi.fn();
  vi.stubGlobal('location', { search: '?debug=1&review=walk' });
  vi.stubGlobal('localStorage', { getItem: access, setItem: access, removeItem: access });
  vi.stubGlobal('indexedDB', { open: access });
  try {
    const storage = await import('../../../src/game/storage');
    const roster = await import('../../../src/game/rosterStorage');
    roster.saveRoster(roster.loadRoster());
    await storage.storeSettings(await storage.loadSettings());
    await storage.loadRawSave();
    await storage.listStorageKeys();
    expect(access).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    vi.resetModules();
  }
});
