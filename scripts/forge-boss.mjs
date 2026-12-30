#!/usr/bin/env node
/**
 * Packs the bosses with maps of their own from what scripts/blender/boss.py left in the cache.
 *
 *   blender -b -t 8 --python-exit-code 1 -P scripts/blender/boss.py -- colossus
 *   node scripts/forge-boss.mjs boss_04_ink_colossus
 *
 * Writes to public/assets/bosses/: <id>.glb, one skinned mesh `Shell` with one material, on the skeleton and with the clips of
 * the first files (commit SOURCE), stood on the floor by ./ground-principals.mjs; and maps/:
 *   <id>_color.webp   what the paint shows
 *   <id>_orm.webp     light that arrives, roughness, metal
 *   <id>_normal.webp  tangent normal in red and green, own light in blue
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { groundClips } from './ground-principals.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = process.env.COLLEX_BOSS ?? path.join(os.homedir(), '.cache/collex/boss');
const SOURCE = '6ca4bb1f';
const FOLDER = 'public/assets/bosses';
const LIMIT = 6000;
/** Quality of each picture. */
const MAPS = { color: 84, orm: 82, normal: 88 };

const ids = process.argv.slice(2);
if (!ids.length) throw new Error('usage: forge-boss.mjs <boss id>...');
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

function read(id) {
  const dir = path.join(CACHE, id);
  const info = JSON.parse(fs.readFileSync(path.join(dir, 'mesh.json'), 'utf8'));
  const bytes = fs.readFileSync(path.join(dir, 'mesh.bin'));
  const all = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  const data = {};
  let at = 0;
  for (const [key, [rows, width]] of info.arrays) {
    data[key] = all.subarray(at, at + rows * width);
    at += rows * width;
  }
  return { dir, info, data };
}

/** Corners by the bone that carries most of them, as `groundClips` wants them. */
function piecesOf({ info, data }) {
  const pieces = new Map();
  for (let i = 0; i < data.p.length / 3; i++) {
    const joint = info.bones[data.joint[i * 2]];
    if (!pieces.has(joint)) pieces.set(joint, { joint, pos: [] });
    pieces.get(joint).pos.push(...data.p.subarray(i * 3, i * 3 + 3));
  }
  return [...pieces.values()];
}

async function pack(id) {
  const body = read(id);
  const { dir, info, data } = body;
  const corners = data.p.length / 3;
  const triangles = data.t.length / 3;
  if (triangles > LIMIT) throw new Error(`${id}: ${triangles} triangles, limit ${LIMIT}`);
  const source = execFileSync('git', ['show', `${SOURCE}:${FOLDER}/${id}.glb`], {
    cwd: ROOT,
    maxBuffer: 1 << 28,
  });
  const doc = await io.readBinary(source);
  const root = doc.getRoot();
  const skin = root.listSkins()[0];
  const names = skin.listJoints().map((j) => j.getName());
  const place = info.bones.map((b) => {
    if (!names.includes(b)) throw new Error(`${id}: no bone ${b}`);
    return names.indexOf(b);
  });
  for (const node of root.listNodes()) if (node.getMesh()) node.dispose();
  groundClips(doc, piecesOf(body));

  const joints = new Uint8Array(corners * 4);
  const weights = new Uint8Array(corners * 4);
  for (let i = 0; i < corners; i++) {
    const first = Math.round(data.weight[i * 2] * 255);
    weights.set([first, 255 - first], i * 4);
    joints.set([place[data.joint[i * 2]], first === 255 ? 0 : place[data.joint[i * 2 + 1]]], i * 4);
  }
  const buffer = root.listBuffers()[0];
  const put = (type, array, normalized = false) =>
    doc.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer);
  const primitive = doc
    .createPrimitive()
    .setMaterial(doc.createMaterial('Shell').setMetallicFactor(0.4).setRoughnessFactor(0.6))
    .setIndices(put('SCALAR', Uint16Array.from(data.t)))
    .setAttribute('POSITION', put('VEC3', Float32Array.from(data.p)))
    .setAttribute('NORMAL', put('VEC3', Float32Array.from(data.n)))
    .setAttribute('TEXCOORD_0', put('VEC2', Float32Array.from(data.uv)))
    .setAttribute('JOINTS_0', put('VEC4', joints))
    .setAttribute('WEIGHTS_0', put('VEC4', weights, true));
  const mesh = doc.createMesh('Shell').addPrimitive(primitive);
  root.listScenes()[0].addChild(doc.createNode('Shell').setMesh(mesh).setSkin(skin));
  await doc.transform(
    prune({ keepAttributes: true }),
    // 12 bits of normal: with 8 a mirror shows steps.
    meshopt({
      encoder: MeshoptEncoder,
      level: 'medium',
      quantizePosition: 15,
      quantizeNormal: 12,
      quantizeTexcoord: 14,
    }),
  );
  const glb = path.join(ROOT, FOLDER, `${id}.glb`);
  await io.write(glb, doc);
  const sizes = [`${(fs.statSync(glb).size / 1024).toFixed(0)} KB`];
  fs.mkdirSync(path.join(ROOT, FOLDER, 'maps'), { recursive: true });
  for (const [name, quality] of Object.entries(MAPS)) {
    const to = path.join(ROOT, FOLDER, 'maps', `${id}_${name}.webp`);
    await sharp(path.join(dir, `${name}.png`))
      .removeAlpha()
      .webp({ quality, smartSubsample: true, effort: 6 })
      .toFile(to);
    sizes.push(`${name} ${(fs.statSync(to).size / 1024).toFixed(0)} KB`);
  }
  console.log(`${id}: ${triangles} triangles, ${corners} corners, ${sizes.join(', ')}`);
}

for (const id of ids) await pack(id);
