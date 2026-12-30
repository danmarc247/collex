import { describe, expect, test } from 'vitest';
import { PaintLayer } from '../../../../src/game/view/level/paint/paintLayer';
import { PAINT_EDGE } from '../../../../src/game/view/level/paint/paintTiles';
import { viewRng } from '../../../../src/game/view/level/rng';
import { PAINT } from '../../../../src/game/view/level/tuning';
import { hexToWorld } from '../../../../src/sim/core';
import { Paint } from '../../../../src/sim/world/events';

/** Larger than every campaign floor (108 cells, 116 m). */
const LARGEST_M = 150;
const kill = { x: 60, z: 60, angle: 0.9273, radius: 2, streak: 2.6, kill: true as const };

function settle(layer: PaintLayer, time = 0): number {
  let frames = 0;
  while (layer.busy) {
    layer.flush(time);
    frames++;
    if (frames > 60) throw Error('paint never settles');
  }
  return frames;
}

/** Cells of the drawn shape on a grid of `step` metres around the kill: true where paint lies. */
function shape(layer: PaintLayer, at: { x: number; z: number }, step = 0.06, half = 8) {
  const n = Math.round((2 * half) / step);
  const cells = new Uint8Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++)
      cells[j * n + i] = layer.distanceAt(at.x - half + i * step, at.z - half + j * step) > 0 ? 1 : 0;
  return { cells, n };
}

function islands({ cells, n }: { cells: Uint8Array; n: number }) {
  const seen = new Uint8Array(cells.length);
  let count = 0;
  let largest = 0;
  let total = 0;
  for (let i = 0; i < cells.length; i++) {
    if (!cells[i] || seen[i]) continue;
    count++;
    const queue = [i];
    seen[i] = 1;
    for (const p of queue)
      for (const q of [p - n, p + n, p - 1, p + 1])
        if (cells[q] && !seen[q]) {
          seen[q] = 1;
          queue.push(q);
        }
    total += queue.length;
    largest = Math.max(largest, queue.length);
  }
  return { count, share: largest / total, total };
}

describe('paint layer', () => {
  // Scenario: Edge on the largest level
  test.each([
    ['low', 0.08],
    ['mid', 0.08],
    ['high', 0.04],
    ['ultra', 0.04],
  ] as const)('%s keeps the outline of a kill true on the largest floor', (tier, limit) => {
    const big = new PaintLayer(LARGEST_M, LARGEST_M, tier);
    const small = new PaintLayer(24, 24, tier);
    big.splat(kill, Paint.CRIMSON);
    small.splat({ ...kill, x: 12, z: 12 }, Paint.CRIMSON);
    settle(big);
    settle(small);
    expect(big.ppm).toBe(small.ppm);
    // The stored distance is what the shader cuts, so along any ray one metre of floor changes it by
    // one metre near the outline: the edge is as sharp as the screen, not as soft as the texture.
    let crossings = 0;
    for (let ray = 0; ray < 64; ray++) {
      const a = (ray / 64) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      for (let d = 0; d < 7; d += 0.01) {
        const before = big.distanceAt(kill.x + c * d, kill.z + s * d);
        const after = big.distanceAt(kill.x + c * (d + limit), kill.z + s * (d + limit));
        if (before > 0 && after <= 0) crossings++;
      }
    }
    expect(crossings).toBeGreaterThan(40);
    expect(big.texture.image.width).toBeLessThanOrEqual(256);
    expect(big.texture.image.depth).toBeLessThanOrEqual(256);
  });

  // Scenario: Thirty kills
  test.each(['low', 'mid', 'high'] as const)('thirty kills on %s stay under 4 MB a frame', (tier) => {
    for (let seed = 1; seed <= 8; seed++) {
      const layer = new PaintLayer(LARGEST_M, LARGEST_M, tier);
      layer.flush(0);
      const rng = viewRng(seed);
      for (let i = 0; i < 30; i++)
        layer.splat(
          { ...kill, x: 8 + rng() * 134, z: 8 + rng() * 134, radius: 2.5, streak: 3.25, angle: rng() * 6 },
          Paint.CRIMSON,
        );
      let frames = 0;
      while (layer.busy) {
        layer.flush(0);
        expect(layer.uploadedBytes).toBeLessThanOrEqual(4 * 1024 * 1024);
        frames++;
      }
      expect(frames).toBeLessThanOrEqual(6);
      expect(layer.marks).toBe(30);
    }
  });

  // Scenario: Upload only when changed
  test('uploads nothing while nothing changes and only the touched tiles afterwards', () => {
    const layer = new PaintLayer(LARGEST_M, LARGEST_M, 'high');
    layer.flush(0);
    const version = layer.texture.version;
    for (let i = 0; i < 60; i++) layer.flush(i);
    expect(layer.texture.version).toBe(version);
    expect(layer.uploadedBytes).toBe(0);
    layer.splat(kill, Paint.CYAN);
    layer.flush(61);
    expect(layer.texture.version).toBe(version + 1);
    expect(layer.texture.layerUpdates.size).toBeGreaterThan(0);
    expect(layer.texture.layerUpdates.size).toBeLessThanOrEqual(4);
  });

  // Scenario: Splat event
  test('paint 1 is cyan where it landed', () => {
    const layer = new PaintLayer(24, 24, 'mid');
    layer.splat({ ...kill, x: 12, z: 12 }, Paint.CYAN);
    settle(layer);
    const [r, g, b] = layer.colorAt(12.1, 12.1);
    expect(layer.distanceAt(12.1, 12.1)).toBeGreaterThan(0);
    expect(g).toBeGreaterThan(r * 3);
    expect(Math.abs(g - b)).toBeLessThan(40);
  });

  // Scenario: None paint
  test('paint 0 draws nothing', () => {
    const layer = new PaintLayer(24, 24, 'mid');
    layer.splat({ ...kill, x: 12, z: 12 }, Paint.NONE);
    expect(layer.busy).toBe(false);
    expect(layer.marks).toBe(0);
  });

  // Scenario: Islands
  test('a kill reads as one smear, not as sprinkles', () => {
    const bad: unknown[] = [];
    for (const paint of [Paint.CYAN, Paint.CRIMSON, Paint.OCHRE, Paint.AMBER])
      for (const radius of [1.5, 2, 2.5])
        for (const x of [60, 61.3, 58.7, 63.1]) {
          const layer = new PaintLayer(120, 120, 'high');
          const event = { ...kill, x, radius, streak: radius * 1.3 };
          layer.splat(event, paint);
          settle(layer);
          const got = islands(shape(layer, event));
          // No smaller than the painted cells of the simulation suggest, no larger than twice that.
          const area = got.total * 0.0036;
          const disc = Math.PI * radius * radius;
          if (got.count > 12 || got.share < 0.9 || area < disc * 0.55 || area > disc * 1.5)
            bad.push({ paint, radius, x, ...got, area, disc });
        }
    expect(bad).toEqual([]);
  });

  // Scenario: Shape of a kill
  test('a kill reaches along the blow, about as far as its streak', () => {
    const layer = new PaintLayer(120, 120, 'high');
    layer.splat({ ...kill, angle: 0 }, Paint.CRIMSON);
    settle(layer);
    let ahead = 0;
    let behind = 0;
    for (let z = -2; z <= 2; z += 0.05)
      for (let d = 0; d < 8; d += 0.05) {
        if (layer.distanceAt(kill.x + d, kill.z + z) > 0) ahead = Math.max(ahead, d);
        if (layer.distanceAt(kill.x - d, kill.z + z) > 0) behind = Math.max(behind, d);
      }
    expect(ahead).toBeGreaterThan(kill.streak);
    expect(behind).toBeLessThan(kill.radius * 1.4);
  });

  // Scenario: No confetti colours
  test('every painted texel keeps the hue of the paint', () => {
    const layer = new PaintLayer(24, 24, 'high');
    layer.splat({ ...kill, x: 12, z: 12 }, Paint.CRIMSON);
    settle(layer);
    let n = 0;
    for (let z = 6; z < 18; z += 0.05)
      for (let x = 6; x < 18; x += 0.05) {
        if (layer.distanceAt(x, z) <= 0) continue;
        const [r, g, b] = layer.colorAt(x, z);
        n++;
        if (r <= b || g > b || Math.abs((b - g) / (r - g) - 45 / 191) > 0.12) throw Error(`${r},${g},${b}`);
      }
    expect(n).toBeGreaterThan(1000);
  });

  // Scenario: Same event, same pixels
  test('the same event gives the same bytes', () => {
    const bytes = () => {
      const layer = new PaintLayer(24, 24, 'high');
      layer.splat({ ...kill, x: 12, z: 12 }, Paint.CRIMSON);
      settle(layer);
      return layer.texture.image.data as Uint8Array;
    };
    expect(Buffer.compare(bytes(), bytes())).toBe(0);
  });

  // Scenario: One upload per frame
  test('many expired cells upload once', () => {
    const layer = new PaintLayer(60, 60, 'high');
    for (let i = 0; i < 5; i++) layer.splat({ ...kill, x: 10 + i * 8, z: 30 }, Paint.CRIMSON);
    settle(layer);
    const version = layer.texture.version;
    for (let i = 0; i < 128; i++) layer.erase(4 + (i % 44), 28 + Math.floor(i / 44));
    layer.flush(1);
    expect(layer.texture.version).toBe(version + 1);
    expect(layer.busy).toBe(false);
  });

  test('tiles agree on the texels they share, so no seam shows', () => {
    const layer = new PaintLayer(60, 60, 'high');
    // The first tile ends at 254 / 16 = 15.875 m.
    layer.splat({ ...kill, x: 15.9, z: 15.9 }, Paint.CRIMSON);
    settle(layer);
    for (const z of [14.6, 15.2, 15.875, 16.4]) {
      const left = layer.distanceAt(15.874, z);
      const right = layer.distanceAt(15.876, z);
      expect(Math.abs(left - right)).toBeLessThan(0.01);
    }
  });

  // Scenario: Sonic Hammer streak
  test('a swing leaves one long stroke along its arc', () => {
    const layer = new PaintLayer(60, 60, 'high');
    // The simulation puts the middle of the arc at (sin, cos) of the angle, so the stroke runs across it.
    const angle = 0.6;
    layer.splat({ x: 30, z: 30, radius: 0.5, angle, streak: 4 }, Paint.CYAN);
    settle(layer);
    const reach = (dx: number, dz: number) => {
      let far = 0;
      for (let d = 0; d < 4; d += 0.02) if (layer.distanceAt(30 + dx * d, 30 + dz * d) > 0) far = d;
      return far;
    };
    expect(reach(Math.sin(angle), Math.cos(angle))).toBeLessThan(0.8);
    const got = islands(shape(layer, { x: 30, z: 30 }));
    expect(got.count).toBeLessThanOrEqual(8);
    let along = 0;
    for (let i = -40; i <= 40; i++)
      for (let j = -20; j <= 20; j++) {
        const u = i * 0.06;
        const v = j * 0.06;
        const x = 30 + Math.cos(angle) * u + Math.sin(angle) * v;
        const z = 30 - Math.sin(angle) * u + Math.cos(angle) * v;
        if (layer.distanceAt(x, z) > 0) along = Math.max(along, Math.abs(u));
      }
    expect(along).toBeGreaterThan(1.7);
  });

  // Scenario: Erase one cell
  test('an expired cell clears and its neighbour keeps its paint', () => {
    const layer = new PaintLayer(40, 40, 'high');
    const at = hexToWorld(12, 12);
    const next = hexToWorld(14, 12);
    layer.splat({ ...kill, x: at.x, z: at.z, radius: 3.5, streak: 3.5 }, Paint.CRIMSON);
    settle(layer);
    const before = layer.distanceAt(next.x, next.z);
    layer.erase(12, 12);
    expect(layer.busy).toBe(true);
    settle(layer);
    expect(layer.distanceAt(at.x, at.z)).toBeLessThan(-PAINT_EDGE * 0.9);
    expect(layer.distanceAt(next.x, next.z)).toBe(before);
  });

  // Scenario: Drying
  test('new paint records its time and direction, and drying never touches the outline', () => {
    const layer = new PaintLayer(40, 40, 'high');
    layer.splat({ ...kill, x: 20, z: 20, angle: 0 }, Paint.CRIMSON);
    settle(layer, 100);
    const bytes = Uint8Array.from(layer.texture.image.data as Uint8Array);
    expect(layer.ageAt(20, 20, 100)).toBeLessThan(0.5);
    for (let t = 101; t < 125; t++) layer.flush(t);
    expect(layer.ageAt(20, 20, 124)).toBeGreaterThan(PAINT.drySeconds);
    expect(Buffer.compare(bytes, layer.texture.image.data as Uint8Array)).toBe(0);
  });

  test('ages stay true after hours on one level', () => {
    const layer = new PaintLayer(40, 40, 'high');
    layer.splat({ ...kill, x: 10, z: 10 }, Paint.CRIMSON);
    settle(layer, 10);
    for (let t = 0; t <= 14_400; t += 600) layer.flush(t);
    layer.splat({ ...kill, x: 30, z: 30 }, Paint.CRIMSON);
    settle(layer, 14_410);
    expect(layer.ageAt(30, 30, 14_410)).toBeLessThan(2);
    expect(layer.ageAt(10, 10, 14_410)).toBeGreaterThan(PAINT.drySeconds);
  });
});
