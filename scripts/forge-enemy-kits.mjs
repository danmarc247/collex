#!/usr/bin/env node
/**
 * Builds the part kits of the named enemies: `public/assets/enemies/parts/<id>.glb`.
 *
 * A kit is a handful of rigid shapes, each bound to exactly one bone of a shared skeleton, so a
 * crowd is drawn instanced (src/game/view/actors/figureBatches.ts). There is no texture: a part
 * names one of the three shared finishes and the kit gives one colour per finish.
 *
 * Limits: 6 part geometries, 2000 triangles for the whole figure, no skin, no texture.
 *
 * Blender exports each part in bind space. bindings.json supplies the bone and placement matrices.
 * Repeated parts share their vertex data, with occlusion baked into the finish colour.
 *
 * Enemies that fly have no skeleton. Their parts hang on one node (`bone` is `body`) and each may move
 * around its pivot: `motion` is { type: spin | swing | slide, axis, speed, amplitude }. With t the
 * simulation time and p a phase per enemy, the view draws node * local * M, where M is
 *   spin   a turn about `axis` by speed * t + p
 *   swing  a turn about `axis` by amplitude * sin(speed * t + p)
 *   slide  a move along `axis` by amplitude * sin(speed * t + p)
 *
 * File layout: one mesh node per drawn part, placed as in the T-pose. Node extras: `bone`, `finish`,
 * `local` (column-major matrix from the part to the bone). Scene extras: `skeleton`, `colors`.
 *
 * First run blender -b -P scripts/blender/enemies.py, then node scripts/forge-enemy-kits.mjs [id...]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const compact = process.argv.includes('--compact');
const OUT = path.join(ROOT, 'public', 'assets', 'enemies', compact ? 'crowd' : 'parts');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');
const MAX_PARTS = 6;
const MAX_TRIS = 2000;

const KITS = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/blender/bindings.json'), 'utf8'));
const castings = JSON.parse(
  fs.readFileSync(
    path.join(process.env.HOME, '.cache/collex/foundry', compact ? 'crowd.json' : 'enemies.json'),
    'utf8',
  ),
);
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

async function bindPose(skeleton) {
  const doc = await io.read(path.join(ROOT, 'public', 'assets', 'characters', `${skeleton}.glb`));
  return new Map(
    doc
      .getRoot()
      .listNodes()
      .map((n) => [n.getName(), new THREE.Matrix4().fromArray(n.getWorldMatrix())]),
  );
}

async function forge(id) {
  const kit = KITS[id];
  const bones = kit.skeleton ? await bindPose(kit.skeleton) : new Map([['body', new THREE.Matrix4()]]);
  const parts = Object.entries(kit.parts);
  if (parts.length > MAX_PARTS) throw new Error(`${id}: ${parts.length} parts, limit ${MAX_PARTS}`);
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc
    .createScene(id)
    .setExtras({ kit: id, skeleton: kit.skeleton ?? null, clips: kit.clips ?? null, colors: kit.colors });
  // The viewer uses vertex colours. In game the finish and tint come from the part metadata.
  const material = doc.createMaterial('chassis').setMetallicFactor(0.7).setRoughnessFactor(0.4);
  const box = new THREE.Box3();
  let tris = 0;
  for (const [name, p] of parts) {
    const geo = new THREE.BufferGeometry();
    const casting = castings[`${id}.${name}`];
    if (!casting) throw Error(`Missing Blender part ${id}.${name}`);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(casting.pos, 3));
    geo.computeVertexNormals();
    const tint = new THREE.Color(kit.colors[p.finish]);
    const shade = new THREE.Color();
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3)
      shade
        .copy(tint)
        .multiplyScalar(Math.min(casting.ao[i / 3], 1 / Math.max(tint.r, tint.g, tint.b)))
        .toArray(colors, i);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeBoundingBox();
    const c = geo.boundingBox.getCenter(new THREE.Vector3());
    // Stored around the bone, so the numbers stay small and the first instance needs no offset.
    const bone = bones.get(p.bone);
    if (!bone) throw new Error(`${id}: no bone ${p.bone}`);
    const listed = Array.isArray(p.pair);
    if (!listed) geo.applyMatrix4(bone.clone().invert());
    const attr = (key) =>
      doc.createAccessor().setType('VEC3').setArray(geo.attributes[key].array).setBuffer(buffer);
    const mesh = doc
      .createMesh(name)
      .addPrimitive(
        doc
          .createPrimitive()
          .setAttribute('POSITION', attr('position'))
          .setAttribute('NORMAL', attr('normal'))
          .setAttribute('COLOR_0', attr('color'))
          .setMaterial(material),
      );
    const place = (nodeName, boneName, world) => {
      const local = bones.get(boneName).clone().invert().multiply(world);
      const node = doc.createNode(nodeName).setMesh(mesh).setMatrix(world.toArray());
      node.setExtras({
        bone: boneName,
        finish: p.finish,
        local: local.toArray().map((v) => Number(v.toFixed(5))),
        ...(p.motion ? { motion: p.motion } : {}),
      });
      scene.addChild(node);
      box.union(new THREE.Box3().setFromBufferAttribute(geo.attributes.position.clone().applyMatrix4(world)));
      tris += geo.attributes.position.count / 3;
    };
    if (listed)
      for (const [i, at] of p.pair.entries())
        place(p.pair.length > 1 ? `${name}.${i + 1}` : name, at[0], new THREE.Matrix4().fromArray(at[1]));
    else if (!p.pair) place(name, p.bone, bone);
    else {
      const across =
        p.pair === 'turn'
          ? new THREE.Matrix4().makeRotationY(Math.PI)
          : new THREE.Matrix4().makeTranslation(-2 * c.x, 0, 0);
      place(`${name}.l`, p.bone, bone);
      place(`${name}.r`, p.bone.replace(/\.l$/, '.r'), across.multiply(bone));
    }
  }
  if (tris > MAX_TRIS) throw new Error(`${id}: ${tris} triangles, limit ${MAX_TRIS}`);
  const file = path.join(OUT, `${id}.glb`);
  await doc.transform(quantize({ pattern: /^NORMAL$/, quantizeNormal: 8 }));
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  await io.write(file, doc);
  const report = execFileSync(CLI, ['validate', file], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (!/No errors found/.test(report)) throw new Error(`${id} is not valid glTF:\n${report}`);
  const s = box.getSize(new THREE.Vector3());
  console.log(
    `${id}  ${parts.length} parts  ${tris} tris  ${(fs.statSync(file).size / 1024).toFixed(0)} KB  T-pose ${s
      .toArray()
      .map((v) => v.toFixed(2))
      .join(' x ')} m, foot ${box.min.y.toFixed(3)}`,
  );
}

fs.mkdirSync(OUT, { recursive: true });
const wanted = process.argv.slice(2).filter((arg) => arg !== '--compact');
for (const id of wanted.length ? wanted : Object.keys(KITS)) {
  if (!KITS[id]) throw new Error(`unknown kit: ${id}`);
  await forge(id);
}
