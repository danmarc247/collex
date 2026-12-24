import { expect, test, vi } from 'vitest';
import { warmCombat } from '../../../src/sim/combatWarmup';
import * as simulation from '../../../src/sim/step';
import { getEnemyLiveState } from '../../../src/sim/systems/enemies';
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

test('combat preparation exercises mixed enemy movement, a live strike and its aftermath through full steps', () => {
  const kinds = new Set<string>();
  let killed = false;
  let continued = false;
  let usedMoveTo = false;
  const step = simulation.step;
  const spy = vi.spyOn(simulation, 'step').mockImplementation((sim, input) => {
    if (input.moveTo) usedMoveTo = true;
    step(sim, input);
    for (const e of sim.world.query(Enemy))
      if (getEnemyLiveState(sim.world, e)) kinds.add(e.get(Enemy)?.kind ?? '');
    if (killed) continued = true;
    if (sim.world.get(Run)?.kills) killed = true;
  });
  try {
    const kills = warmCombat();
    expect(kinds).toEqual(new Set(['standin', 'runner', 'enforcer', 'heretic', 'drone']));
    expect(continued).toBe(true);
    expect(usedMoveTo).toBe(true);
    expect(kills).toBeGreaterThanOrEqual(20);
  } finally {
    spy.mockRestore();
  }
});
