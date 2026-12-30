/** Part kits of the named enemies: the limits that keep a crowd instanced (Collex-gbjj). */
import fs from 'node:fs';
import path from 'node:path';
import { type Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { beforeAll, describe, expect, test } from 'vitest';
import { isLean } from '../../../src/game/view/actors/kits/table';

const ASSETS = path.resolve(import.meta.dirname, '../../../public/assets');
const KITS = path.join(ASSETS, 'enemies/parts');
const ids = fs.readdirSync(KITS).map((f) => f.replace(/\.glb$/, ''));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

interface PartExtras {
  bone: string;
  finish: string;
  local: number[];
  motion?: { type: string; axis: number[]; speed: number; amplitude: number };
}

beforeAll(async () => {
  await MeshoptDecoder.ready;
  io.registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
});

/** Bodies with a finish on every piece (scripts/forge-figures.mjs) and the older kits (forge-enemy-kits.mjs). */
const LIMITS = { lean: { shapes: 16, tris: 3500, crowd: 700 }, stock: { shapes: 6, tris: 2000, crowd: 900 } };
const limitsOf = (id: string) => LIMITS[isLean(id) ? 'lean' : 'stock'];

const partsOf = (doc: Document) =>
  doc
    .getRoot()
    .listNodes()
    .filter((n) => n.getMesh());

const triangles = (doc: Document) =>
  partsOf(doc).reduce((total, n) => {
    const p = n.getMesh()?.listPrimitives()[0];
    return total + ((p?.getIndices() ?? p?.getAttribute('POSITION'))?.getCount() ?? 0) / 3;
  }, 0);

describe.each(ids)('enemy kit %s', (id) => {
  test('crowd version retains every joint and motion with fewer triangles', async () => {
    const full = await io.read(path.join(KITS, `${id}.glb`));
    const low = await io.read(path.join(ASSETS, 'enemies/crowd', `${id}.glb`));
    const binding = (doc: Document) =>
      partsOf(doc).map((n) => {
        const { bone, finish, motion } = n.getExtras() as unknown as PartExtras;
        return [n.getName(), bone, finish, motion];
      });
    expect(binding(low)).toEqual(binding(full));
    expect(triangles(low)).toBeGreaterThan(0);
    // Keep fine emissive parts intact, including the prism caster’s eye.
    expect(triangles(low)).toBeLessThan(triangles(full) * 0.6);
    expect(triangles(low)).toBeLessThan(limitsOf(id).crowd + 1);
  });
  test('rigid parts within the limits: few shapes and triangles, no texture, no skin', async () => {
    const doc = await io.read(path.join(KITS, `${id}.glb`));
    const root = doc.getRoot();
    expect(root.listMeshes().length).toBeLessThanOrEqual(limitsOf(id).shapes);
    expect(root.listMaterials()).toHaveLength(1);
    expect(root.listTextures()).toHaveLength(0);
    expect(root.listSkins()).toHaveLength(0);
    expect(triangles(doc)).toBeLessThanOrEqual(limitsOf(id).tris);
  });

  test('every part sits on a bone of its skeleton, is not mirrored, and the figure stands or hovers', async () => {
    const doc = await io.read(path.join(KITS, `${id}.glb`));
    const info = doc.getRoot().listScenes()[0]?.getExtras() as {
      skeleton: string | null;
      clips: string | null;
      colors?: Record<string, string>;
      proportions?: string;
    };
    expect(info.proportions).toBe(isLean(id) ? 'lean' : undefined);
    const rig = info.skeleton ? await io.read(path.join(ASSETS, `characters/${info.skeleton}.glb`)) : null;
    const bones = new Map((rig?.getRoot().listNodes() ?? []).map((n) => [n.getName(), n]));
    if (info.clips) expect(fs.existsSync(path.join(ASSETS, `characters/${info.clips}.glb`))).toBe(true);
    let lowest = Number.POSITIVE_INFINITY;
    for (const node of partsOf(doc)) {
      const { bone, finish, local, motion } = node.getExtras() as unknown as PartExtras;
      const joint = bones.get(bone);
      if (rig) expect(joint, `${node.getName()} on ${bone}`).toBeDefined();
      else expect(bone).toBe('body');
      if (motion) {
        expect(rig, 'only flying enemies move by numbers').toBeNull();
        expect(['spin', 'swing', 'slide']).toContain(motion.type);
        expect(Math.hypot(...motion.axis)).toBeCloseTo(1);
      }
      if (info.colors) expect(info.colors[finish], finish).toMatch(/^#[0-9A-F]{6}$/i);
      else expect(node.getMesh()?.listPrimitives()[0]?.getAttribute('_FINISH'), node.getName()).toBeTruthy();
      const m = new THREE.Matrix4().fromArray(local);
      // A mirrored matrix would show the inside of the faces in an instanced draw.
      expect(m.determinant()).toBeCloseTo(1, 2);
      // A lean body stands on its own bones: the node carries their place.
      if (joint && isLean(id)) m.fromArray(node.getWorldMatrix());
      else if (joint) m.premultiply(new THREE.Matrix4().fromArray(joint.getWorldMatrix()));
      const pos = node.getMesh()?.listPrimitives()[0]?.getAttribute('POSITION')?.getArray();
      for (let i = 0; pos && i < pos.length; i += 3) {
        const v = new THREE.Vector3(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(m);
        lowest = Math.min(lowest, v.y);
      }
    }
    if (rig) expect(Math.abs(lowest)).toBeLessThan(0.03);
    else expect(lowest).toBeGreaterThan(0.25);
  });
});

describe('hound clips', () => {
  test('four-legged clips use only bones of the runner, stay in place and keep the hips above the floor', async () => {
    const root = (await io.read(path.join(ASSETS, 'characters/anim_hound.glb'))).getRoot();
    const runner = (await io.read(path.join(ASSETS, 'characters/runner.glb'))).getRoot();
    const bones = new Set(runner.listNodes().map((n) => n.getName()));
    const names = root.listAnimations().map((a) => a.getName());
    for (const clip of ['Asleep', 'Idle', 'Walk', 'Run', 'Pounce', 'Hit', 'Death', 'Wake'])
      expect(names).toContain(`Hound_${clip}`);
    expect(root.listMeshes()).toHaveLength(0);
    for (const anim of root.listAnimations()) {
      for (const channel of anim.listChannels()) {
        expect(bones.has(channel.getTargetNode()?.getName() ?? '')).toBe(true);
        const values = channel.getSampler()?.getOutput()?.getArray() ?? [];
        expect([...values].every(Number.isFinite), anim.getName()).toBe(true);
        if (channel.getTargetPath() !== 'translation') continue;
        const travel = Math.abs((values[values.length - 1] ?? 0) - (values[2] ?? 0));
        expect(travel, `${anim.getName()} travels`).toBeLessThan(0.01);
        for (let i = 1; i < values.length; i += 3) expect(values[i]).toBeGreaterThan(0.1);
      }
    }
  });
});
