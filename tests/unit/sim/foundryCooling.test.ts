import { expect, test } from 'vitest';
import { step } from '../../../src/sim/step';
import { noActions } from '../../../src/sim/world/actions';
import { cellAt, fillField, UNREACHABLE } from '../../../src/sim/world/nav';
import { deployZone, descend, descentOf, killAll } from '../fixtures/campaignRun';
import { makeSim, must, placePlayer } from './helpers';

test.each([7, 11, 23])('Sodium Lightbox seed %i has a reachable cooling pylon', (seed) => {
  const sim = makeSim({ scene: 'hub', seed });
  deployZone(sim, 'sodium_lightbox');
  for (;;) {
    const { nav, level } = sim;
    const distances = new Uint16Array(nav.walk.length);
    fillField(nav, cellAt(nav, level.start.x, level.start.z), distances, UNREACHABLE - 1);
    const pylon = must(sim.act2Hazards?.landmarks.find((l) => l.kind === 'heat_sink_pylon'));
    const cell = cellAt(nav, pylon.x, pylon.z);
    expect.soft(nav.walk[cell]).toBe(1);
    expect.soft(distances[cell]).toBeLessThan(UNREACHABLE);
    const state = must(sim.act2Hazards);
    state.thermalMeter = 90;
    placePlayer(sim, pylon.x, pylon.z);
    step(sim, noActions());
    expect(state.inLandmarkShield).toBe(true);
    expect(state.thermalMeter).toBeLessThan(90);
    const d = must(descentOf(sim));
    if (d.currentFloor >= d.totalFloors) break;
    killAll(sim);
    step(sim, noActions());
    descend(sim);
  }
});
