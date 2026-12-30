import { expect, test } from 'vitest';
import { reviews } from '../../../src/game/contracts/reviews';
import { operatorPlace } from '../../../src/game/game/reviewPeople';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { ATTENTION } from '../../../src/game/view/actors/hubNpcView/attention';
import { OPERATOR_MOTION } from '../../../src/game/view/level/stations/operatorMotion';
import { destroySim } from '../../../src/sim/create';
import { observeWorld } from '../../../src/sim/observations';
import { step } from '../../../src/sim/step';
import { noActions } from '../../../src/sim/world/actions';
import { lineOfSight, walkable } from '../../../src/sim/world/nav';
import { Player, Position } from '../../../src/sim/world/traits';

const JUMPS = [
  ['people-outpost-one', 'merchant'],
  ['people-outpost-two', 'gaffer'],
  ['people-outpost-three', 'gaffer'],
  ['people-outpost-four', 'supervisor'],
  ['people-outpost-five', 'merchant'],
] as const;

test.each(JUMPS)('%s starts near the operator, and no wall hides the hero', (id, kind) => {
  const review = reviews.find((r) => r.id === id);
  const { sim } = createStartState(
    { review, settings: DEFAULT_SETTINGS } as unknown as GameOptions,
    prepareReview,
  );
  try {
    const hero = sim.world.queryFirst(Player, Position)?.get(Position);
    const who = operatorPlace(sim, kind);
    if (!hero || !who) throw Error('nobody there');
    const away = { x: hero.x - who.x, z: hero.z - who.z };
    const far = Math.hypot(away.x, away.z);
    expect(walkable(sim.nav, hero.x, hero.z)).toBe(true);
    expect(far).toBeGreaterThan(OPERATOR_MOTION.notice);
    expect(far).toBeLessThan(7);
    // The camera stands in the direction (1, 1) of the hero. A wall hides what is less than 4 m behind it.
    for (let d = 0.5; d <= 4; d += 0.25)
      expect(walkable(sim.nav, hero.x + d * Math.SQRT1_2, hero.z + d * Math.SQRT1_2), `${d} m`).toBe(true);
    expect(lineOfSight(sim.nav, sim.level, hero.x, hero.z, who.x, who.z)).toBe(true);
  } finally {
    destroySim(sim);
  }
});

test('people-crew starts among the crew that walks', () => {
  const review = reviews.find((r) => r.id === 'people-crew');
  const { sim } = createStartState(
    { review, settings: DEFAULT_SETTINGS } as unknown as GameOptions,
    prepareReview,
  );
  try {
    const hero = sim.world.queryFirst(Player, Position)?.get(Position);
    if (!hero) throw Error('nobody there');
    expect(walkable(sim.nav, hero.x, hero.z)).toBe(true);
    step(sim, noActions());
    const near = observeWorld(sim).npcs.filter((n) => Math.hypot(n.x - hero.x, n.z - hero.z) < 7);
    expect(near.map((n) => n.id)).toEqual(expect.arrayContaining(['sweeper_0', 'courier_1', 'smoker_2']));
    // Nobody stands so near that the hero keeps them from their work.
    for (const n of near)
      expect(Math.hypot(n.x - hero.x, n.z - hero.z), n.id).toBeGreaterThan(ATTENTION.stop);
  } finally {
    destroySim(sim);
  }
});
