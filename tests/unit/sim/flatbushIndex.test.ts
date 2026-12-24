import { describe, expect, test } from 'vitest';
import { resetUsage, usageCount } from '../../../src/shared/usage';
import { createRng } from '../../../src/sim/core';
import { SpatialIndex2D } from '../../../src/sim/spatial/flatbushIndex';

describe('SpatialIndex2D (flatbush adapter)', () => {
  test('handles empty collections without throwing', () => {
    resetUsage();
    const emptyPts = SpatialIndex2D.fromPoints([]);
    const emptyBoxes = SpatialIndex2D.fromBoxes([]);
    const emptyFlat = SpatialIndex2D.fromFlatCoords([], 0);

    expect(emptyPts.size).toBe(0);
    expect(emptyBoxes.size).toBe(0);
    expect(emptyFlat.size).toBe(0);
    expect(emptyPts.toBuffer()).toBeNull();
    expect(emptyPts.searchBox(-10, -10, 10, 10)).toEqual([]);
    expect(emptyPts.collidesBox(-10, -10, 10, 10)).toBe(false);
    expect(emptyPts.withinRadius(0, 0, 5)).toEqual([]);
    expect(emptyPts.hasWithinRadius(0, 0, 5)).toBe(false);
    expect(emptyPts.nearest(0, 0, 3)).toEqual([]);
    expect(usageCount('flatbush')).toBe(3);
  });

  test('box search, collides, radius queries, and nearest match brute-force oracle deterministically', () => {
    const rng = createRng(1337);
    const pts = Array.from({ length: 120 }, () => ({
      x: rng.range(-50, 50),
      y: rng.range(-50, 50),
    }));
    const idx = SpatialIndex2D.fromPoints(pts);
    expect(idx.size).toBe(120);

    for (let trial = 0; trial < 25; trial++) {
      const cx = rng.range(-45, 45);
      const cy = rng.range(-45, 45);
      const half = rng.range(2, 18);
      const minX = cx - half;
      const minY = cy - half;
      const maxX = cx + half;
      const maxY = cy + half;

      const expectedBox: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (p && p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY) expectedBox.push(i);
      }
      expect(idx.searchBox(minX, minY, maxX, maxY)).toEqual(expectedBox);
      expect(idx.collidesBox(minX, minY, maxX, maxY)).toBe(expectedBox.length > 0);

      const expectedRad: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (p && Math.hypot(p.x - cx, p.y - cy) <= half) expectedRad.push(i);
      }
      expect(idx.withinRadius(cx, cy, half)).toEqual(expectedRad);
      expect(idx.hasWithinRadius(cx, cy, half)).toBe(expectedRad.length > 0);

      const k = 5;
      const expectedNearest = pts
        .map((p, i) => ({ i, d2: (p.x - cx) ** 2 + (p.y - cy) ** 2 }))
        .sort((a, b) => a.d2 - b.d2 || a.i - b.i)
        .slice(0, k)
        .map((e) => e.i);
      expect(idx.nearest(cx, cy, k)).toEqual(expectedNearest);
    }
  });

  test('supports boxes, flat coords, filters, {x, z} points, and ArrayBuffer round-trip', () => {
    const boxes = [
      { minX: 0, minY: 0, maxX: 4, maxY: 4 },
      { minX: 10, minY: 10, maxX: 14, maxY: 14 },
      { minX: 3, minY: 3, maxX: 6, maxY: 6 },
    ];
    const boxIdx = SpatialIndex2D.fromBoxes(boxes, 2);
    expect(boxIdx.searchBox(2, 2, 5, 5)).toEqual([0, 2]);
    expect(boxIdx.searchBox(2, 2, 5, 5, (i) => i !== 0)).toEqual([2]);
    expect(boxIdx.collidesBox(11, 11, 12, 12)).toBe(true);
    expect(boxIdx.collidesBox(7, 7, 9, 9)).toBe(false);
    expect(boxIdx.withinRadius(8, 8, 2)).toEqual([]);
    expect(boxIdx.withinRadius(8, 8, 3)).toEqual([1, 2].sort((a, b) => a - b));

    const buf = boxIdx.toBuffer();
    if (!buf) throw new Error('expected non-null buffer');
    const restored = SpatialIndex2D.fromBuffer(buf);
    expect(restored.size).toBe(3);
    expect(restored.searchBox(2, 2, 5, 5)).toEqual([0, 2]);

    const xzIdx = SpatialIndex2D.fromXZ([
      { x: 1, z: 2 },
      { x: 9, z: 12 },
    ]);
    expect(xzIdx.nearest(0, 0, 1)).toEqual([0]);

    const flatIdx = SpatialIndex2D.fromFlatCoords([1, 2, 9, 12], 2, 'points');
    expect(flatIdx.withinRadius(9, 12, 0.1)).toEqual([1]);
  });

  test('reports deterministic identical results across separate builds', () => {
    const pts = [
      { x: 12.5, y: -3.2 },
      { x: 4.0, y: 8.1 },
      { x: 12.5, y: -3.1 },
      { x: -10, y: -10 },
    ];
    const a = SpatialIndex2D.fromPoints(pts);
    const b = SpatialIndex2D.fromPoints(pts);
    expect(a.searchBox(0, -5, 15, 10)).toEqual(b.searchBox(0, -5, 15, 10));
    expect(a.nearest(5, 5, 4)).toEqual(b.nearest(5, 5, 4));
  });
});
