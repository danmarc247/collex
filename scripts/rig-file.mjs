#!/usr/bin/env node
/**
 * Writes `public/assets/characters/rig_medium.glb`: the bones that every figure of the game moves on, and
 * no body. glTF only keeps a skin that a mesh uses, so the file carries one triangle without any area.
 *
 *   node scripts/rig-file.mjs <character.glb> [out.glb]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three/webgpu';

/** Takes meshes, materials, pictures and clips out of `doc` and leaves its first skin on a bare triangle. */
export async function skeletonOnly(doc) {
  const root = doc.getRoot();
  const buffer = root.listBuffers()[0];
  const joints = root.listSkins()[0].listJoints();
  for (const list of [root.listAnimations(), root.listSkins(), root.listMeshes(), root.listMaterials()])
    for (const item of list) item.dispose();
  for (const texture of root.listTextures()) texture.dispose();
  // Without its mesh, a node that is no joint holds nothing.
  const kept = new Set(joints);
  for (const node of root.listNodes())
    if (!kept.has(node) && !node.listChildren().some((child) => kept.has(child))) node.dispose();
  for (const extension of root.listExtensionsUsed()) extension.dispose();

  const inverse = joints.flatMap((joint) =>
    new THREE.Matrix4().fromArray(joint.getWorldMatrix()).invert().toArray(),
  );
  const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const skin = doc
    .createSkin('rig_medium')
    .setInverseBindMatrices(accessor('MAT4', new Float32Array(inverse)))
    .setSkeleton(joints[0]);
  for (const joint of joints) skin.addJoint(joint);
  const carrier = doc
    .createPrimitive()
    .setAttribute('POSITION', accessor('VEC3', new Float32Array(9)))
    .setAttribute('JOINTS_0', accessor('VEC4', new Uint8Array(12)))
    .setAttribute('WEIGHTS_0', accessor('VEC4', new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0])));
  const holder = doc.createNode('rig').setMesh(doc.createMesh('rig').addPrimitive(carrier)).setSkin(skin);
  root.listScenes()[0].addChild(holder);
  await doc.transform(prune({ keepLeaves: true, keepAttributes: true }));
  return doc;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [from, to] = process.argv.slice(2);
  if (!from) throw new Error('usage: rig-file.mjs <character.glb> [out.glb]');
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const home = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const out = to ?? path.join(home, 'public/assets/characters/rig_medium.glb');
  await io.write(out, await skeletonOnly(await io.read(from)));
}
