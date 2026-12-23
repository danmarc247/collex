/** The stored mean colours belong to the pictures that ship, so a tint reaches the brightness it names. */
import { expect, test } from 'vitest';
import { SURFACES } from '../../src/engine/assets/manifest';
import { FLOOR_SETS, type FloorSetId } from '../../src/game/view/level/floor/floorSurfaces';

const linear = Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

/** Linear mean of the shipped colour map, every fourth pixel in both directions. */
async function measure(id: FloorSetId): Promise<number[]> {
  const blob = await (await fetch(SURFACES[id].color)).blob();
  const image = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(image.width, image.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('no 2d context');
  ctx.drawImage(image, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, image.width, image.height);
  image.close();
  const sum = [0, 0, 0];
  let n = 0;
  for (let y = 0; y < height; y += 4)
    for (let x = 0; x < width; x += 4, n++)
      for (let c = 0; c < 3; c++) sum[c] = (sum[c] ?? 0) + (linear[data[(y * width + x) * 4 + c] ?? 0] ?? 0);
  return sum.map((s) => s / n);
}

const luminance = (c: readonly number[]) =>
  (c[0] ?? 0) * 0.2126 + (c[1] ?? 0) * 0.7152 + (c[2] ?? 0) * 0.0722;

test.each(Object.keys(FLOOR_SETS) as FloorSetId[])(
  'Mean-normalized tinting: %s reaches its target brightness',
  async (id) => {
    // The material multiplies the scan by tint / mean, so this ratio is the brightness error on screen.
    const ratio = luminance(await measure(id)) / luminance(FLOOR_SETS[id].mean);
    expect(ratio).toBeGreaterThan(0.8);
    expect(ratio).toBeLessThan(1.25);
  },
);
