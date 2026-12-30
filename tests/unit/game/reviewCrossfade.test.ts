import { expect, test } from 'vitest';
import { reviews } from '../../../src/game/contracts/reviews';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { resolveLandmarkPlacement } from '../../../src/game/view/level/stations/landmarkAnchor';
import { destroySim } from '../../../src/sim/create';
import { Enemy, Player, Position } from '../../../src/sim/world/traits';

// Scenario: A debug review shows all detail bands along one walkable sightline
test('detail-crossfade stages a crate, an enemy and a landmark along the hall', () => {
  const review = reviews.find((r) => r.id === 'detail-crossfade');
  expect(review).toBeDefined();
  const { sim } = createStartState(
    {
      review,
      settings: DEFAULT_SETTINGS,
      seed: 61,
      scene: 'stacks',
      testMode: false,
    } as unknown as GameOptions,
    prepareReview,
  );
  try {
    const hero = sim.world.queryFirst(Player, Position)?.get(Position);
    const enemy = sim.world.queryFirst(Enemy, Position)?.get(Position);
    const prop = sim.level.props.find((item) => item.kind === 'crate');
    const landmark = resolveLandmarkPlacement(sim.level);
    if (!hero || !enemy || !prop || !landmark) throw new Error('Crossfade review is missing a staged object');
    const distance = (point: { x: number; z: number }) => Math.hypot(point.x - hero.x, point.z - hero.z);
    expect(distance(enemy)).toBeGreaterThanOrEqual(22);
    expect(distance(enemy)).toBeLessThanOrEqual(26);
    expect(distance(prop)).toBeGreaterThanOrEqual(30);
    expect(distance(prop)).toBeLessThanOrEqual(33);
    expect(distance(landmark)).toBeGreaterThan(38);
    expect(sim.world.query(Enemy)).toHaveLength(1);
  } finally {
    destroySim(sim);
  }
});
