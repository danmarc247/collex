/** Spec ailment-effects: what the view and the sound learn about ailments on enemies. */
import { expect, test } from 'vitest';
import { AILMENT_BIT } from '../../../src/shared/ailments';
import { observeWorld } from '../../../src/sim/observations';
import { applyEnemyAilmentBuildup, COMBO_DETONATION_DEFS } from '../../../src/sim/systems/ailmentCombos';
import type { SimEvent } from '../../../src/sim/world/events';
import { Health } from '../../../src/sim/world/traits';
import { actions, refSim, run, spawn } from './helpers';

function burningTarget() {
  const sim = refSim();
  const enemy = spawn(sim, 'standin', 4, 4, { awake: false });
  enemy.set(Health, { hp: 1e6, max: 1e6 });
  const seen = () => observeWorld(sim).enemies.find((e) => e.id === Number(enemy));
  return { sim, enemy, seen };
}

test('a combo and its cloud are members of the event list', () => {
  const { sim, enemy } = burningTarget();
  sim.events.length = 0;
  applyEnemyAilmentBuildup(sim, enemy, 'poison', 100);
  applyEnemyAilmentBuildup(sim, enemy, 'burn', 100);
  // Narrowing by `type` is the point: this file does not compile without the typed events.
  const combo = sim.events.find((e): e is Extract<SimEvent, { type: 'ailmentCombo' }> => {
    return e.type === 'ailmentCombo';
  });
  const cloud = sim.events.find((e): e is Extract<SimEvent, { type: 'slagCloudSpawn' }> => {
    return e.type === 'slagCloudSpawn';
  });
  expect(combo?.combo).toBe('volatile_slag');
  expect(cloud?.radius).toBe(COMBO_DETONATION_DEFS.volatile_slag.aoeRadius);
  expect(combo?.cloudEntity).toBe(cloud?.cloudEntity);
});

test('a frame shows the active ailments of an enemy and none that are over', () => {
  const { sim, enemy, seen } = burningTarget();
  expect(seen()?.ailments).toBe(0);
  applyEnemyAilmentBuildup(sim, enemy, 'burn', 99);
  expect(seen()?.ailments).toBe(0);
  applyEnemyAilmentBuildup(sim, enemy, 'burn', 1);
  applyEnemyAilmentBuildup(sim, enemy, 'cryo', 100, undefined, { allowCombo: false });
  expect(seen()?.ailments).toBe(AILMENT_BIT.burn | AILMENT_BIT.cryo);
  run(sim, actions(), 241);
  expect(seen()?.ailments).toBe(0);
});

test('a frame shows the slag cloud with its time until it is gone', () => {
  const { sim, enemy } = burningTarget();
  applyEnemyAilmentBuildup(sim, enemy, 'poison', 100);
  applyEnemyAilmentBuildup(sim, enemy, 'burn', 100);
  expect(observeWorld(sim).slagClouds).toMatchObject([{ radius: 3.5, remainingSteps: 180 }]);
  run(sim, actions(), 90);
  expect(observeWorld(sim).slagClouds).toMatchObject([{ remainingSteps: 90 }]);
  run(sim, actions(), 90);
  expect(observeWorld(sim).slagClouds).toEqual([]);
});
