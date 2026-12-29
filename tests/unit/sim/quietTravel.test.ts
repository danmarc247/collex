import { expect, test } from 'vitest';
import { hexToWorld } from '../../../src/sim/core';
import { enemyStep } from '../../../src/sim/systems/enemies/step';
import { updateFlow } from '../../../src/sim/world/nav';
import { Clock, Enemy, Velocity } from '../../../src/sim/world/traits';
import { deployZone, enemiesOf } from '../fixtures/campaignRun';
import { makeSim, player, playerPos, spawn } from './helpers';

test('Close a quiet gap', () => {
  const sim = makeSim({ scene: 'hub', skipPrologue: true });
  deployZone(sim, 'corroded_noir');
  for (const e of enemiesOf(sim)) e.destroy();
  const p = playerPos(sim);
  updateFlow(sim.nav, p.x, p.z);
  const packAt = (steps: number) => {
    const cell = sim.nav.dist.findIndex((d, i) => {
      const pt = hexToWorld(i % sim.nav.w, Math.floor(i / sim.nav.w));
      return d === steps * 2 && Math.hypot(pt.x - p.x, pt.z - p.z) > 9.5;
    });
    expect(cell).toBeGreaterThan(0);
    const pt = hexToWorld(cell % sim.nav.w, Math.floor(cell / sim.nav.w));
    return spawn(sim, 'standin', pt.x, pt.z, { pack: steps + 900 });
  };
  const near = packAt(13),
    next = packAt(16);
  for (let i = 20; i < 26; i++) packAt(i);
  sim.levelKills = 1;
  sim.lastKillTick = 0;
  sim.world.set(Clock, { tick: 180 });
  player(sim).set(Velocity, { x: 0, z: 0 });
  enemyStep(sim);
  expect(near.get(Enemy)?.awake).toBe(false);
  player(sim).set(Velocity, { x: 3, z: 0 });
  enemyStep(sim);
  expect(near.get(Enemy)?.awake).toBe(true);
  enemyStep(sim);
  expect(next.get(Enemy)?.awake).toBe(false);
});
