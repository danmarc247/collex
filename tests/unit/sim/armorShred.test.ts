import { expect, test } from 'vitest';
import { step } from '../../../src/sim/step';
import {
  applyPlayerArmorShred,
  type EnemyLiveState,
  getEnemyLiveState,
  getPlayerArmorShredSteps,
  setEnemyLiveState,
  stepPlayerArmorShred,
} from '../../../src/sim/systems/combat';
import { Enemy, Health } from '../../../src/sim/world/traits';
import { actions, invulnerable, placePlayer, player, refSim, spawn } from './helpers';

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

/** The largest shred seen while a Slag Brute slams at a hero who stands still. */
function shredFromSlam(iframes: number): number {
  const sim = refSim();
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  placePlayer(sim, 12, 12);
  const brute = spawn(sim, 'enforcer', 13.2, 12, { awake: true });
  setEnemyLiveState(sim.world, brute, {
    spawnLevel: 1,
    frozenAtSpawn: true,
    role: 'trash',
    category: 'trash',
    affixes: [],
    strippedByAntiClump: false,
    affixHpMult: 1,
    affixDamageMult: 1,
    affixSpeedMult: 1,
    affixArmorBonus: 0,
    baseHpMult: 1,
    ...getEnemyLiveState(sim.world, brute),
    archetypeId: 'slag_brute',
  } as EnemyLiveState);
  let most = 0;
  for (let i = 0; i < 300; i++) {
    player(sim).set(Health, { hp: 1000, max: 1000 });
    invulnerable(sim, iframes);
    step(sim, actions());
    most = Math.max(most, getPlayerArmorShredSteps(sim.world));
  }
  return most;
}

test('the Slag Brute slam shreds armour when it lands, and not through dodge frames', () => {
  expect(shredFromSlam(0)).toBeGreaterThan(0);
  expect(shredFromSlam(30)).toBe(0);
});
