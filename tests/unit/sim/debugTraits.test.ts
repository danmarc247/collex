import { expect, test } from 'vitest';
import { getEnemyLiveState } from '../../../src/sim/systems/combat';
import { readEnemyAuras } from '../../../src/sim/systems/enemyAuras';
import { Enemy, Health, Position, Run } from '../../../src/sim/world/traits';
import { actions, invulnerable, must, placePlayer, player, refSim, run, runState } from './helpers';

test('the volatile elite of the debug menu has the aura and the marked death blast', () => {
  const sim = refSim();
  sim.world.set(Run, { ...runState(sim), level: 12 });
  placePlayer(sim, 12, 12);
  invulnerable(sim, 600);
  run(
    sim,
    actions({
      commands: [{ type: 'spawn_enemy', kind: 'enforcer', elite: true, radius: 2, trait: 'volatile' }],
    }),
    1,
  );
  const e = must(sim.world.queryFirst(Enemy));
  expect(getEnemyLiveState(sim.world, e)).toMatchObject({
    archetypeId: 'slag_brute',
    act2Affixes: ['volatile'],
  });
  expect(must(getEnemyLiveState(sim.world, e)).spawnLevel).toBeGreaterThanOrEqual(10);
  expect(readEnemyAuras(sim.world)).toHaveLength(1);

  const at = must(e.get(Position));
  e.set(Health, { hp: 1, max: must(e.get(Health)).max });
  must(player(sim)).set(Position, { x: at.x - 1.2, z: at.z });
  const log = run(sim, actions({ attack: true, aimX: at.x, aimZ: at.z }), 150);
  const death = must(log.find(({ ev }) => ev.type === 'death')).tick;
  const mark = must(log.find(({ ev, tick: at }) => at >= death && ev.type === 'telegraph')).tick;
  const blast = must(log.find(({ ev, tick: at }) => at > mark && ev.type === 'explosion')).tick;
  expect(blast - mark).toBeGreaterThanOrEqual(48);
});
