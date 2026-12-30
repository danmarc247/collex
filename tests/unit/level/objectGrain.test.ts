/** Material kinds and worn edges of furniture and landmarks (surface-harmony: Objects share one finish). */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { recolour } from '../../../src/game/view/level/harmony/finishes';
import { GRAIN, gradeObject } from '../../../src/game/view/level/harmony/objectGrain';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { objectUses } from '../fixtures/objectColours';
import { readFinishes } from '../fixtures/propFiles';

type Paint = readonly [rough: number, metal: number, grey: number];

/** A box with a bevel of `bevel` metres round its front, as the bench in Blender cuts it. */
function plate(bevel: number, [rough, metal, grey]: Paint): THREE.BufferGeometry {
  const ring = (half: number, z: number) =>
    [
      [-half, -half],
      [half, -half],
      [half, half],
      [-half, half],
    ].map(([x, y]) => new THREE.Vector3(x, y, z));
  const layers = [ring(0.4, -0.4), ring(0.4, 0.1 - bevel), ring(0.4 - bevel, 0.1)];
  const at: number[] = [];
  const quad = (...p: (THREE.Vector3 | undefined)[]) => {
    for (const k of [0, 1, 2, 0, 2, 3]) at.push(...(p[k] as THREE.Vector3).toArray());
  };
  quad(...(layers[2] ?? []));
  quad(...[...(layers[0] ?? [])].reverse());
  for (const l of [0, 1])
    for (let k = 0; k < 4; k++)
      quad(layers[l]?.[k], layers[l]?.[(k + 1) % 4], layers[l + 1]?.[(k + 1) % 4], layers[l + 1]?.[k]);
  const g = new THREE.BufferGeometry();
  const n = at.length / 3;
  const fill = (size: number, ...v: number[]) =>
    new THREE.BufferAttribute(
      Float32Array.from({ length: n * size }, (_, i) => v[i % size] as number),
      size,
    );
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(at), 3));
  g.setAttribute('color', fill(3, grey, grey, grey));
  g.setAttribute('aPbr', fill(2, rough, metal));
  g.setAttribute('aEmissive', fill(3, 0, 0, 0));
  return g;
}

const kindOf = (paint: Paint) => gradeObject(plate(0.02, paint)).getAttribute('aPbr').getZ(0) - 1;
/** Wear per corner; 1 minus it is stored, so that a file without grades counts as unworn. */
const wearOf = (g: THREE.BufferGeometry) => {
  const finish = g.getAttribute('aPbr');
  return Array.from({ length: finish.count }, (_, i) => 1 - finish.getW(i));
};

describe('Objects share one finish', () => {
  // Scenario: Grain per material
  test('paint, bare metal, concrete and rubber get a grain each, glass gets none', () => {
    expect(kindOf([0.42, 0.62, 0.06])).toBe(GRAIN.painted);
    expect(kindOf([0.26, 0.26, 0.1])).toBe(GRAIN.painted);
    expect(kindOf([0.29, 0.88, 0.45])).toBe(GRAIN.bare);
    expect(kindOf([0.85, 0.04, 0.13])).toBe(GRAIN.concrete);
    expect(kindOf([0.83, 0.04, 0.005])).toBe(GRAIN.rubber);
    expect(kindOf([0.09, 0.6, 0.04])).toBe(GRAIN.none);
  });

  // Scenario: Grain per material
  test('a lamp gets none, whatever its paint would be, in any model file', async () => {
    let lamps = 0;
    for (const [file, uses] of objectUses()) {
      if (uses.length === 0) continue;
      const g = gradeObject(await readFinishes(file));
      const glow = g.getAttribute('aEmissive');
      const finish = g.getAttribute('aPbr');
      for (let i = 0; i < finish.count; i++) {
        if (Math.max(glow.getX(i), glow.getY(i), glow.getZ(i)) <= 0.05) continue;
        lamps++;
        expect(finish.getZ(i) - 1, `${file}: corner ${i}`).toBe(GRAIN.none);
      }
    }
    expect(lamps).toBeGreaterThan(100);
  });

  // Scenario: Worn edges
  test('the bevel of a plate is worn, its faces are not', () => {
    const g = gradeObject(plate(0.02, [0.42, 0.62, 0.06]));
    g.computeVertexNormals();
    const normal = g.getAttribute('normal');
    wearOf(g).forEach((wear, i) => {
      const slanted = Math.abs(normal.getZ(i)) > 0.2 && Math.abs(normal.getZ(i)) < 0.98;
      expect(wear, `corner ${i}`).toBe(slanted ? 1 : 0);
    });
    // A slope as wide as a hand is a face, not an edge.
    expect(Math.max(...wearOf(gradeObject(plate(0.15, [0.42, 0.62, 0.06]))))).toBe(0);
  });

  // Scenario: Lit edges
  test('a few of the long worn edges shine, never most of them', async () => {
    let lit = 0;
    for (const [file, uses] of objectUses()) {
      if (uses.length === 0 || !file.startsWith('props/')) continue;
      const wear = wearOf(gradeObject(await readFinishes(file)));
      const worn = wear.filter((w) => w >= 1).length;
      const shining = wear.filter((w) => w === 2).length;
      expect(shining / worn, file).toBeLessThan(0.34);
      if (shining) lit++;
    }
    expect(lit).toBeGreaterThan(20);
  });

  test('taking the colours of a Zone keeps grain and wear', () => {
    for (const zone of ['corroded_noir', 'white_void'] as const) {
      const g = gradeObject(plate(0.02, [0.42, 0.62, 0.06]));
      const before = [g.getAttribute('aPbr').getZ(0), ...wearOf(g)];
      recolour(g, ZONE_PALETTES[zone]);
      expect([g.getAttribute('aPbr').getZ(0), ...wearOf(g)]).toEqual(before);
    }
  });

  // Scenario: Grain per material
  test('every object in a Zone has a grain on most of its surface and some worn edge', async () => {
    for (const [file, uses] of objectUses()) {
      if (uses.length === 0) continue;
      const g = gradeObject(await readFinishes(file));
      const finish = g.getAttribute('aPbr');
      const glow = g.getAttribute('aEmissive');
      // Lamps have none by rule; the rest of the surface counts.
      const corners = Array.from({ length: finish.count }, (_, i) => i).filter(
        (i) => Math.max(glow.getX(i), glow.getY(i), glow.getZ(i)) <= 0.01,
      );
      const grained = corners.filter((i) => finish.getZ(i) > 0.5).length / corners.length;
      expect(grained, file).toBeGreaterThan(0.7);
      expect(
        wearOf(g).some((w) => w > 0),
        `${file}: worn edge`,
      ).toBe(true);
    }
  });
});
