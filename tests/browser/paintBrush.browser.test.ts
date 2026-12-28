import { expect, test, vi } from 'vitest';
import { createBrushStamps, drawSplat, KILL_TINT_BUCKETS } from '../../src/game/view/level/paint/brushes';
import { PaintLayer } from '../../src/game/view/level/paint/paintLayer';
import { PAINT } from '../../src/game/view/level/tuning';
import { drawSplat as legacy } from './fixtures/oldPaintBrush';

const crimson = 0xd1123f;
const kill = { x: 12, z: 12, angle: 0.9273, radius: 2, streak: 2.6, kill: true as const };
const side = 192;
function context() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) throw Error('Missing canvas');
  return g;
}
function pixels(g: CanvasRenderingContext2D) {
  return g.getImageData(0, 0, side, side).data;
}
function islands(data: Uint8ClampedArray) {
  const seen = new Set<number>();
  let largest = 0,
    count = 0;
  function painted(i: number) {
    return (data[4 * i + 3] ?? 0) >= 26;
  }
  for (let i = 0; i < side * side; i++) {
    if (!painted(i) || seen.has(i)) continue;
    count++;
    const queue = [i];
    seen.add(i);
    for (const p of queue) {
      for (const n of [p - side, p + side, p - 1, p + 1]) {
        if (Math.abs((n % side) - (p % side)) > 1 || seen.has(n) || !painted(n)) continue;
        seen.add(n);
        queue.push(n);
      }
    }
    largest = Math.max(largest, queue.length);
  }
  return { count, share: largest / seen.size };
}
function failures(draw: typeof legacy, old: boolean) {
  const bad = [];
  for (const color of [0x18e0d0, crimson, 0xc8922a, 0xffb347])
    for (const radius of [1.5, 2, 2.5]) {
      const g = context();
      draw(g, 8, { ...kill, radius, streak: old ? 0 : radius * 1.3 }, color);
      const { count, share } = islands(pixels(g));
      if (count > 6 || !(share >= 0.75)) bad.push({ radius, color, count, share });
    }
  return bad;
}
test('four colours by three kill sizes form at most six islands dominated by the pool', () => {
  expect(failures(drawSplat, false)).toEqual([]);
});
test('island metric rejects the former kill brush on at least three cases', () => {
  expect(failures(legacy, true).length).toBeGreaterThanOrEqual(3);
});
test('crimson keeps its hue and repeats pixel for pixel', () => {
  const g = context(),
    other = context();
  drawSplat(g, 8, kill, crimson);
  drawSplat(other, 8, kill, crimson);
  const data = pixels(g),
    copy = pixels(other);
  expect(data.every((v, i) => copy[i] === v)).toBe(true);
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [r = 0, green = 0, b = 0, a = 0] = data.subarray(i, i + 4);
    if (a < 77) continue;
    n++;
    // Crimson has red as its maximum and green as its minimum.
    if (r <= b || green > b || Math.abs((b - green) / (r - green) - 45 / 191) > 0.12)
      throw Error(`unexpected pigment ${r},${green},${b}`);
  }
  expect(n).toBeGreaterThan(300);
});
// Scenario: Sonic Pole-Cannon streak
test.each([true, false])('kill=%s gets five to eight single pixel bristles', (isKill) => {
  const g = context();
  const lines: number[] = [];
  const start = vi.spyOn(g, 'moveTo'),
    end = vi.spyOn(g, 'lineTo');
  const original = g.stroke.bind(g);
  vi.spyOn(g, 'stroke').mockImplementation(() => {
    const a = start.mock.calls.at(-1),
      b = end.mock.calls.at(-1);
    if (!a || !b) throw Error('missing line');
    expect(g.lineWidth).toBe(1);
    if (isKill) expect(g.strokeStyle).toBe('rgba(115, 10, 35, 0.4)');
    lines.push(Math.hypot(b[0] - a[0], b[1] - a[1]));
    original();
  });
  const arc = vi.spyOn(g, 'arc');
  const move = vi.spyOn(g, 'translate');
  const shape = isKill ? kill : { ...kill, radius: 0.5, kill: undefined };
  drawSplat(g, 8, shape, crimson);
  expect(lines.length).toBeGreaterThanOrEqual(5);
  expect(lines.length).toBeLessThanOrEqual(8);
  for (const length of lines) {
    expect(length).toBeGreaterThanOrEqual(20.8 * 0.6);
    expect(length).toBeLessThanOrEqual(20.8);
  }
  if (isKill) {
    expect(arc.mock.calls[0]?.[2]).toBe(16);
    expect(start.mock.calls[0]).toEqual([0, -4.4]);
    expect(end.mock.calls[0]?.[0]).toBe(20.8);
  } else {
    const ref = context(),
      positions = vi.spyOn(ref, 'translate'),
      radii = vi.spyOn(ref, 'arc');
    legacy(ref, 8, shape, crimson);
    expect(move.mock.calls.slice(0, 15)).toEqual(positions.mock.calls.slice(0, 15));
    expect(arc.mock.calls.slice(0, 15)).toEqual(radii.mock.calls.slice(0, 15));
  }
});
test('two drips and three speckles, with at most 48 paint operations', () => {
  const g = context();
  const fill = vi.spyOn(g, 'fill'),
    stroke = vi.spyOn(g, 'stroke');
  drawSplat(g, 8, { ...kill, radius: 2.5, streak: 3.25 }, crimson);
  expect(fill.mock.calls.length + stroke.mock.calls.length).toBeLessThanOrEqual(48);
  expect(PAINT).toMatchObject({ drips: 2, speckles: 3 });
});
test('no texture upload for 60 idle frames and exactly one after a splat', () => {
  const layer = new PaintLayer(148, 148);
  try {
    expect(layer.canvas.width).toBeLessThanOrEqual(512);
    expect(layer.canvas.getContext('2d')?.getContextAttributes().willReadFrequently).toBe(true);
    const version = layer.texture.version;
    for (let i = 0; i < 60; i++) layer.flush();
    expect(layer.texture.version).toBe(version);
    layer.splat(kill, 2);
    layer.flush();
    layer.flush();
    expect(layer.texture.version).toBe(version + 1);
  } finally {
    layer.dispose();
  }
});

test('soft hex erase clears only the expired centre and restores the composite mode', () => {
  const layer = new PaintLayer(24, 24);
  try {
    const g = layer.canvas.getContext('2d');
    if (!g) throw Error('missing context');
    g.fillStyle = 'rgba(209,18,63,0.9)';
    g.fillRect(0, 0, 192, 192);
    const x = Math.floor(10.5 * Math.sqrt(3) * 0.62 * 8),
      y = Math.floor(10.5 * 0.93 * 8);
    const alpha = (dx: number) => Number(g.getImageData(x + dx, y, 1, 1).data[3]) / 255;
    expect(alpha(0)).toBeCloseTo(0.9, 2);
    layer.erase(10, 10);
    expect(layer.dirty).toBe(true);
    expect(alpha(0)).toBeLessThan(0.05);
    expect(alpha(4)).toBeGreaterThan(0.05);
    expect(alpha(4)).toBeLessThan(0.89);
    expect(alpha(9)).toBeCloseTo(0.9, 2);
    expect(g.globalCompositeOperation).toBe('source-over');
  } finally {
    layer.dispose();
  }
});

test('Splat event: paint 1 draws one cyan splat that uploads on the next flush', () => {
  const layer = new PaintLayer(24, 24);
  try {
    const version = layer.texture.version;
    layer.splat(kill, 1);
    expect(layer.marks).toBe(1);
    layer.flush();
    expect(layer.texture.version).toBe(version + 1);
    const g = layer.canvas.getContext('2d');
    if (!g) throw Error('missing context');
    const [r = 0, green = 0, b = 0, a = 0] = g.getImageData(kill.x * 8, kill.z * 8, 1, 1).data;
    expect(a).toBeGreaterThan(100);
    expect(green).toBeGreaterThan(r);
    expect(b).toBeGreaterThan(r);
    expect(Math.abs(green - b)).toBeLessThan(40);
  } finally {
    layer.dispose();
  }
});

test('None paint: a splat of paint 0 draws nothing', () => {
  const layer = new PaintLayer(24, 24);
  try {
    const version = layer.texture.version;
    layer.splat(kill, 0);
    layer.flush();
    expect(layer.marks).toBe(0);
    expect(layer.texture.version).toBe(version);
  } finally {
    layer.dispose();
  }
});

test('BrushStamps uses CPU-backed canvases and pre-bakes kill tint buckets to avoid first-kill Skia flushes', () => {
  const stamps = createBrushStamps();
  const g = context();
  const createEl = vi.spyOn(document, 'createElement');
  try {
    const base = stamps.get(crimson);
    expect(base).not.toBeNull();
    expect(base?.getContext('2d')?.getContextAttributes().willReadFrequently).toBe(true);

    // Every palette color's kill tint variants and 0.5 shadow tint are already baked at load.
    for (let i = 0; i < 6; i++) {
      drawSplat(g, 8, { ...kill, x: 10 + i * 0.7, angle: i * 0.5 }, crimson, stamps);
    }
    expect(KILL_TINT_BUCKETS.length).toBeGreaterThanOrEqual(3);
    expect(createEl.mock.calls.filter(([tag]) => tag === 'canvas')).toHaveLength(0);
  } finally {
    createEl.mockRestore();
    stamps.dispose();
  }
});
