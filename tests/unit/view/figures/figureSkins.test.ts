/** openspec: art-direction-overhaul, minor-figure-look. Bodies with baked maps: files, table and downloads agree. */
import { existsSync, statSync } from 'node:fs';
import type { NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import * as THREE from 'three/webgpu';
import { beforeAll, describe, expect, test } from 'vitest';
import { modelReader } from '../../../../scripts/asset-lint.mjs';
import { kitsOfZone, TEXTURED_KITS } from '../../../../src/game/view/actors/kits/table';
import { LAYERS, LIBRARY_FILE } from '../../../../src/game/view/actors/skin/library';
import { skinFiles } from '../../../../src/game/view/actors/skin/maps';
import { wearPlain } from '../../../../src/game/view/actors/skin/plain';
import { SKIN } from '../../../../src/game/view/actors/skin/surface';
import { placeFiles } from '../../../../src/game/view/level/placeFiles';
import { SECTORS } from '../../../../src/game/view/level/tilesets';
import { ZONE_DOWNLOAD_BUDGET_BYTES } from '../../../shared/downloadBudget';

const ZONES = [...SECTORS.flatMap((s) => s.zones), 'wet_room_finale'] as const;
const IDS = [...new Set(ZONES.flatMap((zone) => Object.values(kitsOfZone(zone) ?? {})))];
/** A Zone downloads at most this much (GAME.md, Quality bar). */
const ZONE_BYTES = ZONE_DOWNLOAD_BUDGET_BYTES;

let io: NodeIO;
beforeAll(async () => {
  io = await modelReader();
});

async function wears(version: 'parts' | 'crowd', id: string): Promise<boolean> {
  const doc = await io.read(`public/assets/enemies/${version}/${id}.glb`);
  return doc
    .getRoot()
    .listMeshes()
    .some((m) => m.listPrimitives().some((p) => p.getAttribute('_SKIN')));
}

test('Every campaign role has a baked surface', () => {
  expect([...TEXTURED_KITS].sort()).toEqual([...IDS].sort());
});

test.each(IDS)('%s has maps only if the table says so, and never on its crowd version', async (id) => {
  const textured = TEXTURED_KITS.has(id);
  expect(await wears('parts', id)).toBe(textured);
  expect(await wears('crowd', id)).toBe(false);
  for (const file of skinFiles(id)) expect(existsSync(`public/${file}`), file).toBe(textured);
});

test('The library holds one row per material', async () => {
  const { width = 0, height = 0 } = await sharp(`public/${LIBRARY_FILE}`).metadata();
  expect(height / LAYERS.length).toBe(width / 2);
});

describe.each([...TEXTURED_KITS])('%s', (id) => {
  test('The corner that the crowd version reads is flat, open and clean', async () => {
    const [normal = '', mask = ''] = skinFiles(id);
    const first = async (file: string) => [
      ...(await sharp(`public/${file}`).extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer()),
    ];
    const [x = 0, y = 0, stencil = 255] = await first(normal);
    expect(Math.hypot(x - 128, y - 128)).toBeLessThan(12);
    expect(stencil).toBeLessThan(24);
    const [open = 0, worn = 255, dirt = 255] = await first(mask);
    expect(open).toBeGreaterThan(235);
    expect(Math.max(worn, dirt)).toBeLessThan(24);
  });
});

describe.each(ZONES)('%s', (zone) => {
  test('A Zone fetches the maps of its bodies, and only where they are drawn', async () => {
    const worn = Object.values(kitsOfZone(zone) ?? {}).filter((id) => TEXTURED_KITS.has(id));
    const maps = worn.length ? [LIBRARY_FILE, ...worn.flatMap(skinFiles)] : [];
    const high = await placeFiles(zone, 'ultra');
    expect(high.filter((f) => f.includes('enemies/maps/')).sort()).toEqual([...maps].sort());
    // The low tier draws the crowd version everywhere.
    const low = await placeFiles(zone, 'low');
    expect(low.filter((f) => f.includes('enemies/maps/'))).toEqual([]);
    if (worn.length)
      expect(high.reduce((sum, f) => sum + statSync(`public/${f}`).size, 0)).toBeLessThan(ZONE_BYTES);
  });
});

test('The crowd version fits the draw call of a skinned body and reads the plain corner', () => {
  const geometry = (count: number) =>
    new THREE.BufferGeometry().setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(count * 3), 3),
    );
  const full = geometry(6)
    .setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(12).fill(9), 2, true))
    .setAttribute(SKIN, new THREE.BufferAttribute(new Float32Array(18).fill(2), 3));
  const crowd = geometry(3);
  wearPlain(full, crowd);
  for (const [name, attribute] of Object.entries(full.attributes)) {
    const own = crowd.getAttribute(name);
    expect([own.itemSize, own.normalized, own.count]).toEqual([attribute.itemSize, attribute.normalized, 3]);
  }
  expect([...crowd.getAttribute('uv').array, ...crowd.getAttribute(SKIN).array].every((v) => v === 0)).toBe(
    true,
  );
  // A body without maps stays as it is.
  const bare = geometry(3);
  wearPlain(geometry(6), bare);
  expect(Object.keys(bare.attributes)).toEqual(['position']);
});
