/** Part kits of the named enemies: the limits that keep a crowd instanced (Collex-gbjj). */
import fs from 'node:fs';
import path from 'node:path';
import { type Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { beforeAll, describe, expect, test } from 'vitest';

const ASSETS = path.resolve(import.meta.dirname, '../../../public/assets');
const KITS = path.join(ASSETS, 'enemies/parts');
const ids = fs.readdirSync(KITS).map((f) => f.replace(/\.glb$/, ''));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

interface PartExtras {
  bone: string;
  finish: string;
  local: number[];
}

beforeAll(async () => {
  await MeshoptDecoder.ready;
  io.registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
});

const partsOf = (doc: Document) =>
  doc
    .getRoot()
    .listNodes()
    .filter((n) => n.getMesh());

describe.each(ids)('enemy kit %s', (id) => {
  test('rigid parts within the limits: 6 shapes, 2000 triangles, no texture, no skin', async () => {
    const root = (await io.read(path.join(KITS, `${id}.glb`))).getRoot();
    expect(root.listMeshes().length).toBeLessThanOrEqual(6);
    expect(root.listTextures()).toHaveLength(0);
    expect(root.listSkins()).toHaveLength(0);
    let vertices = 0;
    for (const n of root.listNodes())
      for (const p of n.getMesh()?.listPrimitives() ?? [])
        vertices += p.getAttribute('POSITION')?.getCount() ?? 0;
    expect(vertices / 3).toBeLessThanOrEqual(2000);
  });

  test('every part sits on a bone of its skeleton, is not mirrored, and the figure stands on the ground', async () => {
    const doc = await io.read(path.join(KITS, `${id}.glb`));
    const info = doc.getRoot().listScenes()[0]?.getExtras() as {
      skeleton: string;
      colors: Record<string, string>;
    };
    const rig = await io.read(path.join(ASSETS, `characters/${info.skeleton}.glb`));
    const bones = new Map(
      rig
        .getRoot()
        .listNodes()
        .map((n) => [n.getName(), n]),
    );
    let lowest = Number.POSITIVE_INFINITY;
    for (const node of partsOf(doc)) {
      const { bone, finish, local } = node.getExtras() as unknown as PartExtras;
      const joint = bones.get(bone);
      expect(joint, `${node.getName()} on ${bone}`).toBeDefined();
      expect(info.colors[finish], finish).toMatch(/^#[0-9A-F]{6}$/i);
      const m = new THREE.Matrix4().fromArray(local);
      // A mirrored matrix would show the inside of the faces in an instanced draw.
      expect(m.determinant()).toBeCloseTo(1, 2);
      if (joint) m.premultiply(new THREE.Matrix4().fromArray(joint.getWorldMatrix()));
      const pos = node.getMesh()?.listPrimitives()[0]?.getAttribute('POSITION')?.getArray();
      for (let i = 0; pos && i < pos.length; i += 3) {
        const v = new THREE.Vector3(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(m);
        lowest = Math.min(lowest, v.y);
      }
    }
    expect(Math.abs(lowest)).toBeLessThan(0.03);
  });
});
