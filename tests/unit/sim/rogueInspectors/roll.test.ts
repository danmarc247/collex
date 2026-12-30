import { afterEach, describe, expect, test } from 'vitest';
import { roomAt, routeRooms } from '../../../../src/sim/level';
import { unsafeSpawn } from '../../../../src/sim/level/spawnSafety';
import { step } from '../../../../src/sim/step';
import { CAMPAIGN_ZONES } from '../../../../src/sim/systems/campaignXp';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import {
  INSPECTOR_NAMES,
  INSPECTOR_TECHNIQUES,
  readInspector,
  rollInspector,
} from '../../../../src/sim/systems/rogueInspectors';
import { noActions } from '../../../../src/sim/world/actions';
import { cellAt } from '../../../../src/sim/world/nav';
import { Enemy, Run } from '../../../../src/sim/world/traits';
import { saveAt } from '../../fixtures/campaignRoute';
import { deployZone, descend, descentOf, killAll } from '../../fixtures/campaignRun';
import { at, closeAll, replay, rivalOf, start, walkable } from './kit';

afterEach(closeAll);

/** Walks down all floors and reads the rival of each. */
function floors(sim: SimInternal, each: (floor: number) => void): void {
  for (;;) {
    const descent = descentOf(sim);
    if (!descent) throw new Error('no descent');
    each(descent.currentFloor);
    if (descent.currentFloor >= descent.totalFloors) return;
    killAll(sim);
    step(sim, noActions());
    descend(sim);
  }
}

describe('the roll of a run', () => {
  test('is the same for the same seed, and every technique, name and floor turns up', () => {
    const rolls = Array.from({ length: 600 }, (_, seed) => rollInspector(seed, 4, INSPECTOR_TECHNIQUES));
    expect(rolls).toEqual(
      Array.from({ length: 600 }, (_, seed) => rollInspector(seed, 4, INSPECTOR_TECHNIQUES)),
    );
    const met = rolls.filter((r) => r !== null);
    expect(met.length / rolls.length).toBeGreaterThan(0.4);
    expect(met.length / rolls.length).toBeLessThan(0.6);
    expect(new Set(met.map((r) => r.technique))).toEqual(new Set(INSPECTOR_TECHNIQUES));
    expect(new Set(met.map((r) => r.floor))).toEqual(new Set([1, 2, 3, 4]));
    expect(new Set(met.map((r) => r.name)).size).toBe(Object.values(INSPECTOR_NAMES).flat().length);
  });

  test('puts one rival at most on the floors of a run, on the floor the seed names', () => {
    let met = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const sim = replay(seed, 'splintered_web');
      const seen: number[] = [];
      floors(sim, (floor) => {
        if (readInspector(sim)?.phase === 'ahead') seen.push(floor);
      });
      expect(seen.length, `seed ${seed}`).toBeLessThanOrEqual(1);
      met += seen.length;
      closeAll();
    }
    expect(met).toBeGreaterThan(0);
    expect(met).toBeLessThan(8);
  });
});

describe('the elite whose place a rival takes', () => {
  test.each(INSPECTOR_TECHNIQUES)(
    '%s: an elite of the floor, on the clear path, safe and reachable',
    (technique) => {
      for (const zoneId of [
        'corroded_noir',
        'ferrofluid_forge',
        'polarized_prism',
        'white_void',
        'splintered_web',
      ]) {
        const sim = replay(3, zoneId, { technique, floor: 1 });
        const rival = rivalOf(sim);
        const { level, nav } = sim;
        const spot = at(rival);
        const spawn = level.spawns.find((s) => Math.hypot(s.x - spot.x, s.z - spot.z) < 0.3);
        expect(spawn, zoneId).toMatchObject({ elite: true });
        expect(spawn?.contractElite).toBeUndefined();
        expect(spawn?.support).toBeUndefined();
        expect(rival.get(Enemy)).toMatchObject({ elite: true, awake: false });
        expect(unsafeSpawn(level, spot, level.start)).toBe(false);
        const from = roomAt(level.rooms, level.start.x, level.start.z)?.id ?? -1;
        const to = roomAt(level.rooms, level.exit.x, level.exit.z)?.id ?? -1;
        const count = Math.max(...level.rooms.map((r) => r.id)) + 1;
        expect(routeRooms(count, level.links, from, to)).toContain(spawn?.room);
        expect(nav.walk[cellAt(nav, spot.x, spot.z)]).toBe(1);
        expect(walkable(sim, spot)).toBe(true);
        closeAll();
      }
    },
  );
});

describe('floors without a rival', () => {
  test('first clears have none, whatever is ordered', () => {
    const sim = start(saveAt(4, { cleared: 1, level: 25 }));
    deployZone(sim, 'astrolabe_abyss');
    floors(sim, () => expect(readInspector(sim)).toBeNull());
  });

  test('outposts, Zone 0 and the finale have none', () => {
    const sim = start(saveAt(4, { cleared: 3, level: 30 }));
    expect(sim.world.get(Run)?.scene).toBe('hub');
    expect(readInspector(sim)).toBeNull();
    for (const zoneId of ['wet_room_finale', 'zone0_prologue'])
      expect(CAMPAIGN_ZONES.some((z) => z.id === zoneId)).toBe(false);
    step(sim, { ...noActions(), commands: [{ type: 'deploy_zone', zoneId: 'wet_room_finale' }] });
    expect(readInspector(sim)).toBeNull();
  });
});
