import { expect, test, vi } from 'vitest';
import { type Review, resolveReview, reviews } from '../../../src/game/contracts/reviews';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { resolveTileset } from '../../../src/game/view/level/tilesets';
import { noActions } from '../../../src/sim/actions';
import { destroySim } from '../../../src/sim/create';
import { hexToWorld } from '../../../src/sim/hex';
import { step } from '../../../src/sim/step';
import { inventory, run } from '../../../src/sim/systems/internal';
import { LATE_HAZARDS, readLateZoneHazards } from '../../../src/sim/systems/lateZoneHazards';
import { getSkillLoadout } from '../../../src/sim/systems/skills';
import { Enemy, Health, Player, Position } from '../../../src/sim/traits';

const SECTOR_ONE = ['corroded_noir', 'cyanotype_vault'];

function expectedTheme(review: Review) {
  if ('look' in review) return SECTOR_ONE.includes(review.look) ? 'tenement' : 'foundry';
  if ('hazard' in review) return 'foundry';
  return 'zone' in review ? 'tenement' : review.scene;
}

test('review links require debug access, never test mode or unknown names', () => {
  expect(resolveReview('?review=walk')?.id).toBe('walk');
  expect(resolveReview('?review=walk&test=1')).toBeUndefined();
  expect(resolveReview('?review=unknown')).toBeUndefined();
  expect(resolveReview('?debug=1&review=walk')?.id).toBe('walk');
});
test('all jumps load a distinct, reproducible live preset without a character', () => {
  expect(new Set(reviews.map((r) => r.id)).size).toBe(reviews.length);
  expect(reviews.flatMap((r) => ('hazard' in r ? [r.hazard] : [])).sort()).toEqual(
    Object.keys(LATE_HAZARDS).sort(),
  );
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
      if ('hazard' in review) {
        expect(sim.level.tilesetId).toBe(review.hazard);
        const hazard = readLateZoneHazards(sim)?.hazards[0];
        expect(hazard).toBeDefined();
        expect(sim.world.queryFirst(Player, Position)?.get(Position)).toMatchObject({
          x: hazard?.x,
          z: hazard?.z,
        });
        expect(sim.world.query(Enemy).length).toBe(0);
        const actions = noActions();
        let warned = false;
        for (let i = 0; i < 420; i++) {
          step(sim, actions);
          warned ||= hazard?.phase === 'warning';
        }
        expect(warned, review.id).toBe(true);
        expect(hazard?.cycle, review.id).toBeGreaterThan(0);
      } else expect(readLateZoneHazards(sim)).toBeUndefined();
      expect([seed, save, useSaves, sim.level.theme, run(sim.world).level], review.id).toEqual([
        review.seed,
        null,
        false,
        expectedTheme(review),
        review.level,
      ]);
      if ('look' in review) expect(sim.level.tilesetId).toBe(review.look);
      if (review.id === 'dialogue-room') {
        expect(resolveTileset(sim.level).id).toBe('corroded_noir');
        expect(sim.world.query(Enemy).length).toBe(0);
        expect(sim.level.rooms).toHaveLength(1);
      }
      if (review.id === 'grade-sodium') expect(resolveTileset(sim.level).id).toBe('sodium_lightbox');
      if (review.id === 'light-collapse') expect(resolveTileset(sim.level).id).toBe('hub_collapse');
      if (review.id === 'action-gear') {
        expect(getSkillLoadout(sim).slots.map((slot) => slot.skillId)).toEqual([
          'rebar_sweep',
          'telemetry_ping',
          'arc_discharge',
          'hydraulic_surge',
        ]);
        expect(inventory(sim.world).items).toHaveLength(13);
      }
      if (review.id === 'skill') {
        const arc = getSkillLoadout(sim).slots.find((slot) => slot.skillId === 'arc_discharge');
        expect(arc?.sourceItemId).toBe(inventory(sim.world).equipped.weapon?.id);
      }
      if (review.id === 'burst') expect(sim.world.query(Enemy).length).toBe(30);
      if (review.id === 'health') {
        const hero = sim.world.queryFirst(Player, Health);
        const h = hero?.get(Health);
        if (!hero || !h) throw Error('Missing health');
        expect(h.hp / h.max).toBeCloseTo(0.25, 1);
        step(sim, { ...noActions(), commands: [{ type: 'useStim' }] });
        expect((hero.get(Health)?.hp ?? 0) / h.max).toBeGreaterThan(0.3);
      }
      if ('room' in review)
        expect(sim.world.queryFirst(Player, Position)?.get(Position)).toMatchObject(hexToWorld(52, 119));
      if ('zone' in review) {
        expect(sim.level.zoneId).toBe(review.zone);
        expect(inventory(sim.world).stims, review.id).toBe(0);
        expect(sim.world.query(Enemy).length).toBe(3);
        expect(sim.prologue?.prologueCompleted).toBe(false);
      }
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
  vi.stubGlobal('location', { search: '?review=walk' });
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
