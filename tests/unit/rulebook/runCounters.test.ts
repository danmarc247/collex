/** Rulebook progression, "Death logs an anomaly". */
import { expect, test } from 'vitest';
import { step } from '../../../src/sim/step';
import { AILMENT_DEFS, applyAilmentBuildup } from '../../../src/sim/systems/ailments';
import { Health } from '../../../src/sim/world/traits';
import { actions, makeSim, must, runState } from '../sim/helpers';

test('one death logs one anomaly, and the respawn adds none', () => {
  const sim = makeSim({ scene: 'tenement', skipPrologue: true });
  expect(runState(sim).fellFor).toBe(0);
  const hero = must(sim.player, 'player');
  hero.set(Health, { ...must(hero.get(Health), 'health'), hp: 1 });
  applyAilmentBuildup(sim, 'burn', AILMENT_DEFS.burn.threshold);
  for (let i = 0; i < 300 && runState(sim).flow !== 'dead'; i++) step(sim, actions());
  expect(runState(sim)).toMatchObject({ flow: 'dead', fellFor: 1 });
  step(sim, actions({ commands: [{ type: 'respawn' }] }));
  step(sim, actions());
  expect(runState(sim)).toMatchObject({ flow: 'playing', fellFor: 1 });
});
