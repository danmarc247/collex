/** openspec: art-direction-overhaul, minor-figure-look. What the files of the lean bodies hold. */
import { existsSync } from 'node:fs';
import type { NodeIO } from '@gltf-transform/core';
import { beforeAll, describe, expect, test } from 'vitest';
import { modelReader } from '../../../scripts/asset-lint.mjs';
import { FINALE_KITS, isLean, kitsOfZone, SECTOR_KITS } from '../../../src/game/view/actors/kits/table';
import { SECTORS } from '../../../src/game/view/level/tilesets';
import { finaleOperativeStations } from '../../../src/sim/level';

/** Every body on the lean skeleton, and the two hounds. */
const BODIES = [
  ...new Set([...Object.values(SECTOR_KITS), FINALE_KITS].flatMap((kits) => Object.values(kits))),
].filter((id) => isLean(id) || id.endsWith('_hound'));
const ENEMY_KINDS = ['standin', 'runner', 'enforcer', 'heretic', 'drone'] as const;
const VERSIONS = ['parts', 'crowd'] as const;

let io: NodeIO;
beforeAll(async () => {
  io = await modelReader();
});

interface Surface {
  readonly color: readonly number[];
  readonly rough: number;
  readonly metal: number;
}

/** Surfaces that differ to the eye: colour, roughness or metal is a clear step apart. */
function surfacesOf(all: readonly Surface[]): Surface[] {
  const found: Surface[] = [];
  for (const s of all) {
    const same = (o: Surface) =>
      Math.abs(o.rough - s.rough) < 0.03 &&
      Math.abs(o.metal - s.metal) < 0.03 &&
      Math.hypot(...o.color.map((c, i) => c - (s.color[i] ?? 0))) < 0.06;
    if (!found.some(same)) found.push(s);
  }
  return found;
}

describe.each(BODIES)('%s', (id) => {
  test.each(VERSIONS)('Surfaces of a body: %s', async (version) => {
    // Scenario: Surfaces of a body
    const doc = await io.read(`public/assets/enemies/${version}/${id}.glb`);
    const root = doc.getRoot();
    expect(root.listMaterials()).toHaveLength(1);
    const surfaces: Surface[] = [];
    const lights = new Set<string>();
    for (const mesh of root.listMeshes())
      for (const prim of mesh.listPrimitives()) {
        const color = prim.getAttribute('COLOR_0');
        const finish = prim.getAttribute('_FINISH');
        if (!color || !finish) throw new Error(`${mesh.getName()} has no finish of its own`);
        for (let i = 0; i < color.getCount(); i++) {
          const c = color.getElement(i, []);
          const [rough = 0, metal = 0, light = 0] = finish.getElement(i, []);
          const top = Math.max(...c, 1e-4);
          // Compared by hue, because the baked shading darkens one paint in many steps.
          const hue = c.map((v) => v / top);
          if (light > 0.5) lights.add(hue.map((v) => v.toFixed(1)).join());
          else surfaces.push({ color: hue.map((v) => v * 0.2), rough, metal });
        }
      }
    expect(surfacesOf(surfaces).length).toBeGreaterThanOrEqual(5);
    expect(lights.size).toBeLessThanOrEqual(1);
  });
});

test.each([1, 2, 3, 4, 5])(
  'Sector %i has bodies: every role has one of its own, in both versions',
  (sector) => {
    // Scenario: Sector I has bodies
    const zones = SECTORS.find((s) => s.sector === sector)?.zones ?? [];
    expect(zones.length).toBeGreaterThan(0);
    for (const zone of zones) {
      const kits = kitsOfZone(zone);
      const worn = ENEMY_KINDS.map((kind) => kits?.[kind]);
      expect(worn, zone).not.toContain(undefined);
      expect(new Set(worn).size, zone).toBe(ENEMY_KINDS.length);
      for (const id of worn)
        for (const version of VERSIONS)
          expect(existsSync(`public/assets/enemies/${version}/${id}.glb`), `${version}/${id}`).toBe(true);
    }
  },
);

test('The finale has bodies: each role that stands there has one that no Sector uses', () => {
  // Scenario: The finale has bodies
  const worn = Object.values(FINALE_KITS);
  expect(Object.keys(FINALE_KITS).sort()).toEqual(
    [...new Set(finaleOperativeStations().map((s) => s.kind))].sort(),
  );
  expect(new Set(worn).size).toBe(worn.length);
  const others = new Set(Object.values(SECTOR_KITS).flatMap((kits) => Object.values(kits)));
  for (const id of worn) {
    expect(others.has(id), id).toBe(false);
    for (const version of VERSIONS)
      expect(existsSync(`public/assets/enemies/${version}/${id}.glb`), `${version}/${id}`).toBe(true);
  }
});
