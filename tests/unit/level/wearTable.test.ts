/** The wear table: every tileset is worn in its own way. */
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { FLOOR_SETS, TILESET_FLOOR } from '../../../src/game/view/level/floor/floorSurfaces';
import { chromaOf } from '../../../src/game/view/level/harmony/colour';
import { getWearAtlas, WEAR_ATLAS_SIZE } from '../../../src/game/view/level/harmony/wearAtlas';
import { RUST, SURFACE_WEAR } from '../../../src/game/view/level/harmony/wearTable';
import { TILESET_IDS, TILESETS } from '../../../src/game/view/level/tilesets';

/** Orange and brown: more red than blue by a third. */
const rusty = (hex: number) => {
  const c = new THREE.Color(hex);
  return c.r > c.b * 1.35;
};

// Scenario: Wear per Zone
test('each tileset has a row of its own, and no two are alike', () => {
  expect(Object.keys(SURFACE_WEAR).sort()).toEqual([...TILESET_IDS].sort());
  const rows = TILESET_IDS.map((id) => JSON.stringify([SURFACE_WEAR[id].floor, SURFACE_WEAR[id].wall]));
  expect(new Set(rows).size).toBe(TILESET_IDS.length);
  for (const id of TILESET_IDS) {
    const { floor, wall } = SURFACE_WEAR[id];
    const kinds = [floor.chips, floor.stains, floor.rust, floor.path, floor.dirt, floor.scuffs, floor.pencil];
    expect(kinds.filter((v) => v > 0).length, id).toBeGreaterThanOrEqual(3);
    expect(wall.runs + wall.chips + wall.damp + wall.scuffs + wall.pencil, id).toBeGreaterThan(0.4);
    for (const v of [...kinds, wall.runs, wall.rust, wall.chips, wall.damp, wall.scuffs, wall.pencil]) {
      expect(v, id).toBeGreaterThanOrEqual(0);
      expect(v, id).toBeLessThanOrEqual(1);
    }
  }
});

// Scenario: Wear per Zone
test('white Zones have pencil and grey scuffs, never rust; dark Zones have no pencil', () => {
  for (const id of TILESET_IDS) {
    const { floor, wall } = SURFACE_WEAR[id];
    if (!TILESETS[id].whiteMode) {
      expect(floor.pencil + wall.pencil, id).toBe(0);
      continue;
    }
    expect(floor.rust + wall.rust, id).toBe(0);
    expect(floor.pencil, id).toBeGreaterThan(0);
    expect(floor.scuffs, id).toBeGreaterThan(0);
    for (const color of [floor.scuffColor, floor.dirtColor, floor.pathColor, wall.scuffColor])
      expect(rusty(color), `${id} ${color.toString(16)}`).toBe(false);
  }
});

test('rust stays with iron, and is too dull for an attack warning', () => {
  const iron = TILESET_IDS.filter((id) => SURFACE_WEAR[id].floor.rust > 0);
  expect(iron.sort()).toEqual(['corroded_noir', 'ferrofluid_forge', 'hub_foundry']);
  expect(chromaOf(new THREE.Color(RUST))).toBeLessThan(0.07);
});

test('the finest layer of every floor has at least 512 pixels per metre', () => {
  for (const id of TILESET_IDS) {
    const metres = FLOOR_SETS[TILESET_FLOOR[id].set].tile / SURFACE_WEAR[id].detail.finer;
    expect(1024 / metres, id).toBeGreaterThanOrEqual(512);
  }
});

test('the baked picture holds four different kinds of wear and is made once', () => {
  const atlas = getWearAtlas();
  expect(getWearAtlas()).toBe(atlas);
  const { data } = atlas.image as { data: Uint8Array };
  const mean = [0, 1, 2, 3].map((c) => {
    let sum = 0;
    for (let i = c; i < data.length; i += 4) sum += data[i] ?? 0;
    return sum / WEAR_ATLAS_SIZE ** 2 / 255;
  });
  // Run marks and scuffs are rare; chips and stains fill the picture round the middle.
  for (const c of [0, 2]) expect(mean[c]).toBeLessThan(0.3);
  for (const c of [1, 3]) expect(Math.abs((mean[c] ?? 0) - 0.5)).toBeLessThan(0.12);
});
