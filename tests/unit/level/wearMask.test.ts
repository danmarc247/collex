/** The baked picture of worn paths and dirt along the walls. */
import { expect, test } from 'vitest';
import { createWearMask } from '../../../src/game/view/level/floor/wearMask';
import { hexToWorld, worldToHex } from '../../../src/sim/core';
import { buildLevel, cellIndex, type Level, Tile } from '../../../src/sim/level';

function reader(level: Level) {
  const mask = createWearMask(level);
  const { width, height, data } = mask.texture.image as { width: number; height: number; data: Uint8Array };
  return {
    data,
    at(x: number, z: number, channel: number) {
      const px = Math.min(width - 1, Math.floor((x / mask.worldW) * width));
      const py = Math.min(height - 1, Math.floor((z / mask.worldH) * height));
      return (data[(py * width + px) * 4 + channel] ?? 0) / 255;
    },
  };
}

const level = buildLevel('tenement', 7, 1);

test('a path is worn from the start to the gate, and most of the floor is not on one', () => {
  const mask = reader(level);
  expect(mask.at(level.start.x, level.start.z, 0)).toBeGreaterThan(0.4);
  expect(mask.at(level.exit.x, level.exit.z, 0)).toBeGreaterThan(0.2);
  let worn = 0;
  let floor = 0;
  for (let row = 0; row < level.h; row++)
    for (let col = 0; col < level.w; col++) {
      if (level.tiles[cellIndex(level, col, row)] !== Tile.FLOOR) continue;
      const p = hexToWorld(col, row);
      floor++;
      if (mask.at(p.x, p.z, 0) > 0.4) worn++;
    }
  expect(worn / floor).toBeGreaterThan(0.04);
  expect(worn / floor).toBeLessThan(0.45);
});

test('dirt lies at the foot of the walls and not in the open', () => {
  const mask = reader(level);
  const open: number[] = [];
  const beside: number[] = [];
  for (let row = 5; row < level.h - 5; row++)
    for (let col = 5; col < level.w - 5; col++) {
      if (level.tiles[cellIndex(level, col, row)] !== Tile.FLOOR) continue;
      const p = hexToWorld(col, row);
      let nearest = 9;
      for (let a = 0; a < 12; a++)
        for (let r = 1; r <= 5; r++) {
          const angle = (a / 12) * Math.PI * 2;
          const c = worldToHex(p.x + Math.cos(angle) * r, p.z + Math.sin(angle) * r);
          if (level.tiles[cellIndex(level, c.col, c.row)] !== Tile.FLOOR) nearest = Math.min(nearest, r);
        }
      if (nearest === 1) beside.push(mask.at(p.x, p.z, 1));
      if (nearest >= 5) open.push(mask.at(p.x, p.z, 1));
    }
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  expect(mean(beside)).toBeGreaterThan(0.6);
  expect(mean(open)).toBeLessThan(0.05);
});

test('the same level gives the same picture', () => {
  expect(reader(level).data).toEqual(reader(level).data);
});
