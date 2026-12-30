import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { beforeAll, describe, expect, test } from 'vitest';

/** The tiling materials that the bodies are baked from: assets-src/materials/README.md. */
const LIBRARY = resolve(import.meta.dirname, '../../../assets-src/materials');
const REQUIRED_NAMES = [
  'forged',
  'brushed',
  'painted',
  'ceramic',
  'bone',
  'rubber',
  'cloth',
  'oxide',
  'slag',
  'sinew',
] as const;
const MAPS = ['grey', 'roughness', 'normal', 'cavity', 'wear'] as const;
const SIZE = 1024;

interface Entry {
  readonly name: string;
  readonly tileMetres: number;
  readonly reliefMillimetres: number;
  readonly normalY: string;
  readonly metal: number;
}
interface Picture {
  readonly px: Uint8Array;
  readonly channels: number;
  readonly width: number;
  readonly height: number;
}

const indexFile = join(LIBRARY, 'materials.json');
const index: Entry[] = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')).materials : [];
const names = [...new Set([...REQUIRED_NAMES, ...index.map(({ name }) => name)])];
const mapFile = (name: string, map: string) => join(LIBRARY, name, `${map}.webp`);

async function open(file: string): Promise<Picture> {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  return { px: data, channels: info.channels, width: info.width, height: info.height };
}

/** Mean difference between each line and the next one, the last entry across the border. */
function steps({ px, channels }: Picture, across: 'x' | 'y'): number[] {
  const [step, line] = across === 'x' ? [channels, SIZE * channels] : [SIZE * channels, channels];
  return Array.from({ length: SIZE }, (_, k) => {
    const next = (k + 1) % SIZE;
    let sum = 0;
    for (let l = 0; l < SIZE; l++)
      for (let c = 0; c < channels; c++)
        sum += Math.abs((px[l * line + k * step + c] ?? 0) - (px[l * line + next * step + c] ?? 0));
    return sum / SIZE / channels;
  });
}

test('the library lists all ten materials with their real size', () => {
  expect(index.map(({ name }) => name)).toEqual(expect.arrayContaining([...REQUIRED_NAMES]));
  expect(new Set(index.map(({ name }) => name)).size).toBe(index.length);
  for (const entry of index) {
    expect(entry.tileMetres).toBeGreaterThan(0.05);
    expect(entry.tileMetres).toBeLessThan(2);
    expect(entry.reliefMillimetres).toBeGreaterThan(0);
    expect(entry.normalY).toBe('up');
    expect(entry.metal).toBeGreaterThanOrEqual(0);
    expect(entry.metal).toBeLessThanOrEqual(1);
  }
});

test('the committed masters stay under 40 MB', () => {
  expect(existsSync(LIBRARY)).toBe(true);
  const bytes = readdirSync(LIBRARY, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .reduce((sum, f) => sum + statSync(join(f.parentPath, f.name)).size, 0);
  expect(bytes).toBeLessThan(40e6);
});

describe.each(names)('material %s', (name) => {
  const maps = new Map<string, Picture>();
  const get = (map: string): Picture => {
    const picture = maps.get(map);
    if (!picture) throw new Error(`${name}/${map}.webp is missing`);
    return picture;
  };
  beforeAll(async () => {
    for (const map of MAPS) if (existsSync(mapFile(name, map))) maps.set(map, await open(mapFile(name, map)));
  });

  test('has every map at full size, and says how it was made', () => {
    for (const map of MAPS) {
      const { width, height, channels } = get(map);
      expect([map, width, height, channels]).toEqual([map, SIZE, SIZE, 3]);
    }
    const made = JSON.parse(readFileSync(join(LIBRARY, name, 'made.json'), 'utf8'));
    expect(made.tool).toBeTruthy();
    expect(made.seed).toBeTypeOf('number');
    expect(made.normalY).toBe('up');
    expect(made.mapColorSpaces).toEqual({
      grey: 'linear',
      roughness: 'linear',
      normal: 'linear',
      cavity: 'linear',
      wear: 'linear',
    });
    // At least three candidates from two routes, or the route that is missing is written down with its reason.
    const routes = new Set(made.candidates.map((c: { route: string }) => c.route));
    if (made.candidates.length < 3 || routes.size < 2) {
      expect(made.notCompared?.length).toBeGreaterThanOrEqual(1);
    }
    for (const gap of made.notCompared ?? []) {
      expect(gap.route).toBeTruthy();
      expect(gap.reason).toBeTruthy();
      expect(routes.has(gap.route)).toBe(false);
    }
    expect(made.candidates.length).toBeGreaterThanOrEqual(1);
    for (const candidate of made.candidates) {
      expect(candidate.prompt || candidate.graph).toBeTruthy();
      expect(candidate.seed).toBeTypeOf('number');
    }
  });

  test('the grey map has no hue, a middle value and no patch that shows the repeat', () => {
    const { px } = get('grey');
    let sum = 0;
    let chroma = 0;
    const blocks = new Float64Array(64);
    for (let i = 0; i < SIZE * SIZE; i++) {
      const [r = 0, g = 0, b = 0] = px.subarray(i * 3, i * 3 + 3);
      chroma = Math.max(chroma, Math.max(r, g, b) - Math.min(r, g, b));
      sum += g;
      const block = Math.floor(i / SIZE / 128) * 8 + Math.floor((i % SIZE) / 128);
      blocks[block] = (blocks[block] ?? 0) + g / 128 / 128 / 255;
    }
    const mean = sum / SIZE / SIZE / 255;
    expect(chroma).toBeLessThanOrEqual(1);
    expect(mean).toBeGreaterThan(0.47);
    expect(mean).toBeLessThan(0.53);
    for (const block of blocks) expect(Math.abs(block - mean)).toBeLessThan(0.09);
  });

  test.each(MAPS)('the %s map runs on across the borders', (map) => {
    for (const across of ['x', 'y'] as const) {
      const all = steps(get(map), across);
      const seam = all.at(-1) ?? Number.POSITIVE_INFINITY;
      const inside = all.slice(0, -1).sort((a, b) => a - b);
      expect(seam).toBeLessThanOrEqual((inside[Math.floor(inside.length * 0.99)] ?? 0) * 1.05 + 0.1);
    }
  });

  test('the normals have unit length, point outwards and do not lean', () => {
    const { px } = get('normal');
    let worst = 0;
    let lowest = 1;
    const lean = [0, 0];
    for (let i = 0; i < px.length; i += 3) {
      const [x = 0, y = 0, z = 0] = [px[i], px[i + 1], px[i + 2]].map((c) => ((c ?? 0) / 255) * 2 - 1);
      worst = Math.max(worst, Math.abs(Math.hypot(x, y, z) - 1));
      lowest = Math.min(lowest, z);
      lean[0] = (lean[0] ?? 0) + x;
      lean[1] = (lean[1] ?? 0) + y;
    }
    expect(worst).toBeLessThan(0.02);
    expect(lowest).toBeGreaterThan(0.1);
    for (const sum of lean) expect(Math.abs(sum / SIZE / SIZE)).toBeLessThan(0.02);
  });

  test('every map but the wear mask carries real variation', () => {
    for (const map of ['grey', 'roughness', 'normal', 'cavity']) {
      const { px } = get(map);
      let sum = 0;
      let square = 0;
      for (let i = 0; i < px.length; i += 3) {
        sum += px[i] ?? 0;
        square += (px[i] ?? 0) ** 2;
      }
      const n = px.length / 3;
      expect(Math.sqrt(square / n - (sum / n) ** 2)).toBeGreaterThan(5);
    }
  });
});
