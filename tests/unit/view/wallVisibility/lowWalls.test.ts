/** Spec wall-visibility: walls between the camera and the player drop to a low edge, only close to the player. */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { CAMERA } from '../../../../src/game/camera';
import { jumpToZone } from '../../../../src/game/deployZone';
import { isFinaleArena } from '../../../../src/game/view/level/finaleHall/layout';
import { createFloorMask } from '../../../../src/game/view/level/floor/floorMask';
import { resolveTileset, TILESETS, type TilesetId } from '../../../../src/game/view/level/tilesets';
import { wallHeight } from '../../../../src/game/view/level/walls/wallGeometry';
import { createWalls } from '../../../../src/game/view/level/walls/wallView';
import {
  createLowWalls,
  LOW,
  lowHeight,
  lowShare,
  placeLowWalls,
} from '../../../../src/game/view/wallVisibility/lowWalls';
import { isBehindWall, isColumnCovered } from '../../../../src/game/view/wallVisibility/sight';
import { hexToWorld } from '../../../../src/sim/core';
import type { SimInternal } from '../../../../src/sim/create';
import { debugTravel } from '../../../../src/sim/debugTravel';
import { hashLevel, type Level, Tile } from '../../../../src/sim/level';
import { makeSim } from '../../sim/helpers';

const TOP = 3.2;

function eyeOver(at: { x: number; z: number }, turn = 0, pitch: number = CAMERA.pitch) {
  const flat = Math.cos(pitch) * CAMERA.distance;
  const a = CAMERA.azimuth + turn;
  return {
    x: at.x + Math.sin(a) * flat,
    y: CAMERA.lookAtY + Math.sin(pitch) * CAMERA.distance,
    z: at.z + Math.cos(a) * flat,
  };
}

function levelOf(id: TilesetId, seed = 7): Level {
  const sim = makeSim({ scene: 'hub', seed });
  if (!debugTravel(sim as SimInternal, id) && !jumpToZone(sim, id)) throw Error(`Could not start ${id}`);
  return sim.level;
}

function floorOf(level: Level): { x: number; z: number }[] {
  const cells: { x: number; z: number }[] = [];
  for (let row = 0; row < level.h; row++)
    for (let col = 0; col < level.w; col++)
      if (level.tiles[row * level.w + col] === Tile.FLOOR) cells.push({ ...hexToWorld(col, row) });
  return cells;
}

describe('Low wall in front of the player', () => {
  test.each(Object.keys(TILESETS) as TilesetId[])(
    '%s: the player and the floor within 1 m, beside them and towards the camera, are in view',
    (id) => {
      const level = levelOf(id);
      if (isFinaleArena(level)) return;
      const top = wallHeight(level, 0, 0, resolveTileset(level));
      const cells = floorOf(level);
      const low = createLowWalls();
      let before = 0;
      for (let i = 0; i < cells.length; i += Math.ceil(cells.length / 60)) {
        const at = cells[i] as { x: number; z: number };
        const near = cells.filter((c) => Math.hypot(c.x - at.x, c.z - at.z) <= 1);
        for (let turn = 0; turn < 8; turn++) {
          const eye = eyeOver(at, (turn * Math.PI) / 4);
          placeLowWalls(low, eye, at, top, false, level);
          if (isColumnCovered(level, top, eye, at.x, at.z)) before++;
          expect(isBehindWall(level, top, eye, at.x, LOW.edge, at.z, low)).toBe(false);
          // No outline on top of a player in plain view.
          expect(isBehindWall(level, top, eye, at.x, 0.9, at.z, low)).toBe(false);
          for (const offset of [-0.35, 0.35])
            expect(
              isBehindWall(level, top, eye, at.x + offset * low.at.w, 1.1, at.z - offset * low.at.z, low),
            ).toBe(false);
          for (const c of near)
            if ((c.x - at.x) * low.at.z + (c.z - at.z) * low.at.w >= 0)
              expect(isBehindWall(level, top, eye, c.x, 0.05, c.z, low)).toBe(false);
        }
      }
      expect(before).toBeGreaterThan(0);
    },
  );

  test('walls far away or behind the player keep their full height, at every turn and tilt', () => {
    const low = createLowWalls();
    const at = { x: 20, z: 20 };
    for (const pitch of [CAMERA.pitchMin, CAMERA.pitch, CAMERA.pitchMax])
      for (let turn = 0; turn < 12; turn++) {
        const eye = eyeOver(at, (turn * Math.PI) / 6, pitch);
        placeLowWalls(low, eye, at, TOP, false);
        const flat = Math.hypot(eye.x - at.x, eye.z - at.z);
        const back = { x: (at.x - eye.x) / flat, z: (at.z - eye.z) / flat };
        for (const d of [0.05, 0.25, 0.5, 1, 3])
          expect(lowShare(low, at.x + back.x * d, at.z + back.z * d)).toBeCloseTo(0, 9);
        for (let k = 0; k < 24; k++) {
          const a = (k * Math.PI) / 12;
          expect(lowShare(low, at.x + Math.sin(a) * 8.5, at.z + Math.cos(a) * 8.5)).toBeCloseTo(0, 9);
          if (pitch >= CAMERA.pitch)
            expect(lowShare(low, at.x + Math.sin(a) * 7, at.z + Math.cos(a) * 7)).toBeCloseTo(0, 9);
        }
        // In front it is down.
        expect(lowHeight(low, at.x - back.x, at.z - back.z, TOP)).toBeCloseTo(LOW.edge);
      }
  });
});

describe('Calm lowering', () => {
  /** Heights of a wall along z = 21.2 while the player runs past it, 6 m/s in steps of 1/60 s. */
  function run(calm: boolean, back = false): number[][] {
    const low = createLowWalls();
    const steps = Array.from({ length: 200 }, (_, i) => 10 + i * 0.1);
    return (back ? steps.reverse() : steps).map((x) => {
      const at = { x, z: 20 };
      placeLowWalls(low, eyeOver(at), at, TOP, calm);
      return Array.from({ length: 40 }, (_, k) => lowHeight(low, 10 + k * 0.5, 21.2, TOP));
    });
  }

  test('running along a wall and back shows the same heights, without a jump', () => {
    const there = run(false);
    expect(run(false, true).reverse()).toEqual(there);
    for (let i = 1; i < there.length; i++)
      there[i]?.forEach((h, k) => {
        expect(Math.abs(h - (there[i - 1]?.[k] ?? h))).toBeLessThan(TOP / 5);
      });
    // Each place goes down once and up once.
    for (let k = 10; k < 30; k++) {
      const course = there.map((row) => row[k] as number);
      const turns = course.filter(
        (h, i) => i > 1 && (h - (course[i - 1] ?? h)) * ((course[i - 1] ?? h) - (course[i - 2] ?? h)) < -1e-9,
      );
      expect(turns.length).toBeLessThanOrEqual(1);
    }
  });

  test('with reduced motion the change takes at most 0.3 m of walking', () => {
    const low = createLowWalls();
    const at = { x: 20, z: 20 };
    placeLowWalls(low, eyeOver(at), at, TOP, true);
    const side = (d: number) => lowShare(low, at.x + (1 + d) * Math.SQRT1_2, at.z + (1 - d) * Math.SQRT1_2);
    expect(side(LOW.clear)).toBe(1);
    expect(side(2)).toBe(0);
    expect(side(LOW.clear + 0.3)).toBe(0);
  });
});

const map = () => new THREE.DataTexture(new Uint8Array(4), 1, 1);
const maps = { color: map(), normal: map(), orm: map(), tile: 2 } as never;

test('the level is unchanged, the shadow is that of the full wall, and there is no further draw call', () => {
  const level = levelOf('subdeck_media');
  const tileset = resolveTileset(level);
  const hash = hashLevel(level);
  const mask = createFloorMask(level);
  const plain = createWalls(level, maps, true, tileset);
  const walls = createWalls(level, maps, true, tileset, undefined, mask);
  const at = level.start;
  walls.update(new THREE.Vector3().copy(eyeOver(at) as THREE.Vector3), at, false);
  expect(walls.meshes.length).toBe(plain.meshes.length);
  for (const m of walls.materials) {
    expect(m.positionNode).not.toBeNull();
    expect((m.castShadowPositionNode as { isNode?: boolean } | null)?.isNode).toBe(true);
    expect(m.castShadowPositionNode).not.toBe(m.positionNode);
  }
  for (const m of plain.materials) expect(m.positionNode).toBeNull();
  expect(hashLevel(level)).toBe(hash);
  plain.dispose();
  walls.dispose();
  mask.dispose();
});

test('every Zone has a line on low walls that differs from the colour beyond the floor', () => {
  for (const { id, whiteMode, bgColor, wallEdgeTint } of Object.values(TILESETS)) {
    const light = (hex: number) => new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace).l;
    expect(Math.abs(light(wallEdgeTint) - light(whiteMode ? bgColor : 0)), id).toBeGreaterThan(0.25);
  }
});

test('behind the lowered part nothing has an outline, behind the full part it still does', () => {
  // One long wall, two cells thick, across the view; the player stands right behind it.
  const w = 60;
  const level = { w, h: w, tiles: new Array(w * w).fill(Tile.FLOOR) } as unknown as Level;
  const at = { x: 30, z: 27 };
  const low = createLowWalls();
  const eye = eyeOver(at);
  placeLowWalls(low, eye, at, TOP, false);
  const dir = { x: Math.SQRT1_2, z: Math.SQRT1_2 };
  for (let row = 0; row < w; row++)
    for (let col = 0; col < w; col++) {
      const c = hexToWorld(col, row);
      const along = (c.x - at.x) * dir.x + (c.z - at.z) * dir.z;
      if (along > 1 && along < 3) (level.tiles as number[])[row * w + col] = Tile.WALL;
    }
  const beside = (d: number) => ({ x: at.x + d * dir.x, z: at.z - d * dir.z });
  for (const [d, covered] of [
    [0, false],
    [1, false],
    [1.5, true],
    [8, true],
  ] as const) {
    const enemy = beside(d);
    expect(isColumnCovered(level, TOP, eye, enemy.x, enemy.z)).toBe(true);
    expect(isColumnCovered(level, TOP, eye, enemy.x, enemy.z, low), `${d} m`).toBe(covered);
  }
});

test('the side return beside a pipe stays upright while the wall in the sight line drops', () => {
  const low = createLowWalls();
  placeLowWalls(low, { x: 0, y: 12, z: 10 }, { x: 0, z: 0 }, TOP, false);
  for (const x of [-1.6, 1.6])
    for (const z of [-1, -0.5, -0.1, 0]) expect(lowHeight(low, x, z, TOP)).toBe(TOP);
  expect(lowHeight(low, 0, 1, TOP)).toBeCloseTo(LOW.edge);
});

test('the gauge wall stays intact alongside a clear view and lowers when the camera turns across it', () => {
  const w = 24;
  const tiles = new Array(w * w).fill(Tile.FLOOR);
  const level = { w, h: w, tiles } as unknown as Level;
  tiles[10 * w + 10] = Tile.WALL;
  const wall = hexToWorld(10, 10);
  const low = createLowWalls();
  const at = { x: wall.x - 1.1, z: wall.z - 1 };
  for (const calm of [false, true]) {
    for (const side of [0, 1, 0]) {
      const eye = { x: at.x + side * 11, y: 12, z: at.z + 10 };
      placeLowWalls(low, eye, at, TOP, calm, level);
      expect(isBehindWall(level, TOP, eye, at.x, LOW.edge, at.z)).toBe(side === 1);
      expect(lowHeight(low, wall.x - 0.537, wall.z - 0.31, TOP)).toBeCloseTo(side ? LOW.edge : TOP);
    }
  }
});

test('Corroded Noir seed 7 keeps the lamp wall beside the pressure gauge whole', () => {
  const level = levelOf('corroded_noir');
  const top = wallHeight(level, 0, 0, resolveTileset(level));
  const low = createLowWalls();
  const at = { x: 66.5, z: 62.6 };
  const eye = eyeOver(at, 0, 0.78);
  placeLowWalls(low, eye, at, top, false, level);
  expect(low.span.z).toBe(0);
});
