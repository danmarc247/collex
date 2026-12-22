import { expect, test, vi } from 'vitest';
import { createSparklineRing } from '../../src/engine/viewportCache';

test('High-frequency sparkline redraws allocate zero new SVG elements', () => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Missing Canvas2D');
  document.body.append(canvas);
  const ring = createSparklineRing(64);
  const count = document.querySelectorAll('svg,svg *').length;
  const create = vi.spyOn(document, 'createElementNS');
  try {
    // Two samples per 60 Hz frame, crossing the ring boundary.
    for (let frame = 0; frame < 60; frame++) {
      ring.push(Math.sin(frame));
      ring.push(Math.sin(frame + 0.5));
      ring.draw(ctx);
      expect(document.querySelectorAll('svg,svg *')).toHaveLength(count);
    }
    expect(create.mock.calls.filter(([ns]) => ns === 'http://www.w3.org/2000/svg')).toHaveLength(0);
    expect(ring.length).toBe(64);
    expect(
      ctx.getImageData(0, 0, canvas.width, canvas.height).data.some((v, i) => i % 4 === 3 && v > 0),
    ).toBe(true);
  } finally {
    create.mockRestore();
    canvas.remove();
  }
});
