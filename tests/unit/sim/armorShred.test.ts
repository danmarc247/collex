import { expect, test } from 'vitest';
import {
  applyPlayerArmorShred,
  getPlayerArmorShredSteps,
  stepPlayerArmorShred,
} from '../../../src/sim/systems/combat';
import { refSim } from './helpers';

test('armor shred refreshes to the longer duration instead of stacking, and runs out at zero', () => {
  const sim = refSim();
  applyPlayerArmorShred(sim, 3);
  applyPlayerArmorShred(sim, 2);
  expect(getPlayerArmorShredSteps(sim.world)).toBe(3);
  applyPlayerArmorShred(sim, 5.9);
  expect(getPlayerArmorShredSteps(sim.world)).toBe(5);
  for (let i = 0; i < 8; i++) stepPlayerArmorShred(sim);
  expect(getPlayerArmorShredSteps(sim.world)).toBe(0);
  applyPlayerArmorShred(sim, -4);
  expect(getPlayerArmorShredSteps(sim.world)).toBe(0);
});

test('armor shred does not leak between sims', () => {
  const a = refSim(1);
  const b = refSim(2);
  applyPlayerArmorShred(a, 10);
  expect(getPlayerArmorShredSteps(b.world)).toBe(0);
});
