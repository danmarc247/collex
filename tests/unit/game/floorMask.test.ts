import { describe, expect, test } from 'vitest';
import { createFloorMask } from '../../../src/game/view/level/floor/floorMask';
import { FLOOR } from '../../../src/game/view/level/tuning';
import { hexToWorld, hexWorldBounds } from '../../../src/sim/core';
import { type Level, Tile } from '../../../src/sim/level';
import { Surface } from '../../../src/sim/level/schema';

function sample(level: Level, col: number, row: number): number[] {
  const tex = createFloorMask(level);
  const { width, height, data } = tex.image as { width: number; height: number; data: Uint8Array };
  const { worldW, worldH } = hexWorldBounds(level.w, level.h);
  const p = hexToWorld(col, row);
  const px = Math.floor((p.x / worldW) * width);
  const py = Math.floor((p.z / worldH) * height);
  const o = (py * width + px) * 4;
  return [...data.slice(o, o + 4)];
}

describe('createFloorMask', () => {
  const w = 4;
  const h = 3;
  const tiles = new Uint8Array(w * h).fill(Tile.FLOOR);
  tiles[1 * w + 2] = Tile.WALL;
  const surface = new Uint8Array(w * h).fill(Surface.ASPHALT);
  surface[0] = Surface.CONCRETE;
  const level = { w, h, tiles, surface } as unknown as Level;
  const wetByte = (s: number) =>
    Math.round(Math.min(1, Math.max(0, ((FLOOR[s]?.wet ?? 0) + 0.6) / 1.4)) * 255);

  test('floor cells set R and encode surface wetness in G, including odd rows', () => {
    expect(sample(level, 1, 0)).toEqual([255, wetByte(Surface.ASPHALT), 0, 255]);
    expect(sample(level, 0, 0)[1]).toBe(wetByte(Surface.CONCRETE));
    expect(sample(level, 1, 1)[0]).toBe(255);
  });

  test('walls are masked out', () => {
    expect(sample(level, 2, 1)).toEqual([0, 0, 0, 255]);
  });
});
