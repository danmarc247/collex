import { expect, test } from 'vitest';
import { worldToHex } from '../../../src/sim/core';
import { buildLevel } from '../../../src/sim/level/index';
import { SCATTER } from '../../../src/sim/level/scatterTuning';
import { Tile } from '../../../src/sim/level/schema';

test('twenty matched layouts per tileset respect room limits and keep white void sparse', () => {
  const density = new Map<string, number>();
  for (const id of ['corroded_noir', 'ferrofluid_forge', 'white_void', 'triptych_monolith'] as const) {
    let mean = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const level = buildLevel('tenement', seed, 0, id);
      const solid = new Set(
        level.props
          .filter((p) => p.solid)
          .map((p) => {
            const c = worldToHex(p.x, p.z);
            return c.row * level.w + c.col;
          }),
      );
      for (const room of level.rooms) {
        if (room.kind === 'corridor') continue;
        let floor = 0,
          occupied = 0;
        for (let y = room.y; y < room.y + room.h; y++)
          for (let x = room.x; x < room.x + room.w; x++) {
            const index = y * level.w + x;
            if (level.tiles[index] !== Tile.FLOOR) continue;
            floor++;
            if (solid.has(index)) occupied++;
          }
        expect(occupied, `${id} seed ${seed} room ${room.id}`).toBeLessThanOrEqual(
          floor * SCATTER[id].solidShareCap,
        );
      }
      const per100 = (100 * level.props.length) / level.tiles.filter((t) => t === Tile.FLOOR).length;
      mean += per100 / 20;
    }
    density.set(id, mean);
  }
  expect(density.get('white_void')).toBeLessThan(0.4 * (density.get('corroded_noir') ?? 0));
}, 60000);
