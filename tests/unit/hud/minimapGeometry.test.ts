import { describe, expect, test } from 'vitest';
import { createThreatMemory, createTrail, packCentres, packPings } from '../../../src/game/hud/minimap/data';
import {
  GEOMETRY,
  overlaySize,
  pingAlpha,
  pixelToWorld,
  radarRangeMetres,
  rimAngle,
  snapToHex,
  stepZoom,
  toRadar,
  viewToPixel,
  zoomAbout,
} from '../../../src/game/hud/minimap/geometry';
import { hexToWorld, worldToHex } from '../../../src/sim/core';
import { hexFov } from '../../../src/sim/level/rotAdapter';

describe('minimap geometry', () => {
  test('Bearing: pack due east at azimuth 0 is at rim angle 0', () => {
    expect(rimAngle(40, 0, 0)).toBeCloseTo(0, 6);
  });

  test('Rim pointer: waypoint due south at azimuth 0 is at rim angle pi/2', () => {
    expect(rimAngle(0, 30, 0)).toBeCloseTo(Math.PI / 2, 6);
  });

  test('rotation follows the camera azimuth', () => {
    const p = toRadar(10, 0, Math.PI / 2, 1);
    expect(p.x).toBeCloseTo(0, 6);
    expect(p.y).toBeCloseTo(10, 6);
  });

  test('Fade: 50.6 m on a 21.2 m radar gives opacity 0.6', () => {
    expect(radarRangeMetres(176)).toBeCloseTo(30, 1);
    expect(pingAlpha(50.6, 21.2)).toBeCloseTo(0.6, 2);
    expect(pingAlpha(21.3, 21.2)).toBeCloseTo(1, 1);
    expect(pingAlpha(80, 21.2)).toBeCloseTo(0.2, 6);
  });

  test('Too far or inside: no ping at 90 m or 10 m', () => {
    expect(pingAlpha(90, 21.2)).toBe(0);
    expect(pingAlpha(10, 21.2)).toBe(0);
    const pings = packPings(
      [
        { id: 1, x: 90, z: 0, n: 3 },
        { id: 2, x: 10, z: 0, n: 2 },
        { id: 3, x: 40, z: 0, n: 1 },
      ],
      { x: 0, z: 0 },
      21.2,
    );
    expect(pings.map((p) => p.n)).toEqual([1]);
  });

  test('pings: at most 8, nearest first', () => {
    const packs = Array.from({ length: 12 }, (_, i) => ({ id: i, x: 30 + i * 3, z: 0, n: 1 }));
    const pings = packPings(packs, { x: 0, z: 0 }, 21.2);
    expect(pings).toHaveLength(GEOMETRY.maxPings);
    expect(pings[0]?.dist).toBeCloseTo(30, 6);
  });

  test('First view of a place and Zoom steps: + five times stops at 4, - five times returns to 1', () => {
    let z = 0;
    const seen: number[] = [];
    for (let i = 0; i < 5; i++) {
      z = stepZoom(z, 1);
      seen.push(z + 1);
    }
    expect(seen).toEqual([2, 3, 4, 4, 4]);
    for (let i = 0; i < 5; i++) z = stepZoom(z, -1);
    expect(z).toBe(0);
    expect(GEOMETRY.zoomSteps).toEqual([1, 2, 4, 8]);
    // An outpost opens whole, a Zone at half its width.
    expect(GEOMETRY.zoomSteps[GEOMETRY.zoomStartOutpost]).toBe(1);
    expect(GEOMETRY.zoomSteps[GEOMETRY.zoomStart]).toBe(2);
  });

  test('Wheel zoom keeps the point under the cursor', () => {
    const v = { cx: 50, cz: 40, ppm: 2, size: 480 };
    const at = viewToPixel(v, 30, 20);
    const z = zoomAbout(v, 4, at.x, at.y);
    const after = viewToPixel(z, 30, 20);
    expect(Math.abs(after.x - at.x)).toBeLessThan(1);
    expect(Math.abs(after.y - at.y)).toBeLessThan(1);
    const w = pixelToWorld(z, at.x, at.y);
    expect(w.x).toBeCloseTo(30, 6);
    expect(w.z).toBeCloseTo(20, 6);
  });

  test('Small window: overlay is 240 px at 640x360, clamped to 200..720', () => {
    expect(overlaySize(640, 360)).toBe(240);
    expect(overlaySize(300, 200)).toBe(200);
    expect(overlaySize(3840, 2160)).toBe(720);
  });

  test('Snap to hex: waypoint at the centre of worldToHex(30.2, 20.1)', () => {
    const s = snapToHex(30.2, 20.1);
    const c = worldToHex(30.2, 20.1);
    const p = hexToWorld(c.col, c.row);
    expect([s.col, s.row]).toEqual([c.col, c.row]);
    expect(s.x).toBeCloseTo(p.x, 9);
    expect(s.z).toBeCloseTo(p.z, 9);
  });
});

describe('minimap data', () => {
  test('Trail sampling: 20 m straight gives 16 points 0.75 m apart, newest at the player', () => {
    const t = createTrail();
    for (let x = 0; x <= 20; x += 0.1) t.push(x, 5);
    expect(t.length).toBe(16);
    for (let i = 1; i < 16; i++) expect((t.xs[i] as number) - (t.xs[i - 1] as number)).toBeCloseTo(0.75, 6);
    expect(20 - (t.xs[15] as number)).toBeLessThan(0.75 + 1e-6);
  });

  test('trail restarts after a teleport', () => {
    const t = createTrail();
    t.push(0, 0);
    t.push(2, 0);
    t.push(100, 0);
    expect(t.length).toBe(1);
  });

  test('Pack centre: 3 enemies at x 10, 12, 14 on z 40', () => {
    const p = packCentres([
      { pack: 4, x: 10, z: 40 },
      { pack: 4, x: 12, z: 40 },
      { pack: 4, x: 14, z: 40 },
    ]);
    expect(p).toEqual([{ id: 4, x: 12, z: 40, n: 3 }]);
  });

  test('Seen elite stays listed after the player walks away', () => {
    const m = createThreatMemory(26);
    const elite = { id: 9, x: 20, z: 0, kind: 'elite' as const };
    expect(m.update([elite], { x: 60, z: 0 })).toEqual([]);
    expect(m.update([elite], { x: 0, z: 0 })).toEqual([elite]);
    expect(m.update([{ ...elite, x: 22 }], { x: 80, z: 0 })).toEqual([{ ...elite, x: 22 }]);
    m.reset();
    expect(m.update([elite], { x: 80, z: 0 })).toEqual([]);
  });
});

describe('minimap fog of war (hex line of sight)', () => {
  // 21 x 21 open field with optional wall cells (1 = open floor, 2 = wall).
  const W = 21;
  const grid = (walls: [number, number][] = []) => {
    const cells = new Uint8Array(W * W).fill(1);
    for (const [c, r] of walls) cells[r * W + c] = 2;
    return { w: W, h: W, cells };
  };
  const idx = (c: number, r: number) => r * W + c;

  test('A wall hides what is behind it', () => {
    // Row 10, viewer at col 6, wall at col 8, target at col 10 (same row: a straight hex line).
    const clearVis = new Set(hexFov(grid(), 6, 10, 15));
    expect(clearVis.has(idx(10, 10))).toBe(true);
    const vis = new Set(hexFov(grid([[8, 10]]), 6, 10, 15));
    expect(vis.has(idx(8, 10))).toBe(true); // the wall itself is seen
    expect(vis.has(idx(10, 10))).toBe(false);
    expect(vis.has(idx(6, 6))).toBe(true);
  });

  test('field of view stays within the radius', () => {
    const vis = hexFov(grid(), 10, 10, 3);
    expect(vis.length).toBe(37); // 1 + 6 + 12 + 18
  });
});
