import { expect, test } from 'vitest';
import { volume } from '../../../src/game/view/atmosphere';
import { buildFloorChunks } from '../../../src/game/view/level/floor/floorGeometry';
import { wallPanel } from '../../../src/game/view/level/terrainPlates';
import {
  HEX_APOTHEM,
  HEX_CORNER_X,
  HEX_CORNER_Z,
  HEX_EDGE_NX,
  HEX_EDGE_NZ,
  hexToWorld,
} from '../../../src/sim/core';
import { type Level, Tile } from '../../../src/sim/level';

test('the four triangles of a deck plate keep all six simulation corners and face upward', () => {
  const level = { w: 1, h: 1, tiles: [Tile.FLOOR], surface: [0] } as unknown as Level;
  const geo = buildFloorChunks(level, 0)[0]?.geometry;
  if (!geo?.index) throw new Error('missing tile');
  expect(geo.index.count).toBe(12);
  const p = geo.getAttribute('position');
  expect(p.count).toBe(6);
  const origin = { x: 0, z: 0 };
  hexToWorld(0, 0, origin);
  for (let i = 0; i < 6; i++) {
    expect(p.getX(i)).toBeCloseTo(origin.x + (HEX_CORNER_X[i] as number), 6);
    expect(p.getZ(i)).toBeCloseTo(origin.z + (HEX_CORNER_Z[i] as number), 6);
  }
  let area = 0;
  for (let i = 0; i < 12; i += 3) {
    const a = geo.index.getX(i),
      b = geo.index.getX(i + 1),
      c = geo.index.getX(i + 2);
    const cross =
      (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a));
    expect(cross).toBeGreaterThan(0);
    area += cross * 0.5;
  }
  expect(area).toBeCloseTo(3 * (HEX_CORNER_X[0] as number) * (HEX_CORNER_Z[2] as number), 6);
  geo.dispose();
});

test('recessed panels keep flush endpoints and stay outside the playable footprint', () => {
  for (let d = 0; d < 6; d++) {
    const nx = HEX_EDGE_NX[d] as number,
      nz = HEX_EDGE_NZ[d] as number;
    const variants = new Set();
    for (let col = 0; col < 16; col++) {
      const panel = wallPanel(col, 0, d);
      variants.add(panel);
      for (const v of panel.vertices) {
        const depth = nx * v.x + nz * v.z - HEX_APOTHEM;
        expect(depth).toBeLessThanOrEqual(0.000001);
        if (v.u === 0 || v.u === 1) expect(depth).toBeCloseTo(0, 6);
        expect(v.xNormal * nx + v.zNormal * nz).toBeGreaterThan(0.6);
      }
    }
    expect(variants.size).toBe(3);
  }
});

test('projections have valid UVs and outward normals, with the original height range', () => {
  for (const id of [
    'follow',
    'drop',
    'mist',
    'slag',
    'vent',
    'pylon',
    'memory',
    'echo',
    'jet',
    'arc',
    'optic',
    'shaft',
    'shore',
  ] as const) {
    const g = volume(id);
    const p = g.getAttribute('position'),
      n = g.getAttribute('normal'),
      uv = g.getAttribute('uv');
    g.computeBoundingBox();
    expect(g.boundingBox?.min.y, id).toBe(-0.5);
    expect(g.boundingBox?.max.y, id).toBe(0.5);
    for (let i = 0; i < p.count; i++) {
      expect(uv.getY(i), id).toBeCloseTo(p.getY(i) + 0.5, 4);
      expect(p.getX(i) * n.getX(i) + p.getZ(i) * n.getZ(i), id).toBeGreaterThan(0);
    }
    g.dispose();
  }
});
