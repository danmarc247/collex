import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { beforeAll, describe, expect, test } from 'vitest';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';

/** Tiling relief from generative tools: assets-src/patterns/README.md. */
const ROOT = resolve(import.meta.dirname, '../../..');
const LIBRARY = join(ROOT, 'assets-src/patterns');
const MAPS = ['height', 'normal', 'roughness'] as const;
const SIZE = 1024;

interface Pattern {
  readonly name: string;
  readonly tool: string;
  readonly source: string;
  readonly seed: number;
  readonly command: string;
  readonly licence: string;
  readonly use: string;
  readonly zones: readonly string[];
}
interface Picture {
  readonly px: Uint8Array;
  readonly width: number;
  readonly height: number;
  readonly channels: number;
}

const indexFile = join(LIBRARY, 'patterns.json');
const index: Pattern[] = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')).patterns : [];
const readme = existsSync(join(LIBRARY, 'README.md'))
  ? readFileSync(join(LIBRARY, 'README.md'), 'utf8').split('\n')
  : [];

async function open(file: string): Promise<Picture> {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  return { px: data, width: info.width, height: info.height, channels: info.channels };
}

/** Mean difference of each line to the next one. The last entry goes across the border. */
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

test('at least twelve patterns come from at least six tools', () => {
  expect(index.length).toBeGreaterThanOrEqual(12);
  expect(new Set(index.map((p) => p.name)).size).toBe(index.length);
  expect(new Set(index.map((p) => p.tool)).size).toBeGreaterThanOrEqual(6);
  const folders = readdirSync(LIBRARY, { withFileTypes: true }).filter((f) => f.isDirectory());
  expect(folders.map((f) => f.name).sort()).toEqual(index.map((p) => p.name).sort());
});

test('no pattern is meant for every Zone, and no two share the same list', () => {
  const known = Object.keys(ZONE_PALETTES);
  for (const { name, zones } of index) {
    expect(zones.length, name).toBeGreaterThan(0);
    expect(zones.length, name).toBeLessThanOrEqual(6);
    for (const zone of zones) expect(known).toContain(zone);
  }
  const lists = index.map((p) => [...p.zones].sort().join());
  expect(new Set(lists).size).toBe(lists.length);
});

test('the committed maps stay under 40 MB', () => {
  const bytes = readdirSync(LIBRARY, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .reduce((sum, f) => sum + statSync(join(f.parentPath, f.name)).size, 0);
  expect(bytes).toBeLessThan(40e6);
});

describe.each(index)('pattern $name', (entry) => {
  const maps = new Map<string, Picture>();
  const get = (map: string): Picture => {
    const picture = maps.get(map);
    if (!picture) throw new Error(`${entry.name}/${map}.webp is missing`);
    return picture;
  };
  beforeAll(async () => {
    for (const map of MAPS) {
      const file = join(LIBRARY, entry.name, `${map}.webp`);
      if (existsSync(file)) maps.set(map, await open(file));
    }
  });

  test('is complete and can be made again', () => {
    for (const map of MAPS) {
      const { width, height } = get(map);
      expect([map, width, height]).toEqual([map, SIZE, SIZE]);
    }
    expect(existsSync(join(LIBRARY, entry.name, entry.source))).toBe(true);
    expect(entry.seed).toBeTypeOf('number');
    expect(entry.command).toBeTruthy();
    expect(entry.licence).toContain('AGPL-3.0');
    expect(entry.use).toBeTruthy();
  });

  // Scenario: Origin of every file
  test('has its line in the list of sources', () => {
    const line = readme.find((l) => l.startsWith(`| assets-src/patterns/${entry.name}/`));
    expect(line).toContain(entry.tool);
    expect(line).toContain('AGPL-3.0');
  });

  test('height and roughness carry no hue but real variation', () => {
    for (const map of ['height', 'roughness']) {
      const { px, channels } = get(map);
      let chroma = 0;
      let sum = 0;
      let square = 0;
      for (let i = 0; i < px.length; i += channels) {
        const [r = 0, g = 0, b = 0] = channels < 3 ? [px[i], px[i], px[i]] : px.subarray(i, i + 3);
        chroma = Math.max(chroma, Math.max(r, g, b) - Math.min(r, g, b));
        sum += g;
        square += g * g;
      }
      const n = px.length / channels;
      expect(chroma, map).toBeLessThanOrEqual(1);
      expect(Math.sqrt(square / n - (sum / n) ** 2), map).toBeGreaterThan(5);
    }
  });

  test.each(MAPS)('the %s map runs on across the borders', (map) => {
    for (const across of ['x', 'y'] as const) {
      const all = steps(get(map), across);
      const seam = all.at(-1) ?? Number.POSITIVE_INFINITY;
      const inside = all.slice(0, -1).sort((a, b) => a - b);
      expect(seam, across).toBeLessThanOrEqual((inside[Math.floor(inside.length * 0.99)] ?? 0) * 1.05 + 0.1);
    }
  });

  test('no corner of the tile is so light or dark that the repeat shows', () => {
    const { px, channels } = get('height');
    const blocks = new Float64Array(16);
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const block = (y >> 8) * 4 + (x >> 8);
        blocks[block] = (blocks[block] ?? 0) + (px[(y * SIZE + x) * channels] ?? 0) / 65536 / 255;
      }
    expect(Math.max(...blocks) - Math.min(...blocks)).toBeLessThan(0.2);
  });

  test('the normals have unit length, point outwards, do not lean and follow the height', () => {
    const { px, channels } = get('normal');
    const height = get('height');
    const h = (x: number, y: number) =>
      height.px[(((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)) * height.channels] ?? 0;
    let worst = 0;
    let lowest = 1;
    const lean = [0, 0];
    const follow = [0, 0];
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const i = (y * SIZE + x) * channels;
        const nx = ((px[i] ?? 0) / 255) * 2 - 1;
        const ny = ((px[i + 1] ?? 0) / 255) * 2 - 1;
        const nz = ((px[i + 2] ?? 0) / 255) * 2 - 1;
        worst = Math.max(worst, Math.abs(Math.hypot(nx, ny, nz) - 1));
        lowest = Math.min(lowest, nz);
        lean[0] = (lean[0] ?? 0) + nx / SIZE / SIZE;
        lean[1] = (lean[1] ?? 0) + ny / SIZE / SIZE;
        // OpenGL: a slope that rises to the right leans left, one that rises to the top leans down.
        follow[0] = (follow[0] ?? 0) + nx * (h(x - 1, y) - h(x + 1, y));
        follow[1] = (follow[1] ?? 0) + ny * (h(x, y + 1) - h(x, y - 1));
      }
    expect(worst).toBeLessThan(0.02);
    expect(lowest).toBeGreaterThan(0.1);
    for (const sum of lean) expect(Math.abs(sum)).toBeLessThan(0.03);
    for (const sum of follow) expect(sum).toBeGreaterThan(0);
  });
});
