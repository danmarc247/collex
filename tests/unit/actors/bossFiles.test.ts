/** openspec: art-direction-overhaul. What the files of the six boss bodies hold. */
import { existsSync } from 'node:fs';
import type { Document, Node, NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import * as THREE from 'three';
import { beforeAll, describe, expect, test } from 'vitest';
import { modelReader } from '../../../scripts/asset-lint.mjs';
import { BOSS_MODELS } from '../../../src/game/view/actors/bossSpecs';
import { LAYERS } from '../../../src/game/view/actors/skin/library';
import { bossSkinFiles } from '../../../src/game/view/actors/skin/maps';

const CLIPS = ['Attack', 'Death_A', 'Hit_A', 'Idle', 'Run', 'Walk'];
/** Sector II is the only place whose material may be brown, rust or amber (owner, 30 December 2026). */
const RUSTED = 'boss_02_cobalt_leviathan';

test.each([1, 2, 3] as const)('Sector %i boss carries relief and wear', (sector) => {
  expect(BOSS_MODELS[sector].textured).toBe(true);
});

let io: NodeIO;
beforeAll(async () => {
  io = await modelReader();
});

/** Lowest corner on the thighs, shins and feet at every key of `clip`, as a share of the body height. */
function soles(doc: Document, clip: string): number[] {
  const twin = new Map<Node, THREE.Object3D>();
  const copy = (node: Node): THREE.Object3D => {
    const o = new THREE.Object3D();
    o.position.fromArray(node.getTranslation());
    o.quaternion.fromArray(node.getRotation());
    o.scale.fromArray(node.getScale());
    twin.set(node, o);
    for (const child of node.listChildren()) o.add(copy(child));
    return o;
  };
  const top = new THREE.Object3D();
  for (const node of doc.getRoot().listScenes()[0]?.listChildren() ?? []) top.add(copy(node));
  const corners: { bone: THREE.Object3D; at: THREE.Vector3; leg: boolean }[] = [];
  for (const node of doc.getRoot().listNodes()) {
    const skin = node.getSkin();
    const binds = skin?.getInverseBindMatrices();
    if (!skin || !binds) continue;
    const joints = skin.listJoints().map((joint, i) => ({
      bone: twin.get(joint) as THREE.Object3D,
      leg: /^(UpLeg|Leg)_/.test(joint.getName()),
      bind: new THREE.Matrix4().fromArray(binds.getElement(i, [])),
    }));
    for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      const place = prim.getAttribute('POSITION');
      const owner = prim.getAttribute('JOINTS_0');
      for (let i = 0; place && owner && i < place.getCount(); i++) {
        const joint = joints[owner.getElement(i, [])[0] ?? 0];
        if (!joint) throw new Error('a corner without a bone');
        const at = new THREE.Vector3().fromArray(place.getElement(i, [])).applyMatrix4(joint.bind);
        corners.push({ bone: joint.bone, at, leg: joint.leg });
      }
    }
  }
  const at = new THREE.Vector3();
  const height = (c: (typeof corners)[number]) => at.copy(c.at).applyMatrix4(c.bone.matrixWorld).y;
  top.updateMatrixWorld(true);
  const all = corners.map(height);
  const floor = Math.min(...all);
  const tall = Math.max(...all) - floor;
  const legs = corners.filter((c) => c.leg);
  const channels = doc
    .getRoot()
    .listAnimations()
    .find((a) => a.getName() === clip)
    ?.listChannels();
  if (!channels?.length) throw new Error(`no clip ${clip}`);
  const keys = channels[0]?.getSampler()?.getInput()?.getCount() ?? 0;
  return Array.from({ length: keys }, (_, k) => {
    for (const c of channels) {
      const bone = twin.get(c.getTargetNode() as Node);
      const value = c.getSampler()?.getOutput()?.getElement(k, []) ?? [];
      if (c.getTargetPath() === 'rotation') bone?.quaternion.fromArray(value);
      else if (c.getTargetPath() === 'translation') bone?.position.fromArray(value);
    }
    top.updateMatrixWorld(true);
    return (Math.min(...legs.map(height)) - floor) / tall;
  });
}

const BODIES = [...new Set(Object.values(BOSS_MODELS).map((spec) => spec.id))];

test('there are six of them', () => expect(BODIES).toHaveLength(6));

describe.each(BODIES)('%s', (id) => {
  const read = () => io.read(`public/assets/bosses/${id}.glb`);
  /** Its paint and its lamps are in maps: one drawing, checked in ./paintedBosses.test.ts. */
  const painted = Object.values(BOSS_MODELS).find((spec) => spec.id === id)?.painted === true;

  test('one shell, one lamp, the shared skeleton and at most 6,000 triangles', async () => {
    const root = (await read()).getRoot();
    expect(root.listMaterials().map((m) => m.getName())).toEqual(
      painted ? ['Shell'] : ['Shell', 'Luminous inlay'],
    );
    expect(root.listTextures()).toHaveLength(0);
    expect(root.listSkins()[0]?.listJoints()).toHaveLength(15);
    expect(
      root
        .listAnimations()
        .map((a) => a.getName())
        .sort(),
    ).toEqual(CLIPS);
    const triangles = root
      .listMeshes()
      .flatMap((m) => m.listPrimitives())
      .reduce((n, p) => n + (p.getIndices()?.getCount() ?? 0) / 3, 0);
    expect(triangles).toBeGreaterThan(2000);
    expect(triangles).toBeLessThanOrEqual(6000);
  });

  const textured = Object.values(BOSS_MODELS).find((spec) => spec.id === id)?.textured === true;

  test.skipIf(painted)('its maps and its corners agree with its entry', async () => {
    const files = bossSkinFiles(id).map((file) => `public/${file}`);
    for (const file of files) expect(existsSync(file), file).toBe(textured);
    const shell = (await read())
      .getRoot()
      .listMeshes()
      .find((m) => m.getName() === 'Shell')
      ?.listPrimitives()[0];
    const about = shell?.getAttribute('_SKIN');
    expect(Boolean(about && shell?.getAttribute('TEXCOORD_0'))).toBe(textured);
    if (!about) return;
    for (const file of files) {
      const { width, height } = await sharp(file).metadata();
      expect(width, file).toBe(height);
      expect(width, file).toBeLessThanOrEqual(1024);
    }
    // The low tiers load no maps and take the shade from the colour.
    expect(shell?.getAttribute('COLOR_0')?.getElementSize()).toBe(4);
    for (let i = 0; i < about.getCount(); i++) {
      const [layer = -1, x = 0, y = 0] = about.getElement(i, []);
      expect(Number.isInteger(layer) && layer >= 0 && layer < LAYERS.length).toBe(true);
      // The direction of nothing is no number and turns the surface black.
      expect(Math.hypot(x, y)).toBeGreaterThan(0);
    }
  });

  test.each(['Walk', 'Run', 'Attack', 'Hit_A', 'Death_A'])('stands on the floor in %s', async (clip) => {
    for (const sole of soles(await read(), clip)) expect(sole).toBeGreaterThan(-0.004);
  });

  test.skipIf(id === RUSTED || painted)('its material is black, grey or cold slate', async () => {
    const shell = (await read())
      .getRoot()
      .listMeshes()
      .find((m) => m.getName() === 'Shell');
    const paint = shell?.listPrimitives()[0]?.getAttribute('COLOR_0');
    if (!paint) throw new Error('no paint');
    let warm = 0;
    const tone = new THREE.Color();
    for (let i = 0; i < paint.getCount(); i++) {
      tone.fromArray(paint.getElement(i, [])).convertLinearToSRGB();
      // Street dirt on the feet is a little warm; a brown or rusty plate is far beyond this.
      if (tone.r - tone.b > 0.06) warm++;
    }
    expect(warm / paint.getCount()).toBeLessThan(0.02);
  });
});
