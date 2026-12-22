import { describe, expect, test } from 'vitest';
import { ensureBuiltInSectorsRegistered } from '../../../src/sim/content/registerBuiltInSectors';
import { getZoneModule } from '../../../src/sim/content/registry';
import { hexToWorld, worldToHex } from '../../../src/sim/hex';
import { hashLevel, isFloor, type Level, placeName, validateLevel } from '../../../src/sim/level';
import {
  buildWetRoomFinale,
  FINALE_CHAIR,
  finaleOperativeStations,
} from '../../../src/sim/level/wetRoomFinale';
import { buildNav } from '../../../src/sim/nav';

const level = buildWetRoomFinale(7);
const floorAt = (x: number, z: number) => {
  const { col, row } = worldToHex(x, z);
  return isFloor(level, col, row);
};

describe('the finale arena', () => {
  test('48 by 48 cells, chair at the centre cell, start 16 m south of it', () => {
    expect([level.w, level.h]).toEqual([48, 48]);
    expect(FINALE_CHAIR).toEqual(hexToWorld(24, 24));
    expect(Math.abs(level.start.x - FINALE_CHAIR.x)).toBeLessThanOrEqual(0.6);
    expect(Math.abs(level.start.z - FINALE_CHAIR.z - 16)).toBeLessThanOrEqual(0.6);
    expect([level.zoneId, level.tilesetId]).toEqual(['wet_room_finale', 'wet_room_finale']);
  });

  test('Ring positions', () => {
    const stations = finaleOperativeStations();
    expect(stations).toHaveLength(12);
    stations.forEach((s, k) => {
      const a = (k * 30 * Math.PI) / 180;
      expect(
        Math.hypot(s.x - FINALE_CHAIR.x - 9 * Math.sin(a), s.z - FINALE_CHAIR.z - 9 * Math.cos(a)),
      ).toBeLessThan(0.6);
      expect(floorAt(s.x, s.z)).toBe(true);
    });
    const count = (kind: string) => stations.filter((s) => s.kind === kind).length;
    expect([count('standin'), count('heretic'), count('enforcer')]).toEqual([3, 3, 6]);
  });

  test('it carries its own name, not that of a Stacks floor', () => {
    expect(placeName('stacks', 0, level.tilesetId)).toBe('SUB-LEVEL 00 // CONDENSER PLENUM');
    expect(placeName('stacks', 3)).toBe('THE STACKS // FLOOR 3');
  });

  test('the only gate is the one the player came through', () => {
    expect(level.stations).toEqual([{ kind: 'exit', ...level.start, rot: 0 }]);
    expect(level.spawns).toEqual([]);
    // Everything else the validator asks of a sector holds.
    expect(validateLevel(level).errors).toEqual(['no exit room']);
  });

  test('the fight has room: open, flooded floor around the chair, which blocks the way', () => {
    const nav = buildNav(level);
    const chair = worldToHex(FINALE_CHAIR.x, FINALE_CHAIR.z);
    expect(nav.walk[chair.row * level.w + chair.col]).toBe(0);
    for (const s of [...finaleOperativeStations(), level.start]) {
      const c = worldToHex(s.x, s.z);
      expect(nav.walk[c.row * level.w + c.col]).toBe(1);
    }
    for (const p of level.props.filter((q) => q.solid))
      expect(Math.hypot(p.x - FINALE_CHAIR.x, p.z - FINALE_CHAIR.z)).toBeGreaterThan(14);
    const floor = level.tiles.flatMap((t, i) => (t === 1 ? [i] : []));
    const flooded = floor.filter((i) => level.surface[i] === 5).length;
    expect(flooded / floor.length).toBeGreaterThan(0.7);
  });

  test('nothing breaks the chair', () => {
    const chairs = level.props.filter((p) => p.kind === 'office_chair');
    expect(chairs).toHaveLength(1);
    expect(chairs[0]?.breakable).toBe(false);
  });

  test('hand-built: the layout does not depend on the seed, and the zone module serves it', () => {
    expect({ ...buildWetRoomFinale(99), seed: 7 }).toEqual(level);
    ensureBuiltInSectorsRegistered();
    const zone = getZoneModule('wet_room_finale');
    expect(hashLevel(zone?.buildLevel?.(7) as Level)).toBe(hashLevel(level));
    expect(hashLevel(level)).toBe('bcc0d671');
  });
});

test('Seated speaker: no lamp post stands in the ring of the fight', () => {
  const level = buildWetRoomFinale(7);
  for (const l of level.lights.filter((lamp) => lamp.kind !== 'tube')) {
    expect(Math.hypot(l.x - FINALE_CHAIR.x, l.z - FINALE_CHAIR.z)).toBeGreaterThan(14);
  }
});
