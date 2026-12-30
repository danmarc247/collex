import { expect, test } from 'vitest';
import { bossDisplayName } from '../../../../src/game/contracts/bossName';
import type { Review } from '../../../../src/game/contracts/reviews';
import { entranceReviews } from '../../../../src/game/contracts/reviewsEntrance';
import { bossEntrances } from '../../../../src/game/game/bossEntrance/entrances';
import { SIGHT } from '../../../../src/game/game/bossEntrance/startRule';
import { lineIsOpen } from '../../../../src/game/game/bossEntrance/view';
import { prepareReview } from '../../../../src/game/game/reviewStart';
import { createStartState } from '../../../../src/game/game/startState';
import type { GameOptions } from '../../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../../src/game/hud/state';
import { destroySim } from '../../../../src/sim/create';
import { observeWorld } from '../../../../src/sim/observations';
import { step } from '../../../../src/sim/step';
import { noActions } from '../../../../src/sim/world/actions';

test('every boss has a jump where it waits out of sight and is met on the way to it', () => {
  const met = new Set<string>();
  for (const review of entranceReviews) {
    const opts = {
      review: review as Review,
      settings: DEFAULT_SETTINGS,
      seed: 1,
      scene: null,
      testMode: false,
      rawSave: null,
    };
    const { sim } = createStartState(opts as unknown as GameOptions, prepareReview);
    try {
      const look = () => {
        const seen = observeWorld(sim);
        const hero = seen.players[0]?.position;
        const boss = seen.enemies.find((row) => row.boss);
        if (!hero || !boss) throw Error(review.id);
        const [a, b] = [hero, boss.position].map((p) => ({ x: p.x ?? 0, z: p.z ?? 0 })) as [
          { x: number; z: number },
          { x: number; z: number },
        ];
        return { a, b, boss, apart: Math.hypot(a.x - b.x, a.z - b.z) };
      };
      const first = look();
      expect(first.apart, review.id).toBeGreaterThan(SIGHT);
      met.add(bossDisplayName(first.boss.live?.archetypeId, sim.level.tilesetId, ''));
      // A look around first: it stays where it is until the player comes. The last boss comes by itself.
      if (review.id !== 'entrance-pale') {
        for (let i = 0; i < 300; i++) step(sim, noActions());
        expect(look().apart, `${review.id} waits`).toBeGreaterThan(SIGHT);
      }
      const walk = {
        ...noActions(),
        moveX: (first.b.x - first.a.x) / first.apart,
        moveZ: (first.b.z - first.a.z) / first.apart,
      };
      let seenAt = 0;
      for (let i = 1; i < 240 && !seenAt; i++) {
        step(sim, walk);
        const { a, b, boss, apart } = look();
        if (boss.enemy.awake && apart <= SIGHT && lineIsOpen(sim.level, a, b)) seenAt = i;
      }
      expect(seenAt, `${review.id} met`).toBeGreaterThan(0);
      expect(observeWorld(sim).enemies.filter((row) => row.boss).length, `${review.id} alone`).toBe(1);
    } finally {
      destroySim(sim);
    }
  }
  expect(met).toEqual(new Set(bossEntrances.map((e) => e.name)));
});
