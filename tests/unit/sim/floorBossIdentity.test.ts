/** Every boss of a Zone, on every floor, is a boss of its own Sector (Collex-54r0). */
import type { Entity } from 'koota';
import { expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { ACT2_CAPSTONE_BOSS_SPEC } from '../../../src/sim/enemies/act2FoundryRoster/bosses.data';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import { step } from '../../../src/sim/step';
import { getLiveBossState, registerLiveBoss } from '../../../src/sim/systems/bossChoreography';
import {
  getLateFloorDescent,
  getSector1FloorDescent,
  getSector2FloorDescent,
  getSector3FloorDescent,
} from '../../../src/sim/systems/flow';
import { readGalleryRuntime } from '../../../src/sim/systems/zones/galleryRuntime';
import type { Command } from '../../../src/sim/world/actions';
import { Enemy, Health, Position } from '../../../src/sim/world/traits';
import { ROUTE, saveAt } from '../fixtures/campaignRoute';
import { actions, invulnerable, makeSim, must, placePlayer, refSim, run, spawn } from './helpers';

const DEPLOY = ['deploy_sector1_zone', 'deploy_sector2_zone', 'deploy_zone'];

const descentOf = (sim: SimInternal) =>
  must(
    getSector1FloorDescent(sim) ??
      getSector2FloorDescent(sim) ??
      getSector3FloorDescent(sim) ??
      getLateFloorDescent(sim),
  );

function clear(sim: SimInternal): void {
  for (const e of [...sim.world.query(Enemy, Health)]) e.destroy();
  step(sim, actions());
}

function useExit(sim: SimInternal): void {
  const triptych = readGalleryRuntime(sim)?.triptych;
  for (const id of triptych?.requiredSequence ?? []) {
    const m = must(triptych?.monoliths.find((x) => x.id === id));
    must(sim.player).set(Position, { x: m.x, z: m.z });
    step(sim, actions({ interact: true }));
    step(sim, actions());
  }
  placePlayer(sim, sim.level.exit.x, sim.level.exit.z);
  step(sim, actions());
  step(sim, actions({ interact: true }));
}

const bosses = (sim: SimInternal): Entity[] =>
  [...sim.world.query(Enemy)].filter((e) => must(e.get(Enemy)).kind === 'understudy');

const CASES = ROUTE.flatMap((stop, depth) => stop.zones.map((zone, index) => ({ stop, depth, zone, index })));

test.each(CASES)('$zone.id: floor bosses and the zone boss belong to it', ({ stop, depth, zone, index }) => {
  const sim = makeSim({ scene: 'hub', save: saveAt(stop.depth, { cleared: index }) });
  const floorBossName = must(TILESET_ECOLOGIES[zone.id]).boss.name;
  // the last zone of Sector II ends with the boss of the whole Sector
  const zoneBossName = zone.id === 'amber_dew' ? ACT2_CAPSTONE_BOSS_SPEC.name : floorBossName;
  const check = (e: Entity, bossName: string) =>
    expect(getLiveBossState(sim.world, e)).toMatchObject({ sector: depth + 1, zoneKnown: true, bossName });
  invulnerable(sim);
  const gate = must(sim.level.stations.find((s) => s.kind === 'gate'));
  placePlayer(sim, gate.x, gate.z);
  step(sim, actions());
  step(
    sim,
    actions({ commands: [{ type: DEPLOY[depth] ?? 'deploy_zone', zoneId: zone.id } as unknown as Command] }),
  );

  let floorBosses = 0;
  for (;;) {
    const d = descentOf(sim);
    expect(d.zoneId).toBe(zone.id);
    invulnerable(sim);
    step(sim, actions());
    for (const e of bosses(sim)) {
      floorBosses++;
      check(e, floorBossName);
      if (stop.sector === 'sector2') {
        // Floor guards use their zone boss identity. Only the last summon
        // in Amber Dew is the sector capstone.
        const bossId = ['monolith_arbiter', 'copper_oxide_king', 'amber_hydra'][index];
        expect(sim.sector2EntityMeta?.[e], zone.id).toMatchObject({
          zoneId: zone.id,
          bossId,
          archetypeId: bossId,
          isBoss: true,
          isCapstone: false,
          affixes: [],
          act2Affixes: [],
          spawnLevel: must(e.get(Enemy)).level,
        });
      }
    }
    clear(sim);
    if (d.currentFloor === d.totalFloors) break;
    useExit(sim);
  }
  // the tenement floors of Sector I end in an elite room
  expect(floorBosses > 0).toBe(depth > 0);
  run(sim, actions(), 130);
  expect(bosses(sim)).toHaveLength(1);
  check(must(bosses(sim)[0]), zoneBossName);
});

test('a zone without a boss of its own is an error, not the first boss of Sector I', () => {
  const sim = refSim();
  const boss = spawn(sim, 'understudy', 12, 9);
  expect(() => registerLiveBoss(sim, boss, { zoneId: 'no_such_zone' })).toThrow('no_such_zone');
});
