/** The jumps to the motion of the figures: K-04 alone, against one standin, and among six. */
import { expect, test } from 'vitest';
import { reviews } from '../../../src/game/contracts/reviews';
import { motionCastReviews } from '../../../src/game/contracts/reviewsMotionCast';
import { localSession } from '../../../src/game/contracts/simTransport';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { destroySim } from '../../../src/sim/create';
import { noActions } from '../../../src/sim/world/actions';
import { Enemy, Health, Player, Position } from '../../../src/sim/world/traits';

const CAST = motionCastReviews.map((r) => r.id);

const jump = (id: string) => {
  const opts = {
    review: reviews.find((r) => r.id === id),
    settings: DEFAULT_SETTINGS,
    seed: 7,
    scene: 'hub',
    testMode: false,
    useSaves: false,
  };
  return createStartState(opts as unknown as GameOptions, prepareReview).sim;
};

test.each([
  ['motion-hero', 0],
  ['motion-duel', 1],
  ['motion-fight', 6],
  ['motion-boss', 1],
  ['motion-baton', 0],
  ['motion-shotgun', 0],
  ['motion-rifle', 0],
  ...CAST.map((id) => [id, 1] as const),
] as const)('%s has %i attackers', (id, count) => {
  const sim = jump(id);
  expect([...sim.world.query(Enemy)].length).toBe(count);
  destroySim(sim);
});

test.each([
  'motion-hero',
  'motion-duel',
  'motion-boss',
  'motion-baton',
  'motion-shotgun',
  'motion-rifle',
  ...CAST,
])('%s stands in the open, away from lamps and furniture', (id) => {
  const sim = jump(id);
  const at = sim.world.queryFirst(Player, Position)?.get(Position);
  if (!at) throw Error('no hero');
  for (const t of [...sim.level.props, ...sim.level.lights])
    expect(Math.hypot(t.x - at.x, t.z - at.z)).toBeGreaterThan(3);
  const { exit } = sim.level;
  expect(Math.hypot(exit.x - at.x, exit.z - at.z)).toBeGreaterThan(12);
  destroySim(sim);
});

test('the enemy of the duel falls to the third blow', () => {
  const sim = jump('motion-duel');
  const hps: number[] = [];
  for (let i = 0; i < 900; i++) {
    const enemy = sim.world.queryFirst(Enemy, Position, Health);
    const hero = sim.world.queryFirst(Player, Position)?.get(Position);
    const at = enemy?.get(Position);
    const hp = enemy?.get(Health)?.hp ?? 0;
    if (hps.at(-1) !== hp) hps.push(hp);
    if (!at || !hero || hp <= 0) break;
    const near = Math.hypot(at.x - hero.x, at.z - hero.z) < 2.2;
    localSession(sim).stepFrame({ ...noActions(), attack: near, aimX: at.x, aimZ: at.z } as never);
  }
  expect(hps).toHaveLength(4);
  expect(hps.at(-1)).toBeLessThanOrEqual(0);
  destroySim(sim);
});
