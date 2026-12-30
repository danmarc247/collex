/** The light strips of K-04: how much of the figure they are, and how the faulty one behaves. */
import sharp from 'sharp';
import { describe, expect, test } from 'vitest';
import { modelReader } from '../../../scripts/asset-lint.mjs';
import { STRIP, stripFault } from '../../../src/game/view/actors/heroStrips';
import { computePlayerGlowState } from '../../../src/game/view/actors/playerGlow';
import { mostFlashes } from '../fixtures/flashes';

const DIR = 'public/assets/characters/hero/';
type P = readonly [number, number, number];

/** Share of the lamp map in the area turned towards `eye`; the visor ring counts as well. */
async function litShare(file: string, eye: P): Promise<number> {
  const primitive = (await (await modelReader()).read(`${DIR}${file}.glb`))
    .getRoot()
    .listMeshes()[0]
    ?.listPrimitives()[0];
  const { data, info } = await sharp(`${DIR}maps/${file}_normal.webp`)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const read = (name: string) => {
    const from = primitive?.getAttribute(name);
    if (!from) throw new Error(`no ${name}`);
    return Array.from({ length: from.getCount() }, (_, i) => from.getElement(i, []) as number[]);
  };
  const at = read('POSITION') as unknown as P[];
  const uv = read('TEXCOORD_0') as unknown as [number, number][];
  const index = primitive?.getIndices()?.getArray() ?? [];
  let all = 0;
  let lit = 0;
  for (let t = 0; t < index.length; t += 3) {
    const [i, j, k] = [index[t], index[t + 1], index[t + 2]] as [number, number, number];
    const [a, b, c] = [at[i], at[j], at[k]] as [P, P, P];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
    const area =
      eye[0] * (u[1] * v[2] - u[2] * v[1]) +
      eye[1] * (u[2] * v[0] - u[0] * v[2]) +
      eye[2] * (u[0] * v[1] - u[1] * v[0]);
    if (area <= 0) continue;
    let light = 0;
    const spots = [
      [0.33, 0.33],
      [0.6, 0.2],
      [0.2, 0.6],
      [0.2, 0.2],
      [0.1, 0.8],
      [0.8, 0.1],
      [0.1, 0.1],
    ] as const;
    for (const [q, r] of spots) {
      const mix = (n: 0 | 1) =>
        (uv[i]?.[n] ?? 0) * (1 - q - r) + (uv[j]?.[n] ?? 0) * q + (uv[k]?.[n] ?? 0) * r;
      const [x, y] = [mix(0), mix(1)].map((s) => Math.min(info.width - 1, Math.floor(s * info.width))) as [
        number,
        number,
      ];
      const e = Math.min(1, Math.max(0, ((data[(y * info.width + x) * 3 + 2] ?? 0) / 255 - 0.5) / 0.35));
      light += (e * e * (3 - 2 * e)) / spots.length;
    }
    all += area;
    lit += area * light;
  }
  return lit / all;
}

// Scenario: Few strips on real edges
test.each(['k04', 'k04_portrait'])(
  '%s: at most 3 % of what the game camera sees gives light',
  async (file) => {
    const shares: number[] = [];
    for (let turn = 0; turn < 8; turn++) {
      const a = (turn * Math.PI) / 4;
      shares.push(await litShare(file, [Math.sin(a) * 0.64, 0.77, Math.cos(a) * 0.64]));
    }
    expect(Math.max(...shares)).toBeLessThanOrEqual(0.03);
    // From behind they are there at all.
    expect(shares[4]).toBeGreaterThan(0.005);
  },
);

describe('faulty strip', () => {
  const series = (extra: object) =>
    Array.from(
      { length: 60 * 12 },
      (_, i) => computePlayerGlowState({ hpRatio: 1, time: i / 60, ...extra }).stripFault,
    );

  // Scenario: One strip is faulty
  test('drops out now and then, with at most three flashes a second', () => {
    expect(Math.min(...series({}))).toBe(STRIP.faint);
    expect(mostFlashes(series({}))).toBeLessThanOrEqual(3);
    expect(mostFlashes(series({}))).toBeGreaterThan(0);
  });

  test.each([{ reducedMotion: true }, { reduceFlashing: true }])('holds one level with %o', (extra) => {
    expect(new Set(series(extra)).size).toBe(1);
  });

  test('never leaves its range, also before time zero', () => {
    for (const t of [-7.3, 0, 1e6]) expect(stripFault(t, false)).toBeGreaterThanOrEqual(STRIP.faint);
  });

  test('stays under the level where bloom starts', () => {
    expect(STRIP.most).toBeLessThan(0.94);
  });
});
