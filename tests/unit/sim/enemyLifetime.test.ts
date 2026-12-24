import { expect, test } from 'vitest';
import { getEnemyBaseHpMult, getEnemyLiveState, spawnEnemy } from '../../../src/sim/systems/combat';
import { liveEnemies } from '../../../src/sim/systems/combat/enemyState';
import { initializeLiveEnemies } from '../../../src/sim/systems/enemies';
import { loadLevel } from '../../../src/sim/systems/flow';
import { Enemy } from '../../../src/sim/world/traits';
import { makeSim, refSim } from './helpers';

test('despawning without a kill releases live state and spawn multipliers in the owning world', () => {
  const sim = refSim(13);
  const spawn = () => spawnEnemy(sim, 'enforcer', 4, 4, { elite: false, level: 2, pack: 1, hpMult: 2 });
  const a = spawn();
  const b = spawn();
  initializeLiveEnemies(sim);
  expect(getEnemyBaseHpMult(sim.world, a)).toBe(2);
  expect(getEnemyLiveState(sim.world, a)).toBeDefined();
  a.destroy();
  expect.soft(getEnemyLiveState(sim.world, a)).toBeUndefined();
  expect.soft(getEnemyBaseHpMult(sim.world, a)).toBe(1);
  expect(getEnemyLiveState(sim.world, b)).toBeDefined();
  b.remove(Enemy);
  expect.soft(getEnemyLiveState(sim.world, b)).toBeUndefined();
  expect.soft(getEnemyBaseHpMult(sim.world, b)).toBe(1);
});

test('returning to the hub does not accumulate abandoned enemy records across floors', () => {
  const sim = makeSim({ seed: 11, scene: 'hub', skipPrologue: true });
  for (let i = 0; i < 3; i++) {
    loadLevel(sim, 'tenement', 0);
    initializeLiveEnemies(sim);
    const count = sim.world.query(Enemy).length;
    expect(count).toBeGreaterThan(0);
    expect(liveEnemies(sim.world)?.size).toBe(count);
    loadLevel(sim, 'hub', 0);
    expect(sim.world.query(Enemy)).toHaveLength(0);
    expect(liveEnemies(sim.world)?.size).toBe(0);
  }
});
