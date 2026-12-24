import { expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { getAilmentState } from '../../../src/sim/systems/ailments';
import { type EnemyLiveState, getEnemyLiveState, setEnemyLiveState } from '../../../src/sim/systems/combat';
import { SMELTER_AURA_RADIUS } from '../../../src/sim/systems/enemyAuras';
import { ENEMY_STATS } from '../../../src/sim/tuning';
import { Enemy, Health, Position, Projectile } from '../../../src/sim/world/traits';
import { actions, invulnerable, must, placePlayer, player, refSim, spawn } from './helpers';

function calm(): SimInternal {
  const sim = refSim();
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  placePlayer(sim, 12, 12);
  invulnerable(sim, 0);
  return sim;
}

test('a drone zap pushes as far as the values of the drone say', () => {
  const sim = calm();
  spawn(sim, 'drone', 18, 12, { awake: true });
  let push: number | undefined;
  for (let i = 0; i < 300 && push === undefined; i++) {
    step(sim, actions());
    for (const e of sim.world.query(Projectile)) push = sim.projExtra.get(e)?.knockback;
  }
  expect(push).toBe(ENEMY_STATS.drone.knockback);
});

/** Largest burn build-up while a Smelter fights a hero held at this distance. */
function burnAt(distance: number): { burn: number; discharged: boolean } {
  const sim = calm();
  const e = spawn(sim, 'heretic', 12 + distance, 12, { awake: true });
  setEnemyLiveState(sim.world, e, {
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
    ...getEnemyLiveState(sim.world, e),
    archetypeId: 'foundry_smelter',
  } as EnemyLiveState);
  let burn = 0;
  let discharged = false;
  for (let i = 0; i < 900; i++) {
    const at = must(e.get(Position));
    placePlayer(sim, at.x - distance, at.z);
    player(sim).set(Health, { hp: 1000, max: 1000 });
    step(sim, actions());
    discharged ||= sim.events.some((ev) => ev.type === 'enemy_ability' && ev.action === 'crucible');
    burn = Math.max(burn, getAilmentState(sim).burn.buildup);
  }
  return { burn, discharged };
}

test('the heat discharge of the Smelter burns only inside the drawn aura', () => {
  const outside = burnAt(SMELTER_AURA_RADIUS + 0.5);
  expect(outside.discharged).toBe(true);
  expect(outside.burn).toBe(0);
  expect(burnAt(SMELTER_AURA_RADIUS - 0.5).burn).toBeGreaterThan(0);
});
