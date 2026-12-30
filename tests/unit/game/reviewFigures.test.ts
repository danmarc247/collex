import { expect, test } from 'vitest';
import { reviews } from '../../../src/game/contracts/reviews';
import { localSession } from '../../../src/game/contracts/simTransport';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { destroySim } from '../../../src/sim/create';
import { noActions } from '../../../src/sim/world/actions';
import { lineOfSight, walkable } from '../../../src/sim/world/nav';
import { Enemy, Player, Position } from '../../../src/sim/world/traits';

test('noir-soldiers shows all three soldiers in the picture, and the two that fight close come nearer', () => {
  const review = reviews.find((r) => r.id === 'noir-soldiers');
  const { sim } = createStartState(
    { review, settings: DEFAULT_SETTINGS } as unknown as GameOptions,
    prepareReview,
  );
  try {
    const hero = sim.world.queryFirst(Player, Position)?.get(Position);
    if (!hero) throw Error('no hero');
    const seen = new Map<string, number>();
    for (const e of sim.world.query(Enemy, Position)) {
      const at = e.get(Position);
      const kind = e.get(Enemy)?.kind;
      if (!at || !kind) throw Error('no place');
      expect(walkable(sim.nav, at.x, at.z), kind).toBe(true);
      expect(lineOfSight(sim.nav, sim.level, hero.x, hero.z, at.x, at.z), kind).toBe(true);
      // The camera stands in the direction (1, 1) of the hero: more than 3 m that way is under the HUD.
      expect((at.x - hero.x + at.z - hero.z) * Math.SQRT1_2, kind).toBeLessThan(3);
      seen.set(kind, Math.hypot(at.x - hero.x, at.z - hero.z));
    }
    expect([...seen.keys()].sort()).toEqual(['enforcer', 'heretic', 'runner']);
    for (const far of seen.values()) expect(far).toBeLessThan(6.5);
    const nearest = new Map(seen);
    for (let i = 0; i < 180; i++) {
      localSession(sim).stepFrame(noActions());
      for (const e of sim.world.query(Enemy, Position)) {
        const at = e.get(Position);
        const kind = e.get(Enemy)?.kind;
        if (at && kind)
          nearest.set(kind, Math.min(nearest.get(kind) ?? 99, Math.hypot(at.x - hero.x, at.z - hero.z)));
      }
    }
    for (const kind of ['runner', 'enforcer'])
      expect(nearest.get(kind), kind).toBeLessThan((seen.get(kind) ?? 0) - 1);
  } finally {
    destroySim(sim);
  }
});
