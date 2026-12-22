import { expect, test } from 'vitest';
import { PaintLayer } from '../../src/game/view/level/paint/paintLayer';

test('no texture upload for 60 idle frames and exactly one after a splat', () => {
  const layer = new PaintLayer(148, 148);
  try {
    expect(layer.canvas.width).toBeLessThanOrEqual(512);
    const version = layer.texture.version;
    for (let i = 0; i < 60; i++) layer.flush();
    expect(layer.texture.version).toBe(version);
    layer.splat({ x: 12, z: 12, angle: 0.9273, radius: 2, streak: 0 }, 2);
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
