/** openspec: hud-widgets, chip for lost armor: the loss ends with the hero's death and in another place. */
import { expect, test } from 'vitest';
import { applyPlayerArmorShred, getPlayerArmorShredSteps } from '../../../src/sim/systems/combat';
import { loadLevel } from '../../../src/sim/systems/flowState';
import { playerDies } from '../../../src/sim/systems/playerDeath';
import { refSim } from './helpers';

test('lowered armor does not go along into another Zone or an Outpost', () => {
  const sim = refSim();
  for (const scene of ['foundry', 'hub'] as const) {
    applyPlayerArmorShred(sim, 180);
    expect(getPlayerArmorShredSteps(sim.world)).toBe(180);
    loadLevel(sim, scene, 0);
    expect(getPlayerArmorShredSteps(sim.world), scene).toBe(0);
  }
});

test('death ends the loss of armor', () => {
  const sim = refSim();
  applyPlayerArmorShred(sim, 180);
  playerDies(sim);
  expect(getPlayerArmorShredSteps(sim.world)).toBe(0);
});
