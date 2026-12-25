/** What a floor started ends with it: bosses, their queued effects, enemy ailments and chassis combat state (Collex-jzwq). */
import { expect, test } from 'vitest';
import { buildLevel } from '../../../src/sim/level';
import { getEnemyAilmentState } from '../../../src/sim/systems/ailmentCombos';
import { getWorldState } from '../../../src/sim/systems/ailmentCombos/state';
import { getAilmentState } from '../../../src/sim/systems/ailments';
import {
  getActiveLiveBossTelegraphs,
  getActivePhaseShiftRings,
  getLiveBossState,
  registerLiveBoss,
} from '../../../src/sim/systems/bossChoreography';
import { getWorldBossStore } from '../../../src/sim/systems/bossChoreography/state';
import { getChassisCombatState } from '../../../src/sim/systems/combat/combatModifiers';
import { enterLevel, loadLevel } from '../../../src/sim/systems/flowState';
import { Enemy } from '../../../src/sim/world/traits';
import { actions, refSim, run, spawn } from './helpers';

test('a boss left behind takes its record, telegraphs and queued effects with it', () => {
  const sim = refSim();
  const boss = spawn(sim, 'understudy', 14, 12, { awake: true });
  registerLiveBoss(sim, boss, { zoneId: 'ferrofluid_forge' });
  const store = getWorldBossStore(sim.world);
  store.pendingAddSpawns.push({
    zoneId: 'ferrofluid_forge',
    addKind: 'slag_brute',
    count: 3,
    originX: 12,
    originZ: 12,
    level: 5,
  } as (typeof store.pendingAddSpawns)[number]);
  store.pendingAttackEffects.push({
    bossEntity: Number(boss),
  } as (typeof store.pendingAttackEffects)[number]);

  loadLevel(sim, 'reference', 1);

  expect(getLiveBossState(sim.world, boss)).toBeUndefined();
  expect(getActiveLiveBossTelegraphs(sim.world)).toEqual([]);
  expect(getActivePhaseShiftRings(sim.world)).toEqual([]);
  expect(store.pendingAttackEffects).toEqual([]);
  run(sim, actions(), 1);
  expect(sim.world.query(Enemy)).toHaveLength(0);
});

test('bosses of the new floor keep their records', () => {
  const sim = refSim();
  const level = buildLevel('tenement', 7, 1);
  const [first, ...others] = level.spawns;
  if (!first) throw new Error('no spawns');
  level.spawns = [{ ...first, kind: 'understudy', species: undefined }, ...others];
  enterLevel(sim, level, 'tenement', 1);
  const bosses = [...sim.world.query(Enemy)].filter((e) => e.get(Enemy)?.kind === 'understudy');
  expect(bosses).toHaveLength(1);
  expect([...getWorldBossStore(sim.world).bosses.keys()]).toEqual(bosses);
});

test('enemy ailments end with the floor, the ailments of the hero do not', () => {
  const sim = refSim();
  getEnemyAilmentState(sim, spawn(sim, 'standin', 14, 12)).slots.burn.buildup = 40;
  getAilmentState(sim).burn.buildup = 30;
  loadLevel(sim, 'reference', 1);
  expect(getWorldState(sim).enemies.size).toBe(0);
  expect(getAilmentState(sim).burn.buildup).toBe(30);
});

test('momentum, charge and the locked target do not cross floors', () => {
  const sim = refSim();
  const fresh = { ...getChassisCombatState(sim.world) };
  Object.assign(getChassisCombatState(sim.world), {
    momentumStacks: 3,
    lastMomentumTick: 0,
    capacitorStacks: 2,
    lockedTarget: spawn(sim, 'standin', 14, 12),
  });
  loadLevel(sim, 'reference', 1);
  expect(getChassisCombatState(sim.world)).toEqual(fresh);
});
