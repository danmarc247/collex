#!/usr/bin/env node
/**
 * Writes the people of the Outposts: `public/assets/characters/<id>.glb`.
 *
 *   blender -b -t 2 --python-exit-code 1 -P scripts/blender/figures_people.py -- op_quartermaster
 *   node scripts/forge-people.mjs op_quartermaster
 *
 * File layout: one skinned mesh `body` in metres, no texture, one material. Every vertex hangs on exactly one
 * joint and carries
 *   COLOR_0  linear colour with the shading of the whole figure baked in
 *   _FINISH  roughness, metal, light (0 to 1)
 *   _DYE     1 on cloth that takes the colour of the Sector (stationPalette.ts)
 * Scene extras: `arms`, for each side shoulder, elbow and hand as built, and `surfaces` and `lights`, the names
 * of the paints. Skeleton and clips are those of the first operators; only the limbs moved to where the new
 * bodies bend. The walking crew (`crew_*`) has the same skeleton and no clips.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LEAN = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src/game/view/actors/leanProportions.json'), 'utf8'),
);
/** The commit and files that hold the skeleton with its clips. */
const SOURCE = '6ca4bb1f';
const SKELETONS = { op_quartermaster: 'op_quartermaster', op_optics_tech: 'op_optics_tech' };
const OTHER = 'op_telemetry_archivist';
/** A figure of the bench is 2.17 high, a person 1.76 m. */
const SCALE = 0.811;
/** Edges sharper than this stay hard. */
const CREASE = (44 * Math.PI) / 180;
/** Street dirt, linear. */
const GRIME = [0.058, 0.051, 0.043];
const LIMIT = 3500;
const JOINTS = { hips: 'Hips', spine: 'Spine', chest: 'Chest', head: 'Head' };
const LIMBS = { upperarm: 'Arm', lowerarm: 'ForeArm', upperleg: 'UpLeg', lowerleg: 'Leg' };

const ids = process.argv.slice(2);
if (!ids.length) throw new Error('usage: forge-people.mjs <id...>');
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const unit = (v) => Math.min(1, Math.max(0, v));
const metres = (v) => v.map((x) => Number((x * SCALE * 0.001).toFixed(5)));

function jointName(bone) {
  const [name, side] = bone.split('.');
  const found = side ? `${LIMBS[name]}_${side.toUpperCase()}` : JOINTS[name];
  if (!found || found.startsWith('undefined')) throw new Error(`no joint for ${bone}`);
  return found;
}

/** One piece with normals, colour, finish and joint. */
function pieceGeometry(piece, joint, dyed) {
  const n = piece.pos.length / 3;
  const color = new Float32Array(n * 3);
  const finish = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const g = piece.grime[i];
    for (let k = 0; k < 3; k++)
      color[i * 3 + k] = (piece.color[k] * (1 - g) + GRIME[k] * g) * (piece.light ? 1 : piece.ao[i]);
    finish.set([piece.rough + (0.9 - piece.rough) * g, piece.metal * (1 - g), piece.light ? 1 : 0], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(piece.pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geo.setAttribute('finish', new THREE.BufferAttribute(finish, 3));
  geo.setIndex(piece.tri);
  // Pieces come in skeleton units.
  geo.scale(SCALE, SCALE, SCALE);
  const out = mergeVertices(toCreasedNormals(geo, CREASE), 1e-5);
  const count = out.getAttribute('position').count;
  out.setAttribute('dye', new THREE.BufferAttribute(new Float32Array(count).fill(dyed ? 1 : 0), 1));
  out.setAttribute('joint', new THREE.BufferAttribute(new Float32Array(count).fill(joint), 1));
  return out;
}

function joined(pieces) {
  const out = { position: [], normal: [], color: [], finish: [], dye: [], joint: [], index: [] };
  for (const geo of pieces) {
    const base = out.position.length / 3;
    for (const key of ['position', 'normal', 'color', 'finish', 'dye', 'joint'])
      for (const v of geo.getAttribute(key).array) out[key].push(v);
    for (const i of geo.getIndex().array) out.index.push(base + i);
  }
  return out;
}

/** Moves the joints to where the body bends and writes the matrices of the skin again. */
function placeJoints(skin, arms, buffer, doc) {
  const at = new Map();
  for (const [bone, name] of Object.entries(LIMBS))
    for (const [side, sign, limb] of [
      ['L', 1, arms.left],
      ['R', -1, arms.right],
    ]) {
      const [x, y, z] = LEAN.bones[bone].map((v) => v * SCALE);
      const place = bone === 'upperarm' ? limb[0] : bone === 'lowerarm' ? limb[1] : [x * sign, y, z];
      at.set(`${name}_${side}`, place);
    }
  const matrices = [];
  const world = new Map();
  for (const joint of skin.listJoints()) {
    const name = joint.getName();
    const parent = world.get(joint.getParentNode()?.getName()) ?? [0, 0, 0];
    const local = name === 'Root' ? [0, 0, 0] : joint.getTranslation();
    const place = at.get(name) ?? parent.map((v, k) => v + local[k]);
    world.set(name, place);
    joint.setTranslation(place.map((v, k) => v - parent[k]));
    matrices.push(...new THREE.Matrix4().makeTranslation(...place.map((v) => -v)).toArray());
  }
  skin.setInverseBindMatrices(
    doc.createAccessor().setType('MAT4').setArray(new Float32Array(matrices)).setBuffer(buffer),
  );
}

async function forge(id) {
  const made = JSON.parse(
    fs.readFileSync(path.join(os.homedir(), '.cache/collex/foundry', `person-${id}.json`), 'utf8'),
  );
  const from = `public/assets/characters/${SKELETONS[id] ?? OTHER}.glb`;
  const doc = await io.readBinary(
    execFileSync('git', ['show', `${SOURCE}:${from}`], { cwd: ROOT, maxBuffer: 4e7 }),
  );
  const root = doc.getRoot();
  const buffer = root.listBuffers()[0];
  const scene = root.listScenes()[0];
  const [skin] = root.listSkins();
  for (const node of root.listNodes()) if (node.getMesh()) node.dispose();
  for (const mesh of root.listMeshes()) mesh.dispose();
  for (const material of root.listMaterials()) material.dispose();
  for (const texture of root.listTextures()) texture.dispose();
  if (id.startsWith('crew_')) for (const clip of root.listAnimations()) clip.dispose();

  const arms = Object.fromEntries(Object.entries(made.arms).map(([side, pts]) => [side, pts.map(metres)]));
  placeJoints(skin, arms, buffer, doc);
  const names = skin.listJoints().map((j) => j.getName());
  const dyed = new Set(made.dyed);
  const pieces = made.pieces.filter((p) => p.tri.length);
  const geo = joined(
    pieces.map((p) => pieceGeometry(p, names.indexOf(jointName(p.joint)), dyed.has(p.paint))),
  );
  const tris = geo.index.length / 3;
  if (tris > LIMIT) throw new Error(`${id}: ${tris} triangles, limit ${LIMIT}`);

  const count = geo.position.length / 3;
  const input = (type, array, normalized = false) =>
    doc.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer);
  const bytes = (values) => Uint8Array.from(values, (v) => Math.round(unit(v) * 255));
  const four = (Type, fill) => Type.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : fill(i / 4)));
  const primitive = doc
    .createPrimitive()
    .setMaterial(doc.createMaterial('person').setMetallicFactor(0.2).setRoughnessFactor(0.8))
    .setIndices(input('SCALAR', new Uint16Array(geo.index)))
    .setAttribute('POSITION', input('VEC3', new Float32Array(geo.position)))
    .setAttribute(
      'NORMAL',
      input(
        'VEC3',
        Int8Array.from(geo.normal, (v) => Math.round(v * 127)),
        true,
      ),
    )
    .setAttribute(
      'COLOR_0',
      input(
        'VEC3',
        Uint16Array.from(geo.color, (v) => Math.round(unit(v) * 65535)),
        true,
      ),
    )
    .setAttribute('_FINISH', input('VEC3', bytes(geo.finish), true))
    .setAttribute('_DYE', input('SCALAR', bytes(geo.dye), true))
    .setAttribute(
      'JOINTS_0',
      input(
        'VEC4',
        four(Uint8Array, (i) => geo.joint[i]),
      ),
    )
    .setAttribute(
      'WEIGHTS_0',
      input(
        'VEC4',
        four(Uint8Array, () => 255),
        true,
      ),
    );
  scene.addChild(
    doc.createNode('body').setMesh(doc.createMesh('body').addPrimitive(primitive)).setSkin(skin),
  );
  scene.setExtras({
    arms,
    surfaces: [...new Set(pieces.filter((p) => !p.light).map((p) => p.paint))],
    lights: [...new Set(pieces.filter((p) => p.light).map((p) => p.paint))],
  });
  await doc.transform(
    prune({ keepAttributes: true, keepLeaves: true }),
    reorder({ encoder: MeshoptEncoder }),
  );
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const file = path.join(ROOT, 'public/assets/characters', `${id}.glb`);
  await io.write(file, doc);
  const box = new THREE.Box3().setFromArray(geo.position);
  const s = box.getSize(new THREE.Vector3());
  console.log(
    `${id}: ${tris} triangles, ${count} corners, ${(fs.statSync(file).size / 1024).toFixed(0)} KB, ${s.x.toFixed(2)} x ${s.y.toFixed(2)} x ${s.z.toFixed(2)} m, foot ${box.min.y.toFixed(3)}`,
  );
}

for (const id of ids) await forge(id);
