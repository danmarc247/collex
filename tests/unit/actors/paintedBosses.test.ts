/** openspec: art-direction-overhaul. The bosses whose whole paint is in maps (scripts/forge-boss.mjs). */
import type { NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import { beforeAll, describe, expect, test } from 'vitest';
import { modelReader } from '../../../scripts/asset-lint.mjs';
import { bossMapFiles } from '../../../src/game/view/actors/bossMaps';
import { BOSS_MODELS } from '../../../src/game/view/actors/bossSpecs';

const PAINTED = [
  ...new Set(
    Object.values(BOSS_MODELS)
      .filter((s) => s.painted)
      .map((s) => s.id),
  ),
];
const file = (id: string, kind: 'color' | 'orm' | 'normal') =>
  `public/${bossMapFiles(id).find((f) => f.endsWith(`_${kind}.webp`))}`;

/** Every fourth pixel of a map in both directions, as red, green, blue from 0 to 1. */
async function pixels(path: string): Promise<number[][]> {
  const { data, info } = await sharp(path).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out: number[][] = [];
  for (let y = 0; y < info.height; y += 4)
    for (let x = 0; x < info.width; x += 4) {
      const at = (y * info.width + x) * info.channels;
      out.push([0, 1, 2].map((k) => (data[at + k] ?? 0) / 255));
    }
  return out;
}

let io: NodeIO;
beforeAll(async () => {
  io = await modelReader();
});

test('the bosses of Sectors IV and V are among them', () => {
  expect(PAINTED).toContain('boss_04_ink_colossus');
  expect(PAINTED).toContain('boss_05_masked_wraith');
});

// Scenario: A boss with its paint in maps
describe.each(PAINTED)('%s', (id) => {
  test('one drawing, with a place in the maps for every corner', async () => {
    const root = (await io.read(`public/assets/bosses/${id}.glb`)).getRoot();
    const parts = root.listMeshes().flatMap((m) => m.listPrimitives());
    expect(parts).toHaveLength(1);
    expect(parts[0]?.listSemantics().sort()).toEqual([
      'JOINTS_0',
      'NORMAL',
      'POSITION',
      'TEXCOORD_0',
      'WEIGHTS_0',
    ]);
    const uv = parts[0]?.getAttribute('TEXCOORD_0');
    if (!uv) throw new Error('no place in the maps');
    for (let i = 0; i < uv.getCount(); i++)
      for (const v of uv.getElement(i, [])) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
  });

  test('three square maps of at most 1,024 pixels', async () => {
    for (const kind of ['color', 'orm', 'normal'] as const) {
      const { width, height } = await sharp(file(id, kind)).metadata();
      expect(width, kind).toBe(height);
      expect(width, kind).toBeLessThanOrEqual(1024);
    }
  });

  test('its material is black, grey or cold slate', async () => {
    const seen = await pixels(file(id, 'color'));
    // The same bound as for the bosses with coloured corners (./bossFiles.test.ts).
    const warm = seen.filter(([r = 0, , b = 0]) => r - b > 0.06).length;
    expect(warm / seen.length).toBeLessThan(0.02);
  });

  test('polished parts and dull ones lie side by side, and some of it shines by itself', async () => {
    const finish = (await pixels(file(id, 'orm'))).filter(([open = 0]) => open > 0);
    expect(finish.filter(([, rough = 1]) => rough < 0.16).length / finish.length).toBeGreaterThan(0.05);
    expect(finish.filter(([, rough = 0]) => rough > 0.4).length / finish.length).toBeGreaterThan(0.2);
    const own = (await pixels(file(id, 'normal'))).filter(([, , light = 0]) => light > 0.8);
    expect(own.length).toBeGreaterThan(10);
  });
});
