import { expect, test } from 'vitest';
import { reviews } from '../../../src/game/contracts/reviews';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { run } from '../../../src/sim/systems/internal';
import { noActions } from '../../../src/sim/world/actions';
import { Enemy, Player, Position } from '../../../src/sim/world/traits';

test.each([
  ['streak-dark', 8, 25],
  ['streak-white', 92, 100],
] as const)('%s starts at %i kills and a fight takes the chain past %i', (id, from, past) => {
  const review = reviews.find((r) => r.id === id);
  const opts = { review, settings: DEFAULT_SETTINGS, seed: 61, scene: 'stacks', testMode: false };
  const { sim } = createStartState(opts as unknown as GameOptions, prepareReview);
  try {
    expect(run(sim.world).streak).toBe(from);
    expect(sim.world.query(Enemy).length).toBeGreaterThan(past - from);
    let best = 0;
    for (let i = 0; i < 1500 && best < past; i++) {
      const at = sim.world.queryFirst(Player, Position)?.get(Position) ?? { x: 0, z: 0 };
      const near = [...sim.world.query(Enemy, Position)]
        .map((e) => e.get(Position) ?? at)
        .sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0];
      const far = !near || Math.hypot(near.x - at.x, near.z - at.z) > 2;
      const aim = near ? { aimX: near.x, aimZ: near.z } : {};
      step(sim, {
        ...noActions(),
        attack: !far,
        moveTo: far && near ? { x: near.x, z: near.z } : null,
        ...aim,
      });
      best = Math.max(best, run(sim.world).streak);
    }
    expect(best).toBeGreaterThanOrEqual(past);
  } finally {
    destroySim(sim);
  }
});
