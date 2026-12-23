import { describe, expect, test } from 'vitest';
import {
  buildFloorChunks,
  CHUNK_TILES as FLOOR_CHUNK_TILES,
  floorKinds,
} from '../../../src/game/view/level/floor/floorGeometry';
import {
  buildWallChunks,
  CHUNK_TILES as WALL_CHUNK_TILES,
} from '../../../src/game/view/level/walls/wallGeometry';
import { buildLevel } from '../../../src/sim/level';
import { type Level, Surface, Tile } from '../../../src/sim/level/schema';

/** The level as one chunk: what the split chunks are compared with. */
const wholeWall = (level: Level) =>
  buildWallChunks(level, undefined, Math.max(level.w, level.h))[0]?.geometry ?? null;
const wholeFloor = (level: Level, kind: number) =>
  buildFloorChunks(level, kind, Math.max(level.w, level.h))[0]?.geometry ?? null;

function makeSmallLevel(w = 12, h = 12): Level {
  const tiles: number[] = [];
  const surface: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const wall = x === 0 || y === 0 || x === w - 1 || y === h - 1 || (x === 6 && y > 2 && y < h - 3);
      tiles.push(wall ? Tile.WALL : Tile.FLOOR);
      surface.push(wall ? 0 : x > 7 ? Surface.FLOODED : Surface.CONCRETE);
    }
  }
  return {
    v: 1,
    theme: 'tenement',
    seed: 7,
    depth: 0,
    w,
    h,
    tiles,
    surface,
    rooms: [],
    links: [],
    props: [],
    lights: [],
    spawns: [],
    stations: [],
    start: { x: 2, z: 2 },
    exit: { x: w - 2, z: h - 2 },
  };
}

function vertexCount(geo: { attributes: { position?: { count: number } } }): number {
  return geo.attributes.position?.count ?? 0;
}

function triangleCount(geo: { index: { count: number } | null }): number {
  return (geo.index?.count ?? 0) / 3;
}

describe('spatial terrain chunking', () => {
  test('wall and floor chunk tile sizes match', () => {
    expect(WALL_CHUNK_TILES).toBe(32);
    expect(FLOOR_CHUNK_TILES).toBe(32);
  });

  test('small level produces >= 1 chunk per terrain type with exact vertex/triangle parity', () => {
    const level = makeSmallLevel(12, 12);
    const fullWall = wholeWall(level);
    const wallChunks = buildWallChunks(level);
    expect(fullWall).not.toBeNull();
    expect(wallChunks.length).toBe(1);
    const wc = wallChunks[0];
    expect(wc).toBeDefined();
    if (!fullWall || !wc) return;
    expect(wc.geometry.boundingSphere).not.toBeNull();
    expect(wc.geometry.boundingSphere?.radius).toBeGreaterThan(0);
    expect(wc.geometry.boundingBox).not.toBeNull();
    expect(vertexCount(wc.geometry)).toBe(vertexCount(fullWall));
    expect(triangleCount(wc.geometry)).toBe(triangleCount(fullWall));
    fullWall.dispose();
    for (const c of wallChunks) c.geometry.dispose();

    const kinds = floorKinds(level);
    expect(kinds.length).toBeGreaterThanOrEqual(1);
    for (const kind of kinds) {
      const fullFloor = wholeFloor(level, kind);
      const floorChunks = buildFloorChunks(level, kind);
      expect(fullFloor).not.toBeNull();
      expect(floorChunks.length).toBeGreaterThanOrEqual(1);
      if (!fullFloor) continue;
      const sumVerts = floorChunks.reduce((acc, c) => acc + vertexCount(c.geometry), 0);
      const sumTris = floorChunks.reduce((acc, c) => acc + triangleCount(c.geometry), 0);
      expect(sumVerts).toBe(vertexCount(fullFloor));
      expect(sumTris).toBe(triangleCount(fullFloor));
      for (const c of floorChunks) {
        expect(c.geometry.boundingSphere).not.toBeNull();
        expect(c.geometry.boundingSphere?.radius).toBeGreaterThan(0);
        expect(c.geometry.boundingBox).not.toBeNull();
        c.geometry.dispose();
      }
      fullFloor.dispose();
    }
  });

  test('large sector splits into multiple spatially bounded wall and floor chunks with exact totals', () => {
    const level = buildLevel('tenement', 7, 0);
    const fullWall = wholeWall(level);
    const wallChunks = buildWallChunks(level);
    expect(fullWall).not.toBeNull();
    expect(wallChunks.length).toBeGreaterThan(1);
    if (!fullWall?.boundingSphere) return;

    const fullRadius = fullWall.boundingSphere.radius;
    let wallVerts = 0;
    let wallTris = 0;
    for (const chunk of wallChunks) {
      const sphere = chunk.geometry.boundingSphere;
      const box = chunk.geometry.boundingBox;
      expect(sphere).not.toBeNull();
      expect(box).not.toBeNull();
      if (sphere) {
        expect(sphere.radius).toBeGreaterThan(0);
        expect(sphere.radius).toBeLessThan(fullRadius);
        expect(Number.isFinite(sphere.center.x)).toBe(true);
        expect(Number.isFinite(sphere.center.z)).toBe(true);
      }
      wallVerts += vertexCount(chunk.geometry);
      wallTris += triangleCount(chunk.geometry);
      chunk.geometry.dispose();
    }
    expect(wallVerts).toBe(vertexCount(fullWall));
    expect(wallTris).toBe(triangleCount(fullWall));
    fullWall.dispose();

    const kinds = floorKinds(level);
    let totalFloorChunks = 0;
    for (const kind of kinds) {
      const fullFloor = wholeFloor(level, kind);
      const floorChunks = buildFloorChunks(level, kind);
      expect(fullFloor).not.toBeNull();
      expect(floorChunks.length).toBeGreaterThanOrEqual(1);
      if (!fullFloor) continue;
      totalFloorChunks += floorChunks.length;

      let verts = 0;
      let tris = 0;
      for (const chunk of floorChunks) {
        expect(chunk.geometry.boundingSphere).not.toBeNull();
        expect(chunk.geometry.boundingSphere?.radius).toBeGreaterThan(0);
        expect(chunk.geometry.boundingBox).not.toBeNull();
        verts += vertexCount(chunk.geometry);
        tris += triangleCount(chunk.geometry);
        chunk.geometry.dispose();
      }
      expect(verts).toBe(vertexCount(fullFloor));
      expect(tris).toBe(triangleCount(fullFloor));
      fullFloor.dispose();
    }
    expect(totalFloorChunks).toBeGreaterThan(kinds.length);
  });
});
