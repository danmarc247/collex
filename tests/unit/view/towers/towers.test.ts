/** Spec monolith-scale: towers around the ground and bars of light, on the real floors of each Zone that has them. */
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { CAMERA } from '../../../../src/game/camera';
import { reviews } from '../../../../src/game/contracts/reviews';
import { prepareReview } from '../../../../src/game/game/reviewStart';
import { spotAmongTowers } from '../../../../src/game/game/reviewTowers';
import { createStartState } from '../../../../src/game/game/startState';
import type { GameOptions } from '../../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../../src/game/hud/state';
import { createFloorMask } from '../../../../src/game/view/level/floor/floorMask';
import { ZONE_PALETTES } from '../../../../src/game/view/level/harmony/zonePalettes';
import { createGlowDecals } from '../../../../src/game/view/level/lights/glowDecals';
import { keepClear } from '../../../../src/game/view/level/litter/keepClear';
import { LITTER, type ZoneTileset } from '../../../../src/game/view/level/litter/litterTable.data';
import { type Disc, isOpen } from '../../../../src/game/view/level/roots/sites';
import { createMonoliths } from '../../../../src/game/view/level/towers';
import { barLamps, placeBars } from '../../../../src/game/view/level/towers/lightBars';
import { sightCut } from '../../../../src/game/view/level/towers/sightLine';
import { MOST_TOWERS } from '../../../../src/game/view/level/towers/towerMaterial';
import {
  createTowers,
  loadTowerParts,
  type PartShapes,
  partShapes,
  trianglesOf,
} from '../../../../src/game/view/level/towers/towersView';
import { TOWER_FILE, TOWER_ROWS } from '../../../../src/game/view/level/towers/towerTable';
import { createLevelUniforms } from '../../../../src/game/view/level/uniforms';
import { hexToWorld } from '../../../../src/sim/core';
import { destroySim } from '../../../../src/sim/create';
import { clearOfWalls, type Level, Tile } from '../../../../src/sim/level';
import { Enemy } from '../../../../src/sim/world/traits';
import { zoneSim } from '../litter/zoneSims';

const uniforms = { focus: uniform(new THREE.Vector3()) } as never;
/** The tallest boss stands about 4.2 m (scale 2.45 of a 1.7 m figure). */
const BOSS = 4.2;
let parts: PartShapes;

beforeAll(async () => {
  const file = readFileSync(`public/${TOWER_FILE}`);
  const { scene } = await new GLTFLoader().parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer,
    '',
  );
  parts = partShapes(scene);
});

function floors(level: Level) {
  const out: { x: number; z: number }[] = [];
  for (let row = 0; row < level.h; row++)
    for (let col = 0; col < level.w; col++)
      if (level.tiles[row * level.w + col] === Tile.FLOOR) out.push(hexToWorld(col, row));
  return out;
}

/** Whether the line from the player to the camera runs through a tower that ends at `top`. */
function crosses(
  tower: Disc,
  top: number,
  player: { x: number; z: number },
  eye: { x: number; y: number; z: number },
): boolean {
  const [dx, dz] = [eye.x - player.x, eye.z - player.z];
  const long = Math.hypot(dx, dz);
  const along = ((tower.x - player.x) * dx + (tower.z - player.z) * dz) / long;
  const side = Math.abs((tower.x - player.x) * dz - (tower.z - player.z) * dx) / long;
  if (side >= tower.radius) return false;
  const half = Math.sqrt(tower.radius ** 2 - side ** 2);
  const [enter, leave] = [Math.max(0, along - half), Math.min(long, along + half)];
  if (enter >= leave) return false;
  // Lowest where the line enters on the side of the player.
  return CAMERA.lookAtY + ((eye.y - CAMERA.lookAtY) * enter) / long < top - 1e-3;
}

test('every campaign tileset has a skyline and hubs have none', () => {
  expect(Object.keys(TOWER_ROWS).sort()).toEqual(Object.keys(LITTER).sort());
});

describe.each(Object.keys(TOWER_ROWS) as ZoneTileset[])('%s', (id) => {
  const row = TOWER_ROWS[id];
  if (!row) throw new Error('Missing row');

  // Scenario: A Zone has its towers
  test('stand outside the walkable ground, in one draw call and at most 25,000 triangles', () => {
    const sim = zoneSim(id);
    const view = createTowers(sim.level, id, parts, uniforms);
    if (!view) throw new Error('Missing towers');
    expect(view.towers.length).toBeGreaterThan(40);
    expect(view.towers.length).toBeLessThan(MOST_TOWERS);
    expect(view.mesh.isMesh && !Array.isArray(view.mesh.material)).toBe(true);
    expect((view.mesh.geometry.index?.count ?? 0) / 3).toBeLessThanOrEqual(25_000);
    expect(view.mesh.castShadow).toBe(false);
    // Every corner of the shape, not only the circle around a tower.
    const at = view.mesh.geometry.getAttribute('position');
    const open = new Set<string>();
    for (let i = 0; i < at.count; i++)
      if (isOpen(sim.level, at.getX(i), at.getZ(i))) open.add(`${at.getX(i)} ${at.getZ(i)}`);
    expect([...open]).toEqual([]);
    view.dispose();
    destroySim(sim);
  });

  test('one mass, in two halves side by side, is far larger than the boss and stands near the gate', () => {
    const sim = zoneSim(id);
    const view = createTowers(sim.level, id, parts, uniforms);
    const mass = view?.towers.filter((t) => t.part.startsWith('mass')) ?? [];
    expect(mass.map((t) => t.part)).toEqual(['massleft', 'massright']);
    const box = new THREE.Box3().setFromBufferAttribute(
      parts.massleft.getAttribute('position') as THREE.BufferAttribute,
    );
    expect(box.max.y * (mass[0]?.tall ?? 0)).toBeGreaterThan(BOSS * 5);
    const { exit } = sim.level;
    expect(Math.hypot((mass[0]?.x ?? 0) - exit.x, (mass[0]?.z ?? 0) - exit.z)).toBeLessThan(30);
    view?.dispose();
    destroySim(sim);
  });

  // Scenario: The player is never covered by a tower
  test('no tower crosses the line from the camera to the player, on any field, turn, tilt and zoom', () => {
    const sim = zoneSim(id);
    const view = createTowers(sim.level, id, parts, uniforms);
    if (!view) throw new Error('Missing towers');
    const cuts = (view.mesh.material as THREE.Material & { userData: { cuts: number[] } }).userData.cuts;
    const fields = floors(sim.level).filter((_, i) => i % 5 === 0);
    const eye = new THREE.Vector3();
    let covered = 0;
    let highest = 0;
    for (const [pitch, distance] of [
      [CAMERA.pitch, CAMERA.distance],
      [CAMERA.pitchMin, CAMERA.distanceMax],
      [CAMERA.pitchMax, CAMERA.distanceMin],
    ] as const)
      for (let turn = 0; turn < 8; turn++) {
        const azimuth = CAMERA.azimuth + (turn * Math.PI) / 4 + 0.03;
        for (const player of fields) {
          const flat = Math.cos(pitch) * distance;
          eye.set(
            player.x + Math.sin(azimuth) * flat,
            Math.sin(pitch) * distance,
            player.z + Math.cos(azimuth) * flat,
          );
          view.update(eye, player);
          view.towers.forEach((tower, i) => {
            const top = cuts[i] as number;
            highest = Math.max(highest, top);
            if (crosses(tower, top, player, eye)) covered++;
          });
        }
      }
    expect(covered).toBe(0);
    // The rule must not simply flatten everything.
    expect(highest).toBeGreaterThan(9);
    view.dispose();
    destroySim(sim);
  });

  // Scenario: Bars keep to the palette
  test('the bars have a hue of the Zone and stand in whole pairs at equal distances', () => {
    const palette = ZONE_PALETTES[id];
    const sim = zoneSim(id);
    const clear = keepClear(sim);
    const bars = placeBars(sim.level, row, clear);
    expect(bars.length).toBeGreaterThanOrEqual(4);
    for (const lamp of barLamps(bars, row, palette))
      expect([palette.light, palette.accent]).toContain(lamp.color);
    const { exit } = sim.level;
    for (const { pair } of bars) {
      const two = bars.filter((b) => b.pair === pair);
      expect(two).toHaveLength(2);
      const [a, b] = two.map((t) => Math.hypot(t.x - exit.x, t.z - exit.z)) as [number, number];
      expect(a).toBeCloseTo(b, 5);
      const mid = Math.hypot(
        ((two[0]?.x ?? 0) + (two[1]?.x ?? 0)) / 2 - exit.x,
        ((two[0]?.z ?? 0) + (two[1]?.z ?? 0)) / 2 - exit.z,
      );
      expect(mid).toBeCloseTo((row.bars?.from ?? 0) + pair * (row.bars?.step ?? 0), 5);
    }
    for (const bar of bars) {
      expect(isOpen(sim.level, bar.x, bar.z)).toBe(true);
      for (const d of clear) expect(Math.hypot(d.x - bar.x, d.z - bar.z)).toBeGreaterThan(d.radius);
    }
    destroySim(sim);
  });
});

// Scenario: Wet ground repeats the bars
test.each(Object.keys(TOWER_ROWS) as ZoneTileset[])(
  '%s: the ground repeats every bar with the glow and streaks it has, and no light is added',
  (id) => {
    const sim = zoneSim(id);
    const group = new THREE.Group();
    const part = createMonoliths(group, sim, id, uniforms, true);
    expect(part.lamps.length).toBeGreaterThanOrEqual(4);
    const lights = [...sim.level.lights, ...part.lamps];
    const mask = createFloorMask(sim.level);
    const glow = createGlowDecals({ ...sim.level, lights }, mask, createLevelUniforms(), true, false);
    // Still one draw call for all pools and one for all streaks, now with the bars in them.
    expect(glow.meshes.map((m) => m.name)).toEqual(['glow-pools', 'glow-streaks']);
    for (const mesh of glow.meshes) expect(mesh.geometry.index?.count).toBe(lights.length * 6);
    glow.update(new Float32Array(sim.level.lights.length).fill(1), new Float32Array(0));
    for (const mesh of glow.meshes) {
      const level = mesh.geometry.getAttribute('aLevel');
      for (let i = sim.level.lights.length; i < lights.length; i++) expect(level.getX(i * 4)).toBe(1);
    }
    group.traverse((o) => expect((o as THREE.Light).isLight).not.toBe(true));
    expect(group.children.map((o) => o.name)).toEqual(['light-bars']);
    const none = createMonoliths(new THREE.Group(), sim, id, uniforms, false);
    expect(none.lamps).toEqual([]);
    for (const p of [part, none]) p.dispose();
    glow.dispose();
    mask.dispose();
    destroySim(sim);
  },
);

test('a tower with ground right behind it stays below the wall, one with nothing behind it does not', () => {
  const post = { x: 0, z: 0, radius: 2 };
  const eye = { x: 0, y: 12, z: 10 };
  expect(sightCut(post, new Float32Array(48).fill(3), eye, { x: 0, z: 0 })).toBeLessThan(2);
  expect(sightCut(post, new Float32Array(48).fill(70), eye, { x: 0, z: 0 })).toBeGreaterThan(9);
});

test.each(['noir-gate', 'noir-towers'] as const)(
  'the jump %s puts the hero where no wall hides the ground',
  (id) => {
    const sim = zoneSim('corroded_noir');
    const at = spotAmongTowers(sim, id);
    if (!at) throw Error('No place');
    expect(clearOfWalls(sim.level, at, 0.3)).toBe(true);
    destroySim(sim);
  },
);

test.each([
  ['noir-towers', 'corroded_noir'],
  ['forge-towers', 'ferrofluid_forge'],
  ['glass-towers', 'triptych_monolith'],
  ['white-towers', 'white_void'],
  ['cortex-towers', 'synaptic_cortex'],
  ['finale-towers', 'wet_room_finale'],
])('%s starts beside its skyline without enemies', (id, place) => {
  const review = reviews.find((r) => r.id === id);
  expect(review).toBeDefined();
  const opts = {
    review,
    settings: DEFAULT_SETTINGS,
    seed: 7,
    scene: 'hub',
    testMode: false,
    useSaves: false,
  };
  const { sim } = createStartState(opts as unknown as GameOptions, prepareReview);
  expect(sim.level.tilesetId).toBe(place);
  expect([...sim.world.query(Enemy)]).toHaveLength(0);
  destroySim(sim);
});

test('a Zone starts without towers when their file cannot be loaded', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const sim = zoneSim('corroded_noir');
  const group = new THREE.Group();
  const part = createMonoliths(group, sim, 'corroded_noir', uniforms, true);
  // Node knows no address for the file.
  await expect(part.prepare({} as never)).resolves.toBeUndefined();
  expect(warn).toHaveBeenCalledOnce();
  // The next Zone asks again and does not wait for ever.
  await expect(part.prepare({} as never)).resolves.toBeUndefined();
  expect(warn).toHaveBeenCalledTimes(2);
  expect(group.children.map((o) => o.name)).toEqual(['light-bars']);
  part.dispose();
  destroySim(sim);
  warn.mockRestore();
});

test('the tower file is read after an earlier failure', async () => {
  await expect(loadTowerParts()).rejects.toThrow();
  const file = readFileSync(`public/${TOWER_FILE}`);
  vi.stubGlobal('fetch', async () => new Response(new Uint8Array(file)));
  try {
    const parts = await loadTowerParts();
    expect(Object.values(trianglesOf(parts)).every((n) => n > 0)).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
});

test('the skyline behind a walking player keeps its roof and facade', () => {
  const tower = { x: 1, z: -6, radius: 2 };
  const behind = new Float32Array(48).fill(4);
  for (let x = -6; x <= 6; x += 0.1)
    expect(sightCut(tower, behind, { x, y: 12, z: 10 }, { x, z: 0 })).toBe(100);
});
