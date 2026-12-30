/** openspec: impossible-arsenal. What the files hold: limits, impossible parts, reach and grips of the class. */
import { existsSync, statSync } from 'node:fs';
import type { NodeIO } from '@gltf-transform/core';
import { beforeAll, describe, expect, test } from 'vitest';
import { modelReader } from '../../../scripts/asset-lint.mjs';
import { READY } from '../../../src/game/contracts/impossibleArsenal';
import type { ImpossibleFacts } from '../../../src/game/view/actors/arsenal/impossible/motion';
import { PLAYER_WEAPONS } from '../../../src/game/view/actors/weapons';
import type { WeaponClass } from '../../../src/sim/items';

let io: NodeIO;
beforeAll(async () => {
  io = await modelReader();
});

describe.each([...READY])('%s', (id) => {
  const file = `public/assets/arsenal/${id}.glb`;

  test('keeps to the budget: 5,000 triangles, one material, 1024 pixels, 1 MB', async () => {
    expect(statSync(file).size).toBeLessThanOrEqual(1024 * 1024);
    const root = (await io.read(file)).getRoot();
    expect(root.listMaterials()).toHaveLength(1);
    const pieces = root.listMeshes().flatMap((m) => m.listPrimitives());
    expect(pieces).toHaveLength(1);
    expect((pieces[0]?.getIndices()?.getCount() ?? 0) / 3).toBeLessThanOrEqual(5000);
    for (const t of root.listTextures()) expect(t.getSize()).toEqual([1024, 1024]);
    expect(existsSync(`public/assets/arsenal/${id}.webp`)).toBe(true);
  });

  // Scenario: Three steps side by side
  test('names one impossible part and one movement in tier 5, three and two in tier 6', async () => {
    const root = (await io.read(file)).getRoot();
    const facts = root
      .listNodes()
      .find((n) => n.getMesh())
      ?.getExtras() as unknown as ImpossibleFacts;
    if (facts.tier === 5) {
      expect(facts.cannot).toHaveLength(1);
      expect(facts.moves).toHaveLength(1);
    } else {
      expect(facts.cannot.length).toBeGreaterThanOrEqual(3);
      expect(facts.moves.length).toBeGreaterThanOrEqual(2);
    }
    expect(root.listSkins()[0]?.listJoints()).toHaveLength(facts.moves.length + 1);
  });

  test('reaches as far as the model of its class, and no further than 7 cm beyond it', async () => {
    const root = (await io.read(file)).getRoot();
    const node = root.listNodes().find((n) => n.getMesh());
    const at = node?.getMesh()?.listPrimitives()[0]?.getAttribute('POSITION');
    // Positions are stored as whole numbers; the first bone carries the scale.
    const bind = root.listSkins()[0]?.getInverseBindMatrices()?.getElement(0, []);
    if (!node || !at || !bind) throw Error('no mesh with bones');
    const wc = (node.getExtras() as unknown as ImpossibleFacts).kind as WeaponClass;
    const axis = wc === 'rifle' || wc === 'shotgun' ? 0 : 1;
    const real = (v: number | undefined) => Number(v) * Number(bind[axis * 5]) + Number(bind[12 + axis]);
    const own = PLAYER_WEAPONS[wc]();
    own.computeBoundingBox();
    const box = own.boundingBox;
    if (!box) throw Error('no box');
    expect(Math.abs(real(at.getMaxNormalized([])[axis]) - box.max.getComponent(axis))).toBeLessThan(0.07);
    expect(Math.abs(real(at.getMinNormalized([])[axis]) - box.min.getComponent(axis))).toBeLessThan(0.07);
  });
});
