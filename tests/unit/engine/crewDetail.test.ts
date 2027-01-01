/** openspec: art-direction-overhaul, outpost-operators. Maps and far versions of the walking crew. */
import { existsSync } from 'node:fs';
import type { NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import type * as THREE from 'three/webgpu';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { modelReader } from '../../../scripts/asset-lint.mjs';
import { createHubNpcView, disposeSharedHubNpcCache } from '../../../src/game/view/actors/hubNpcView';
import { CREW_PIECES, crewBody } from '../../../src/game/view/actors/hubNpcView/crewBodies';
import { CREW_MAPS_FILE, crewFiles } from '../../../src/game/view/actors/hubNpcView/crewMaps';
import { plainCorner, rowsOf, SHEET } from '../../../src/game/view/actors/people/personMaps';
import { LAYERS, LIBRARY_FILE } from '../../../src/game/view/actors/skin/library';
import { placeFiles } from '../../../src/game/view/level/placeFiles';
import { operatorFiles } from '../../../src/game/view/level/stations/operatorModel';
import { HUB_OPERATORS } from '../../../src/game/view/level/stations/stationModels';
import { HUB_CREW_CAST, HUB_CREW_IDS } from '../../../src/sim/npc/crewCast';
import { crewFromDisk } from '../fixtures/crewFiles';

let io: NodeIO;
beforeAll(async () => {
  io = await modelReader();
  await crewFromDisk();
});
afterEach(disposeSharedHubNpcCache);

const body = async (file: string) => {
  const root = (await io.read(`public/assets/characters/${file}.glb`)).getRoot();
  const prim = root.listMeshes()[0]?.listPrimitives()[0];
  if (!prim) throw new Error(`${file} is empty`);
  return prim;
};
const triangles = (g: THREE.BufferGeometry) => (g.index?.count ?? 0) / 3;

// Scenario: Body of a person
describe.each(HUB_CREW_IDS)('crew_%s', (id) => {
  test('has a far version of at most 700 triangles, and maps only on the near one', async () => {
    const [near, far] = await Promise.all([body(`crew_${id}`), body(`far/crew_${id}`)]);
    expect((far.getIndices()?.getCount() ?? 0) / 3).toBeLessThanOrEqual(700);
    expect(far.getAttribute('_SKIN')).toBeNull();
    const skin = near.getAttribute('_SKIN');
    for (let i = 0; i < (skin?.getCount() ?? 0); i++)
      expect(LAYERS.map((_, k) => k)).toContain(skin?.getElement(i, [])[0]);
    expect(near.getAttribute('TEXCOORD_0')?.getCount()).toBe(skin?.getCount());
  });

  test('near and far bend at the same joints and light only their lamps', () => {
    const { pieces, far } = crewBody(id);
    expect(pieces).toHaveLength(CREW_PIECES);
    expect(far).toHaveLength(CREW_PIECES);
    for (const [i, piece] of pieces.entries()) {
      const other = far[i] as THREE.BufferGeometry;
      expect(triangles(other)).toBeGreaterThan(0);
      expect(triangles(other)).toBeLessThan(triangles(piece));
      expect(Object.keys(other.attributes).sort()).toEqual(Object.keys(piece.attributes).sort());
      const light = piece.getAttribute('aFinish');
      for (let k = 0; k < light.count; k++) expect([0, 1]).toContain(Math.round(light.getZ(k) * 255) / 255);
    }
  });
});

// Scenario: Maps of the suits
test('the sheet holds one row per person', async () => {
  const { width, height } = await sharp(`public/${CREW_MAPS_FILE}`).metadata();
  expect([width, height]).toEqual([SHEET * 2, SHEET * HUB_CREW_IDS.length]);
});

test('every person has a plain first texel for the far version', () => {
  const map = new Uint8Array(4 * 4 * 4 * 2).fill(7);
  plainCorner(map, 4, 2, [255, 0, 0, 255]);
  for (const person of [0, 1]) {
    const first = person * 4 * 4 * 4;
    expect([...map.subarray(first, first + 8)]).toEqual([255, 0, 0, 255, 255, 0, 0, 255]);
    expect(map[first + 8]).toBe(7);
  }
});

test('the sheet falls into one layer per person and map', () => {
  // Two people, maps of 2 by 2: every texel holds the number of its map and person.
  const sheet = new Uint8ClampedArray(4 * 4 * 4);
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 4; x++)
      sheet.fill((y < 2 ? 0 : 10) + (x < 2 ? 1 : 2), (y * 4 + x) * 4, (y * 4 + x + 1) * 4);
  const [normal, mask] = rowsOf((i) => sheet.subarray(i * 32, (i + 1) * 32), 2, 2);
  expect([...normal]).toEqual([...Array(16).fill(1), ...Array(16).fill(11)]);
  expect([...mask]).toEqual([...Array(16).fill(2), ...Array(16).fill(12)]);
});

test('Outpost-04 fetches what its tier draws, and no other place does', async () => {
  const wanted = (files: string[]) => files.filter((f) => f.includes('/crew_') || f === LIBRARY_FILE).sort();
  expect(wanted(await placeFiles('projection_sanctuary', 'high'))).toEqual([...crewFiles(true)].sort());
  expect(wanted(await placeFiles('projection_sanctuary', 'low'))).toEqual([...crewFiles(false)].sort());
  expect(crewFiles(false).every((f) => f.includes('/far/'))).toBe(true);
  expect(wanted(await placeFiles('corroded_noir', 'low'))).toEqual([]);
});

// Scenario: Far people cost less
test('people far from the player show the far version, still in one drawing', () => {
  const view = createHubNpcView();
  const drawn = () => {
    let sum = 0;
    for (const [person] of view.slots.entries())
      for (let i = 0; i < CREW_PIECES; i++) {
        const shape = view.silhouetteBatch.getGeometryIdAt(person * CREW_PIECES + i);
        sum += (view.silhouetteBatch.getGeometryRangeAt(shape)?.count ?? 0) / 3;
      }
    return sum;
  };
  const at = (x: number) =>
    HUB_CREW_CAST.map(({ npcId }) => ({
      id: npcId,
      x,
      z: 0,
      yaw: 0,
      state: 'idle_console' as const,
      braced: false,
    }));
  view.sync(at(3), null, 1 / 60, null, { x: 0, z: 0 });
  const near = drawn();
  view.sync(at(40), null, 1 / 60, null, { x: 0, z: 0 });
  const far = drawn();
  expect(far).toBeLessThan(near * 0.45);
  // Around the border nobody flickers between both.
  const border = [];
  for (const x of [12.4, 12.6, 12.4, 12.6]) {
    view.sync(at(x), null, 1 / 60, null, { x: 0, z: 0 });
    border.push(drawn());
  }
  expect(new Set(border).size).toBe(1);
  // Without a player (dialogue, review) everybody is near.
  view.sync(at(40), null, 1 / 60);
  expect(drawn()).toBe(near);
  view.dispose();
});

// Scenario: Far people cost less
test.each(HUB_OPERATORS)('%s has a simple version for tiers without detail, and its own maps', async (id) => {
  const [near, far] = await Promise.all([body(id), body(`far/${id}`)]);
  expect((far.getIndices()?.getCount() ?? 0) / 3).toBeLessThanOrEqual(700);
  expect(near.getAttribute('_SKIN')).not.toBeNull();
  expect(far.getAttribute('_SKIN')).toBeNull();
  for (const detail of [true, false])
    for (const file of operatorFiles(id, detail)) expect(existsSync(`public/${file}`), file).toBe(true);
  expect(operatorFiles(id, false)).toEqual([`assets/characters/far/${id}.glb`]);
});

// Scenario: Maps of the suits
test.each([...HUB_CREW_IDS.map((id) => `crew_${id}`), ...HUB_OPERATORS])(
  '%s has a few polished shells that catch the lamps, at most a third of the figure',
  async (id) => {
    const near = await body(id);
    const at = near.getAttribute('POSITION');
    const finish = near.getAttribute('_FINISH');
    const index = near.getIndices();
    if (!at || !finish || !index) throw new Error(`${id} is empty`);
    const corner = (i: number) => {
      const k = index.getScalar(i);
      const [x = 0, y = 0, z = 0] = at.getElement(k, []);
      return { x, y, z, rough: finish.getElement(k, [])[0] ?? 1 };
    };
    let all = 0;
    let polished = 0;
    for (let i = 0; i < index.getCount(); i += 3) {
      const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)];
      const u = [b.x - a.x, b.y - a.y, b.z - a.z] as const;
      const v = [c.x - a.x, c.y - a.y, c.z - a.z] as const;
      const area = Math.hypot(
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
      );
      all += area;
      if (a.rough < 0.18) polished += area;
    }
    expect(polished / all).toBeGreaterThan(0.02);
    expect(polished / all).toBeLessThan(0.34);
  },
);
