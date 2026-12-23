import { expect, test } from 'vitest';
import { glyph, mapGlyphs } from '../../src/game/hud/glyphs';
import { buildIcon, ICON_SET } from '../../src/game/hud/itemIcons';

const pairs = [
  ['pneumatic_shotgun', 'slurry_shotgun'],
  ['telephoto_rifle', 'longlens_rifle'],
] as const;
const keys = [...pairs.flat(), 'cable_truncheon', 'steel_toe_treads', 'prop_brick'];

async function raster(key: string) {
  const entry = ICON_SET.find(({ data }) => data.key === key);
  if (!entry) throw new Error(`Missing drawing ${key}`);
  return rasterSvg(buildIcon(entry.data, 24), 24);
}

async function rasterSvg(svg: SVGElement, size: number) {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Cannot rasterise icon');
  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0, 0, size, size).data;
  // Weight the edges by opacity so anti-aliasing does not turn a hairline into two full pixels.
  return Array.from({ length: size * size }, (_, i) => (pixels[4 * i + 3] ?? 0) / 255);
}

test.each(keys)('%s reads at 24 pixels', async (key) => {
  const pixels = await raster(key);
  const coverage = pixels.reduce((a, b) => a + b) / pixels.length;
  expect(coverage).toBeGreaterThanOrEqual(0.08);
  expect(coverage).toBeLessThanOrEqual(0.3);
  const ink = pixels.flatMap((alpha, i) => (alpha >= 0.5 ? [i] : []));
  const span = (coords: number[]) => Math.max(...coords) - Math.min(...coords) + 1;
  expect(
    Math.max(span(ink.map((i) => i % 24)), span(ink.map((i) => Math.floor(i / 24)))),
  ).toBeGreaterThanOrEqual(16);
});

test.each(pairs)('%s differs from %s at 24 pixels', async (a, b) => {
  const left = await raster(a);
  const right = await raster(b);
  expect(difference(left, right)).toBeGreaterThanOrEqual(0.12);
});

function difference(left: number[], right: number[]) {
  let diff = 0,
    union = 0;
  for (const [i, p] of left.entries()) {
    const q = right[i] ?? 0;
    diff += Math.abs(p - q);
    union += Math.max(p, q);
  }
  return diff / union;
}

test('map outlines differ by at least 12% of the ink at 16 pixels', async () => {
  const masks = await Promise.all(Object.values(mapGlyphs).map((data) => rasterSvg(glyph(data, 16), 16)));
  for (const [i, left] of masks.entries())
    for (const right of masks.slice(i + 1)) expect(difference(left, right)).toBeGreaterThanOrEqual(0.12);
});
