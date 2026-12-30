/** The optional side room near the last pack of a replayed Zone, and the way back from it. */
import { afterEach, describe, expect, test } from 'vitest';
import { HEX_W } from '../../../../src/sim/core';
import { createSim, destroySim } from '../../../../src/sim/create';
import { levelRoute } from '../../../../src/sim/level';
import { createFloorCells } from '../../../../src/sim/level/floorCells';
import { SIDE_ROOM_WALK } from '../../../../src/sim/level/placement/sideRoom';
import { observeWorld } from '../../../../src/sim/observations';
import { step } from '../../../../src/sim/step';
import { deployRegisteredZone } from '../../../../src/sim/systems/campaignGate';
import { CAMPAIGN_ZONES } from '../../../../src/sim/systems/campaignXp';
import { getWorldFloorHazardsState } from '../../../../src/sim/systems/floorHazardState';
import { inventory, run, type SimInternal } from '../../../../src/sim/systems/internal';
import { readLateZoneHazards } from '../../../../src/sim/systems/lateZoneHazards';
import { readPowerCuts } from '../../../../src/sim/systems/replayContracts';
import { SIDE_ROOM } from '../../../../src/sim/systems/sideRoom';
import { noActions } from '../../../../src/sim/world/actions';
import { Drop, Enemy, Position, PrevPosition } from '../../../../src/sim/world/traits';
import { saveAt } from '../../fixtures/campaignRoute';
import { deployZone, descend, descentOf, killAll, summonBoss } from '../../fixtures/campaignRun';
import { type ContractId, setRunContractsForTests } from './kit';

const sims: SimInternal[] = [];
const drop = (sim: SimInternal) => {
  sims.splice(sims.indexOf(sim), 1);
  destroySim(sim);
};
afterEach(() => {
  for (const sim of [...sims]) drop(sim);
});

/** The last floor of a Zone. */
function lastFloor(
  zoneId: string,
  seed: number,
  cleared = 3,
  contracts: readonly ContractId[] = [],
): SimInternal {
  const save = saveAt(4, { cleared, level: 27 });
  save.seed = seed;
  const sim = createSim({ seed, scene: 'hub', save }) as SimInternal;
  sims.push(sim);
  setRunContractsForTests(sim, zoneId, contracts);
  deployZone(sim, zoneId);
  // Sectors I to III can start on any floor, which saves playing down to it.
  const floorIndex = descentOf(sim)?.totalFloors ?? 1;
  deployRegisteredZone(sim, zoneId, { floorIndex, ignoreZoneLocks: true });
  step(sim, noActions());
  for (;;) {
    const at = descentOf(sim);
    if (!at || at.currentFloor >= at.totalFloors) return sim;
    // Only the two trial Zones have a point on the floors before the last one.
    expect(sim.level.point?.kind ?? 'store').toMatch(/store|offer/);
    killAll(sim);
    step(sim, noActions());
    descend(sim);
  }
}
function find(kind: 'breach' | 'defence' | 'salvage'): SimInternal {
  for (let seed = 1; seed < 30; seed++) {
    const sim = lastFloor('bloom_gallery', seed);
    if (sim.level.point?.kind === kind) return sim;
    drop(sim);
  }
  throw new Error(`no ${kind}`);
}
const stand = (sim: SimInternal, away = 1.2) => {
  const { x, z } = sim.level.point ?? { x: 0, z: 0 };
  for (const trait of [Position, PrevPosition]) sim.player?.set(trait, { x: x + away, z });
};
const enemies = (sim: SimInternal) => [...sim.world.query(Enemy)];
const drops = (sim: SimInternal) => [...sim.world.query(Drop)].map((e) => e.get(Drop));
const awake = (sim: SimInternal) =>
  new Set(enemies(sim).flatMap((e) => (e.get(Enemy)?.awake ? [e.get(Enemy)?.pack] : [])));
const start = (sim: SimInternal) => step(sim, { ...noActions(), interact: true });

test('no jet, wire or circle of the floor reaches the place where the work is done', () => {
  let rooms = 0;
  for (const zone of ['bloom_gallery', 'triptych_monolith', 'white_void', 'splintered_web'])
    for (const seed of [1, 2, 3, 4]) {
      const sim = lastFloor(zone, seed, 3, ['blackout']);
      const { point } = sim.level;
      if (point) {
        rooms++;
        const gap = (x: number, z: number) => Math.hypot(x - point.x, z - point.z);
        const traps = getWorldFloorHazardsState(sim);
        const lines = [
          ...(traps?.pressureVents ?? []).map((v) => [
            v.x,
            v.z,
            v.x + v.dirX * v.range,
            v.z + v.dirZ * v.range,
          ]),
          ...(traps?.arcPylons ?? []).map((w) => [w.ax, w.az, w.bx, w.bz]),
        ] as [number, number, number, number][];
        expect(lines.length).toBeGreaterThan(0);
        for (const [ax, az, bx, bz] of lines)
          for (let t = 0; t <= 1; t += 0.05)
            expect(gap(ax + (bx - ax) * t, az + (bz - az) * t), `${zone} ${seed}`).toBeGreaterThan(
              SIDE_ROOM.salvage.radius,
            );
        expect(readPowerCuts(sim)?.hazards.length).toBeGreaterThan(0);
        for (const state of [readPowerCuts(sim), readLateZoneHazards(sim)])
          for (const c of state?.hazards ?? [])
            expect(gap(c.x, c.z), `${zone} ${seed}`).toBeGreaterThan(state?.spec.radius ?? 0);
      }
      drop(sim);
    }
  expect(rooms).toBeGreaterThan(10);
});

// Scenario: Near the last pack
test('most last floors hold one, a short walk from the last pack, off the way, with the same enemies', () => {
  let held = 0;
  let floors = 0;
  for (const { id } of CAMPAIGN_ZONES) {
    if (id === 'subdeck_media' || id === 'cyanotype_vault') continue;
    for (const seed of [1, 2]) {
      const sim = lastFloor(id, seed);
      floors++;
      const { level } = sim;
      const { point } = level;
      expect(enemies(sim).length, id).toBeGreaterThanOrEqual(150);
      expect(enemies(sim).length, id).toBeLessThanOrEqual(200);
      if (point) {
        held++;
        expect(['breach', 'defence', 'salvage']).toContain(point.kind);
        const grid = createFloorCells(level);
        const pack = level.spawns.filter((s) => s.pack === point.pack);
        expect(pack.length).toBeGreaterThan(1);
        const steps = grid.walk(pack.map(grid.cellOf), 60);
        const beside = grid.ring(grid.cellOf(point)).map((c) => steps.get(c) ?? Number.POSITIVE_INFINITY);
        expect(Math.min(...beside) * HEX_W, id).toBeLessThanOrEqual(SIDE_ROOM_WALK);
        expect(levelRoute(level).map(grid.cellOf)).not.toContain(grid.cellOf(point));
      }
      drop(sim);
    }
  }
  expect(held / floors).toBeGreaterThanOrEqual(0.8);
}, 120_000);

test('a first clear has no side room', () => {
  const sim = lastFloor('synaptic_cortex', 1, 2);
  expect(sim.level.point).toBeUndefined();
});

describe('in play', () => {
  test('breach: opens when its guards are dead, and pays materials and one stim', () => {
    const sim = find('breach');
    const { pack } = sim.level.point ?? { pack: -1 };
    step(sim, noActions());
    expect(observeWorld(sim).point?.guards.length).toBeGreaterThan(1);
    for (const e of enemies(sim)) if (e.get(Enemy)?.pack === pack) e.destroy();
    step(sim, noActions());
    expect(observeWorld(sim).point?.used).toBe(true);
    expect(drops(sim).map((d) => d?.what)).toEqual(['tape', 'stim']);
  });

  // Scenario: Hold the ring
  test.each(['defence', 'salvage'] as const)(
    '%s: starts with one press, wakes the nearest pack, pauses while the player is away, pays once',
    (kind) => {
      const sim = find(kind);
      const rule = SIDE_ROOM[kind];
      const count = enemies(sim).length;
      const xp = run(sim.world).xp;
      sim.god = true;
      stand(sim);
      step(sim, noActions());
      expect(observeWorld(sim).point).toMatchObject({ near: true, started: false, progress: 0 });
      const before = awake(sim);
      start(sim);
      expect(observeWorld(sim).point?.started).toBe(true);
      expect(awake(sim).size).toBeGreaterThan(before.size);
      expect(enemies(sim)).toHaveLength(count);
      // Only the waking counts here; nobody should be able to push the player out of the ring.
      for (const e of enemies(sim)) e.destroy();
      for (let i = 1; i < rule.holdSteps / 2; i++) {
        stand(sim);
        step(sim, noActions());
      }
      const half = observeWorld(sim).point?.progress ?? 0;
      expect(half).toBeGreaterThan(0.4);
      for (let i = 0; i < 100; i++) {
        stand(sim, rule.radius + 2);
        step(sim, noActions());
      }
      expect(observeWorld(sim).point?.progress).toBe(half);
      expect(drops(sim)).toEqual([]);
      const stims = inventory(sim.world).stims;
      for (let i = 0; i <= rule.holdSteps && !observeWorld(sim).point?.used; i++) {
        stand(sim);
        step(sim, noActions());
      }
      expect(observeWorld(sim).point).toMatchObject({ used: true, progress: 1 });
      const paid = [...drops(sim).map((d) => d?.what)];
      if (inventory(sim.world).stims > stims) paid.push('stim');
      expect(paid).not.toContain('item');
      expect(run(sim.world).xp).toBe(xp);
      start(sim);
      expect(observeWorld(sim).point?.used).toBe(true);
    },
  );

  test('leaving it alone changes nothing: the floor clears, and the exit opens beside the last fight', () => {
    const sim = find('defence');
    killAll(sim, [summonBoss(sim)]);
    step(sim, noActions());
    expect(run(sim.world).exitOpen).toBe(true);
    const at = sim.player?.get(Position) ?? { x: 0, z: 0 };
    expect(Math.hypot(at.x - sim.level.exit.x, at.z - sim.level.exit.z)).toBeLessThan(5 * HEX_W);
    expect(observeWorld(sim).point?.used).toBe(false);
  });
});
