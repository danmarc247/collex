import { expect, test } from 'vitest';
import { warmCombat } from '../../../src/sim/combatWarmup';
import { Clock, Enemy, Run } from '../../../src/sim/world/traits';
import { refSim } from './helpers';

test('combat preparation hits and kills in a disposable world and leaves live state alone', () => {
  const live = refSim();
  const before = [live.world.get(Clock), live.world.get(Run), live.events.slice()];
  // Koota has a 16-world ceiling. Leaking the scratch world breaks this loop.
  for (let i = 0; i < 17; i++) expect(warmCombat()).toBeGreaterThan(0);
  expect([live.world.get(Clock), live.world.get(Run), live.events]).toEqual(before);
  expect(live.world.query(Enemy)).toHaveLength(0);
});
