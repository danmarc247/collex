/** The two shipped figures of K-04 (scripts/blender/hero.py, scripts/forge-hero.mjs). */
import { readFileSync } from 'node:fs';
import type { Document } from '@gltf-transform/core';
import sharp from 'sharp';
import { beforeAll, describe, expect, test } from 'vitest';
import { modelReader } from '../../../scripts/asset-lint.mjs';
import { DRAWN_BONES } from '../../../src/game/view/actors/heroStance';

const DIR = 'public/assets/characters/hero/';
const LEVELS = [
  ['k04', 11_000, 1024],
  ['k04_portrait', 35_000, 1024],
] as const;
const docs = new Map<string, Document>();

beforeAll(async () => {
  const io = await modelReader();
  for (const [file] of LEVELS) docs.set(file, await io.read(`${DIR}${file}.glb`));
});

function figure(file: string) {
  const [mesh] = (docs.get(file) as Document).getRoot().listMeshes();
  const primitive = mesh?.listPrimitives()[0];
  if (!primitive) throw new Error(`${file} has no mesh`);
  const read = (name: string) => {
    const from = primitive.getAttribute(name);
    if (!from) throw new Error(`${file} has no ${name}`);
    return Array.from({ length: from.getCount() }, (_, i) => from.getElement(i, []) as number[]);
  };
  const index = Array.from(primitive.getIndices()?.getArray() ?? []);
  return { read, index };
}

/** The separate shells of a figure: each with its box in metres and the roughness of its paint. */
function shells(file: string) {
  const { read, index } = figure(file);
  const at = read('POSITION');
  const paint = read('_PBR');
  const ids = new Map<string, number>();
  const place = at.map((p) => {
    const key = p.map((v) => v.toFixed(4)).join();
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key) as number;
  });
  const root = Array.from({ length: ids.size }, (_, i) => i);
  const find = (i: number): number => {
    let r = i;
    while (root[r] !== r) r = root[r] as number;
    return r;
  };
  for (let t = 0; t < index.length; t += 3)
    for (const k of [1, 2])
      root[find(place[index[t + k] as number] as number)] = find(place[index[t] as number] as number);
  const out = new Map<number, { low: number[]; high: number[]; rough: number }>();
  at.forEach((p, i) => {
    const id = find(place[i] as number);
    const shell = out.get(id) ?? { low: [...p], high: [...p], rough: paint[i]?.[0] ?? 0 };
    shell.low = shell.low.map((v, k) => Math.min(v, p[k] as number));
    shell.high = shell.high.map((v, k) => Math.max(v, p[k] as number));
    out.set(id, shell);
  });
  return [...out.values()];
}

const height = (file: string): number => {
  const y = figure(file)
    .read('POSITION')
    .map((p) => p[1] as number);
  return Math.max(...y) - Math.min(...y);
};

// Scenario: Both levels in budget
describe.each(LEVELS)('%s', (file, triangles, pixels) => {
  test('keeps its triangles, its one material and the size of its maps', async () => {
    expect(figure(file).index.length / 3).toBeGreaterThan(5000);
    expect(figure(file).index.length / 3).toBeLessThanOrEqual(triangles);
    expect((docs.get(file) as Document).getRoot().listMaterials()).toHaveLength(1);
    for (const map of ['color', 'orm', 'normal']) {
      const { width, height: rows } = await sharp(`${DIR}maps/${file}_${map}.webp`).metadata();
      expect([width, rows]).toEqual([pixels, pixels]);
    }
  });

  test('hangs every corner on bones of the skeleton, with full weight', () => {
    const { read } = figure(file);
    const joints = read('JOINTS_0');
    read('WEIGHTS_0').forEach((weights, i) => {
      expect(weights.reduce((a, b) => a + b)).toBeCloseTo(1, 2);
      for (const joint of joints[i] ?? []) expect(joint).toBeLessThan(DRAWN_BONES.length);
    });
  });
});

test('both levels are equally tall', () => {
  expect(Math.abs(height('k04') - height('k04_portrait'))).toBeLessThan(0.01);
});

// Scenario: Whole figure without holes to the inside
test('the triangles face the way their corners do', () => {
  const { read, index } = figure('k04');
  const at = read('POSITION');
  const normal = read('NORMAL');
  let away = 0;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at[index[t + k] as number]) as [number[], number[], number[]];
    const n = normal[index[t] as number] as number[];
    const [u, v] = [b, c].map((q) => q.map((x, k) => x - (a[k] as number))) as [number[], number[]];
    const face = [0, 1, 2].map((k) => {
      const [i, j] = [(k + 1) % 3, (k + 2) % 3];
      return (u[i] as number) * (v[j] as number) - (u[j] as number) * (v[i] as number);
    });
    if (face.reduce((sum, x, k) => sum + x * (n[k] as number), 0) < 0) away++;
  }
  expect(away / (index.length / 3)).toBeLessThan(0.01);
});

// Scenario: No armour parts
test('K-04 is dressed, not plated', () => {
  const extras = (docs.get('k04_portrait') as Document).getRoot().listScenes()[0]?.getExtras();
  const parts = extras?.parts as string[];
  expect(
    parts.filter((p) => /pectoral|breast|rib_|thigh|shin|greave|bracer|buckle|pauldron_|groin/.test(p)),
  ).toEqual([]);
  expect(parts).toEqual(
    expect.arrayContaining(['vest_l', 'vest_r', 'strap', 'pocket', 'shaft', 'arm_shell']),
  );
});

// Scenario: Legs in layers
test('the legs wear cloth, straps and plates, and differ from each other', () => {
  const extras = (docs.get('k04_portrait') as Document).getRoot().listScenes()[0]?.getExtras();
  const parts = extras?.parts as string[];
  expect(parts).toEqual(
    expect.arrayContaining(['trousers', 'seat', 'leg_strap', 'knee_plate', 'knee_strap']),
  );
  // The thigh pocket hangs left, the hose runs down the right leg: neither has a twin.
  const only = (file: string, name: string) =>
    [...readFileSync(file, 'utf8').matchAll(new RegExp(`"${name}"`, 'g'))].length;
  for (const one of ['pocket', 'leg_hose']) {
    expect(parts).toContain(one);
    expect(only('scripts/blender/hero_body.py', one)).toBe(1);
  }
});

// Scenario: Legs in layers
test('each leg has its knee plate and straps, one thigh a pocket, the other a hose', () => {
  // Left of the figure is +x. Roughness tells the paint: gloss, leather, cloth, rubber.
  const legs = shells('k04_portrait').filter((s) => (s.high[1] as number) < 1 && (s.low[1] as number) > 0.3);
  const painted = (rough: number) => legs.filter((s) => Math.abs(s.rough - rough) < 0.01);
  const side = (s: (typeof legs)[number]) => Math.sign((s.low[0] as number) + (s.high[0] as number));
  const size = (s: (typeof legs)[number], k: number) => (s.high[k] as number) - (s.low[k] as number);

  expect(painted(0.13).map(side).sort()).toEqual([-1, 1]);
  // A strap is a thin ring round the thigh, above the knee.
  const straps = painted(0.42).filter(
    (s) => (s.low[1] as number) > 0.56 && size(s, 1) < 0.05 && size(s, 2) > 0.1,
  );
  for (const leg of [-1, 1]) expect(straps.filter((s) => side(s) === leg).length).toBeGreaterThanOrEqual(2);
  // The pocket stands off the outside of a thigh; the hose runs thin from hip to shin.
  const pockets = painted(0.86).filter((s) => size(s, 1) > 0.1 && size(s, 1) < 0.25);
  expect(pockets.map(side)).toEqual([1]);
  const hoses = painted(0.46).filter((s) => size(s, 1) > 0.4 && size(s, 0) < 0.06);
  expect(hoses.map(side)).toEqual([-1]);
});

// Scenario: Materials lie apart
test('the portrait has pale shells, dark matt cloth and a black polished visor', async () => {
  const { read } = figure('k04_portrait');
  const [at, uv] = [read('POSITION'), read('TEXCOORD_0')];
  const map = async (name: string) =>
    sharp(`${DIR}maps/k04_portrait_${name}.webp`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const [color, orm] = [await map('color'), await map('orm')];
  /** Middle brightness (linear) and roughness of all corners in a place of the drawing pose. */
  const middle = (inside: (x: number, y: number, z: number) => boolean) => {
    const seen = at.flatMap(([x = 0, y = 0, z = 0], i) => {
      if (!inside(x, y, z)) return [];
      const [u = 0, v = 0] = uv[i] ?? [];
      const { width, height: rows, channels } = color.info;
      const k = (Math.floor(v * rows) * width + Math.floor(u * width)) * channels;
      const [r, g, b] = [0, 1, 2].map((c) => ((color.data[k + c] as number) / 255) ** 2.2) as [
        number,
        number,
        number,
      ];
      return [{ light: 0.2126 * r + 0.7152 * g + 0.0722 * b, rough: (orm.data[k + 1] as number) / 255 }];
    });
    expect(seen.length).toBeGreaterThan(20);
    const of = (key: 'light' | 'rough') =>
      seen.map((s) => s[key]).sort((a, b) => a - b)[seen.length >> 1] as number;
    return { light: of('light'), rough: of('rough') };
  };
  const shell = middle((x, y, z) => y > 1.69 && y < 1.77 && Math.abs(x) < 0.09 && z < 0.02);
  const cloth = middle((x, y) => y > 0.58 && y < 0.8 && Math.abs(x) < 0.16);
  const visor = middle((x, y, z) => Math.abs(y - 1.61) < 0.05 && Math.abs(x) < 0.05 && z > 0.1);
  expect(shell.light).toBeGreaterThan(cloth.light * 8);
  expect(cloth.rough).toBeGreaterThan(0.75);
  expect(visor.light).toBeLessThan(cloth.light);
  expect(visor.rough).toBeLessThan(0.15);
});
