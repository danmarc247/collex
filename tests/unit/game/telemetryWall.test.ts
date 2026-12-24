import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { buildTelemetryWallSnapshot } from '../../../src/game/contracts/outpostSnapshots';
import {
  clearedSector1Zones,
  nearTelemetryWall,
  TELEMETRY_WALL_SPOT,
} from '../../../src/game/contracts/telemetryWall';
import { createSim, destroySim } from '../../../src/sim/create';
import { SECTOR_01_ZONE_IDS } from '../../../src/sim/npc/hubProgression';
import { getSector1Progress } from '../../../src/sim/systems/flow';
import { PLAYER } from '../../../src/sim/tuning';
import { walkable } from '../../../src/sim/world/nav';
import type { Sim } from '../../../src/sim/world/sim';

const hub = { scene: 'hub', depth: 0 };

describe('telemetry wall of Outpost I', () => {
  let sim: Sim;
  beforeEach(() => {
    sim = createSim({ seed: 7, scene: 'hub' });
  });
  afterEach(() => destroySim(sim));

  test('hangs where the hero can stand in front of it, outside the reach of every station', () => {
    const front = { x: TELEMETRY_WALL_SPOT.x, z: TELEMETRY_WALL_SPOT.z + 0.8 };
    expect(walkable(sim.nav, front.x, front.z)).toBe(true);
    expect(walkable(sim.nav, front.x, TELEMETRY_WALL_SPOT.z - 0.6)).toBe(false);
    expect(nearTelemetryWall(hub, front)).toBe(true);
    for (const s of sim.level.stations) {
      expect(Math.hypot(s.x - front.x, s.z - front.z), s.kind).toBeGreaterThan(PLAYER.stationRange);
    }
  });

  test('is in reach only there', () => {
    expect(nearTelemetryWall(hub, sim.level.start)).toBe(false);
    expect(nearTelemetryWall({ scene: 'hub', depth: 1 }, TELEMETRY_WALL_SPOT)).toBe(false);
    expect(nearTelemetryWall({ scene: 'tenement', depth: 0 }, TELEMETRY_WALL_SPOT)).toBe(false);
  });

  test('board and panel light the same plaques, up to 3 of 3', () => {
    const same = (ids: readonly string[]) => {
      expect(clearedSector1Zones(sim)).toEqual(ids);
      expect(buildTelemetryWallSnapshot(sim).wall.clearedZoneIds).toEqual(ids);
    };
    same([]);
    const zones = getSector1Progress(sim).zones as Record<string, { status: string }>;
    (zones.cyanotype_vault as { status: string }).status = 'cleared';
    same(['cyanotype_vault']);
    for (const id of SECTOR_01_ZONE_IDS) (zones[id] as { status: string }).status = 'cleared';
    same(SECTOR_01_ZONE_IDS);
  });
});
