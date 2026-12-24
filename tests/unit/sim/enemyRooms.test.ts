import { describe, expect, test } from 'vitest';
import { worldToHex } from '../../../src/sim/core';
import { buildLevel, roomAt, roomInMetres } from '../../../src/sim/level';

describe('rooms (cells) and world positions (metres)', () => {
  test('every enemy finds the room it was generated in, for 20 seeds', () => {
    let checked = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const level = buildLevel('tenement', seed, 1);
      for (const s of level.spawns) {
        if (!level.rooms.some((r) => r.id === s.room)) continue;
        const found = roomAt(level.rooms, s.x, s.z);
        const own = level.rooms.find((r) => r.id === s.room);
        const { col, row } = worldToHex(s.x, s.z);
        const inOwn = own && col >= own.x && col < own.x + own.w && row >= own.y && row < own.y + own.h;
        expect(inOwn, `seed ${seed}, spawn in room ${s.room}`).toBe(true);
        expect(found, `seed ${seed}, spawn in room ${s.room}`).not.toBeNull();
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(200);
  });

  test('the centre of a room in metres lies in that room', () => {
    const level = buildLevel('tenement', 7, 1);
    for (const room of level.rooms) {
      const { x, z } = roomInMetres(room);
      const { col, row } = worldToHex(x, z);
      expect(col >= room.x && col < room.x + room.w && row >= room.y && row < room.y + room.h).toBe(true);
    }
  });
});
