/** The baked picture of worn paths and dirt along the walls. */
import { expect, test } from 'vitest';
import { createWearMask } from '../../../src/game/view/level/floor/wearMask';
import { hexToWorld, worldToHex } from '../../../src/sim/core';
import { buildLevel, buildPrologueCorridorLevel, cellIndex, type Level, Tile } from '../../../src/sim/level';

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

/** One straight passage, and an empty bay separated from it by a wall. */
function passage(tilesetId: string, halfWidth: number, props: Level['props'] = []) {
  const w = 30;
  const h = 20;
  const row = 8;
  const plan: Level = {
    ...level,
    w,
    h,
    tilesetId,
    props,
    rooms: [],
    stations: [],
    tiles: Array.from({ length: w * h }, (_, i) => {
      const y = Math.floor(i / w);
      return Math.abs(y - row) <= halfWidth || y >= 15 ? Tile.FLOOR : Tile.WALL;
    }),
    start: hexToWorld(3, row),
    exit: hexToWorld(26, row),
  };
  const mask = reader(plan);
  const mid = hexToWorld(14, row);
  return (z: number, channel = 0) => mask.at(mid.x, mid.z + z, channel);
}

test.each(['corroded_noir', 'subdeck_media', 'cyanotype_vault'])(
  '%s: foot traffic clears the pinch point but leaves grime in the empty bay',
  (id) => {
    const narrow = passage(id, 0);
    expect(narrow(0, 0)).toBeGreaterThan(0.65);
    expect(narrow(0, 1)).toBeLessThan(0.54);
    expect(narrow(7, 0)).toBe(0);
    expect(narrow(7, 1)).toBeGreaterThan(0.6);
  },
);

test('the street has broad worn shoulders, the archive a narrower path and the media deck paired tracks', () => {
  const street = passage('corroded_noir', 5);
  const archive = passage('cyanotype_vault', 5);
  const deck = passage('subdeck_media', 5);
  expect(street(1)).toBeGreaterThan(archive(1) + 0.1);
  expect(deck(0.6)).toBeGreaterThan(deck(0) + 0.1);
  expect(deck(-0.6)).toBeGreaterThan(deck(0) + 0.1);
  for (const mask of [street, archive, deck]) expect(mask(3)).toBe(0);
});

test('the street track bends around solid equipment and leaves the floor under it dirty', () => {
  const prop = { ...hexToWorld(14, 8), kind: 'barrel', rot: 0, solid: true, breakable: false } as const;
  const clear = passage('corroded_noir', 5);
  const blocked = passage('corroded_noir', 5, [prop]);
  expect(blocked(0)).toBeLessThan(clear(0) * 0.4);
  expect(blocked(0, 1)).toBeGreaterThan(0.65);
  expect(Math.max(blocked(-2), blocked(2), blocked(-3), blocked(3))).toBeGreaterThan(0.55);
  expect(passage('corroded_noir', 5, [{ ...prop, solid: false }])(0)).toBe(clear(0));
});

test('the introductory corridor keeps its original wear even under the street look', () => {
  const intro = buildPrologueCorridorLevel();
  expect(reader({ ...intro, tilesetId: 'corroded_noir' }).data).toEqual(reader(intro).data);
});

test.each(['corroded_noir', 'subdeck_media', 'cyanotype_vault'] as const)(
  '%s: busy paths stay a minority of the floor and baking leaves the deployment untouched',
  (id) => {
    const plan = { ...buildLevel('tenement', 7, 0, id), tilesetId: id };
    const before = JSON.stringify(plan);
    const mask = reader(plan);
    let floor = 0;
    let worn = 0;
    for (const [index, tile] of plan.tiles.entries()) {
      if (tile !== Tile.FLOOR) continue;
      const p = hexToWorld(index % plan.w, Math.floor(index / plan.w));
      floor++;
      if (mask.at(p.x, p.z, 0) > 0.4) worn++;
    }
    expect(worn / floor).toBeGreaterThan(0.04);
    expect(worn / floor).toBeLessThan(0.45);
    expect(JSON.stringify(plan)).toBe(before);
  },
);
