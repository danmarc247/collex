import type { Entity } from 'koota';
import { afterEach, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { parseSave, toSave } from '../../../src/sim/save';
import {
  ensureBuiltInSectorsRegistered,
  registerSectorModule,
  resetContentRegistry,
  type SectorModule,
} from '../../../src/sim/sectors';
import { step } from '../../../src/sim/step';
import { registerLiveBoss } from '../../../src/sim/systems/bossChoreography';
import { spawnEnemy } from '../../../src/sim/systems/combat';
import { loadLevel, offeredResume, resumeFloor } from '../../../src/sim/systems/flow';
import { gateZones } from '../../../src/sim/systems/gateZones';
import type { Sim } from '../../../src/sim/world/sim';
import { Health, Inventory, Run } from '../../../src/sim/world/traits';
import { actions, equipWeapon, inv, makeSim, must, runState } from '../sim/helpers';

const zoneId = 'annex_ring';
const sectorId = 'annex';
const progress = (cleared = false) => ({ cleared });

/** A single-floor sector with a real enemy. Only the fixture defines the reward and gate condition. */
function annex(): SectorModule<ReturnType<typeof progress>> {
  const cleared = new WeakSet<object>();
  const bosses = new WeakMap<object, Entity>();
  const active = (sim: Sim) => sim.level.zoneId === zoneId;
  const complete = (sim: Sim) => cleared.has(sim.world);
  return {
    id: sectorId,
    order: 6,
    displayName: 'Annex',
    hub: {
      id: 'annex_hub',
      hubIndex: 6,
      sectorId,
      displayName: 'Annex',
      nextSectorGate: { targetHubId: 'archive', isUnlocked: complete },
    },
    zones: [{ id: zoneId, tilesetId: 'reference', targetLevel: 1, sectorId }],
    bossArchetypeId: 'understudy',
    createInitialProgress: progress,
    parseProgress: (raw) =>
      progress(typeof raw === 'object' && raw !== null && 'cleared' in raw && raw.cleared === true),
    readFromSim: (sim) => progress(complete(sim)),
    writeToSim(sim, p) {
      if (p.cleared) cleared.add(sim.world);
      else cleared.delete(sim.world);
    },
    getHudSummary(sim) {
      const done = complete(sim);
      return {
        sectorId,
        displayName: 'Annex',
        clearanceKey: String(done),
        clearedZones: done ? [zoneId] : [],
        bossDefeatedCount: Number(done),
        totalZones: 1,
        nextGateUnlocked: done,
      };
    },
    travel: {
      active,
      status: (sim, id) =>
        id === zoneId
          ? { floors: 1, status: complete(sim) ? 'cleared' : 'uncleared', unlocked: true, nextFloor: 1 }
          : null,
      deploy(sim, id) {
        if (id !== zoneId || complete(sim)) return false;
        const s = sim as SimInternal;
        loadLevel(s, 'reference', 0);
        s.level.zoneId = zoneId;
        s.level.stations.push({ kind: 'exit', rot: 0, ...s.level.exit });
        const boss = spawnEnemy(s, 'understudy', 12, 13.4, {
          pack: 9999,
          level: 1,
          elite: false,
          hpMult: 0.001,
        });
        registerLiveBoss(s, boss, { external: true });
        bosses.set(s.world, boss);
        s.world.set(Run, { ...runState(s), exitOpen: false });
        return true;
      },
      checkpoint() {},
      onDeath() {},
      playedFloor: (sim) => (active(sim) && !complete(sim) ? { zoneId, floor: 1 } : undefined),
      exit(sim) {
        if (!active(sim) || !complete(sim)) return false;
        loadLevel(sim as SimInternal, 'hub', 5);
        return true;
      },
    },
    onStep(sim) {
      const boss = bosses.get(sim.world);
      if (!boss || !active(sim) || complete(sim)) return;
      if (sim.world.has(boss) && (boss.get(Health)?.hp ?? 0) > 0) return;
      cleared.add(sim.world);
      must(sim.world.get(Inventory)).currencies.redactions += 11;
      sim.world.set(Run, { ...must(sim.world.get(Run)), exitOpen: true });
    },
  };
}

afterEach(resetContentRegistry);

test('Playable test extension uses registered travel, combat, extraction, save and reload', () => {
  ensureBuiltInSectorsRegistered();
  const mod = registerSectorModule(annex());
  const sim = makeSim({ scene: 'hub', depth: 5 });
  equipWeapon(sim, 'halberd');
  expect(gateZones(sim, 5).map((z) => z.id)).toEqual([zoneId]);
  const deploy = actions({ commands: [{ type: 'deploy_zone', zoneId }] });
  step(sim, deploy);
  expect(sim.level.zoneId).toBe(zoneId);
  expect(mod.hub.nextSectorGate?.isUnlocked(sim)).toBe(false);
  step(sim, actions({ interact: true }));
  expect(sim.level.zoneId).toBe(zoneId);
  const resume = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
  expect(resume?.resume).toEqual({ zoneId, floor: 1 });
  const player = makeSim({ scene: 'hub', save: must(resume) });
  expect(offeredResume(player)).toEqual({ zoneId, floor: 1 });
  expect(resumeFloor(player)).toBe(true);
  const before = inv(player).currencies.redactions;
  for (let tick = 0; tick < 120 && !runState(player).exitOpen; tick++)
    step(player, actions({ attack: true, aimX: 12, aimZ: 13.4 }));
  expect(runState(player).kills).toBe(1);
  expect(inv(player).currencies.redactions).toBe(before + 11);
  expect(mod.hub.nextSectorGate?.isUnlocked(sim)).toBe(false);
  expect(mod.hub.nextSectorGate?.isUnlocked(player)).toBe(true);
  step(player, actions({ interact: true }));
  expect(runState(player)).toMatchObject({ scene: 'hub', depth: 5 });
  const save = must(parseSave(JSON.parse(JSON.stringify(toSave(player)))));
  expect(save.resume).toBeUndefined();
  const restored = makeSim({ scene: 'hub', save });
  expect(mod.getHudSummary(restored)).toMatchObject({
    bossDefeatedCount: 1,
    clearedZones: [zoneId],
    nextGateUnlocked: true,
  });
  expect(inv(restored).currencies.redactions).toBe(before + 11);
  expect(mod.hub.nextSectorGate?.isUnlocked(restored)).toBe(true);
});
