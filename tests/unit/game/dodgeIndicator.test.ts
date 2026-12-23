import { expect, test } from 'vitest';
import { createCharacterFeed } from '../../../src/game/hudSync/character';
import { observeWorld } from '../../../src/sim/observations';
import { DODGE } from '../../../src/sim/tuning';
import { actions, refSim, run } from '../sim/helpers';

test('a roll with energy left keeps the HUD cooling until its cooldown ends', () => {
  const sim = refSim();
  const feed = createCharacterFeed();
  const vitals = () => feed.vitals(observeWorld(sim));
  expect(vitals().dodgeCooling).toBe(false);
  run(sim, actions({ dodge: true }), 1);
  expect(vitals().energy).toBeGreaterThanOrEqual(DODGE.cost);
  expect(vitals().dodgeCooling).toBe(true);
  run(sim, actions(), DODGE.steps);
  expect(vitals().dodgeCooling).toBe(true);
  run(sim, actions(), DODGE.cooldown);
  expect(vitals().dodgeCooling).toBe(false);
});
