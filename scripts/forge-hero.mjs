#!/usr/bin/env node
/**
 * Packs Unit K-04 for the game from what scripts/blender/hero.py left in the cache.
 *
 *   blender -b -t 8 --python-exit-code 1 -P scripts/blender/hero.py -- game portrait_30
 *   node scripts/forge-hero.mjs portrait_30
 *
 * The argument names the version that becomes the portrait. Writes to public/assets/characters/hero/:
 *   k04.glb, k04_portrait.glb   one mesh in the drawing pose (arms sideways), in metres:
 *     COLOR_0  plain linear paint, _PBR  roughness, metal, lacquer, own light: for users without maps
 *     JOINTS_0, WEIGHTS_0  two bones per corner, numbered as in heroPose.json
 *   maps/<file>_color.webp   what the paint shows
 *   maps/<file>_orm.webp     light that arrives, roughness, metal
 *   maps/<file>_normal.webp  tangent normal in red and green, own light in blue
 * and src/game/view/actors/heroPose.json: the joints and the pose of the character screen.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = process.env.COLLEX_HERO ?? path.join(os.homedir(), '.cache/collex/hero');
const OUT = path.join(ROOT, 'public/assets/characters/hero');
const LIMIT = { k04: 11_000, k04_portrait: 35_000 };

const portrait = process.argv[2];
if (!portrait) throw new Error('usage: forge-hero.mjs <portrait version>');
fs.mkdirSync(path.join(OUT, 'maps'), { recursive: true });
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

function read(version) {
  const dir = path.join(CACHE, version);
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

const share = (v, most) => Math.round(Math.min(1, Math.max(0, v)) * most);

async function pack(version, file) {
  const { dir, info, data } = read(version);
  const corners = data.p.length / 3;
  const triangles = data.t.length / 3;
  if (triangles > LIMIT[file]) throw new Error(`${file}: ${triangles} triangles, limit ${LIMIT[file]}`);
  const joints = new Uint8Array(corners * 4);
  const weights = new Uint8Array(corners * 4);
  const color = new Uint16Array(corners * 4).fill(65535);
  const pbr = new Uint8Array(corners * 4);
  for (let i = 0; i < corners; i++) {
    const first = share(data.weight[i * 2], 255);
    weights.set([first, 255 - first], i * 4);
    joints.set([data.joint[i * 2], first === 255 ? 0 : data.joint[i * 2 + 1]], i * 4);
    const [r, g, b, rough, metal, light] = data.c.subarray(i * 6, i * 6 + 6);
    color.set(
      [r, g, b].map((v) => share(v, 65535)),
      i * 4,
    );
    pbr.set(
      [rough, metal, rough < 0.3 && metal < 0.5 ? 1 : 0, light].map((v) => share(v, 255)),
      i * 4,
    );
  }
  const doc = new Document();
  const buffer = doc.createBuffer();
  const accessor = (type, array, normalized = false) =>
    doc.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer);
  const primitive = doc
    .createPrimitive()
    .setIndices(accessor('SCALAR', Uint16Array.from(data.t)))
    .setAttribute('POSITION', accessor('VEC3', Float32Array.from(data.p)))
    // 16 bits: with 8 the reflections on helmet and visor show steps.
    .setAttribute(
      'NORMAL',
      accessor(
        'VEC3',
        Int16Array.from(data.n, (v) => Math.round(v * 32767)),
        true,
      ),
    )
    .setAttribute(
      'TEXCOORD_0',
      accessor(
        'VEC2',
        Uint16Array.from(data.uv, (v) => share(v, 65535)),
        true,
      ),
    )
    .setAttribute('COLOR_0', accessor('VEC4', color, true))
    .setAttribute('_PBR', accessor('VEC4', pbr, true))
    .setAttribute('JOINTS_0', accessor('VEC4', joints))
    .setAttribute('WEIGHTS_0', accessor('VEC4', weights, true))
    .setMaterial(doc.createMaterial('k04'));
  const node = doc.createNode(file).setMesh(doc.createMesh(file).addPrimitive(primitive));
  doc.createScene(file).addChild(node).setExtras({ parts: info.parts });
  await doc.transform(reorder({ encoder: MeshoptEncoder }));
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const glb = path.join(OUT, `${file}.glb`);
  await io.write(glb, doc);
  const sizes = [`${(fs.statSync(glb).size / 1024).toFixed(0)} KB`];
  for (const [name, quality] of [
    ['color', 86],
    ['orm', 84],
    ['normal', 90],
  ]) {
    const to = path.join(OUT, 'maps', `${file}_${name}.webp`);
    await sharp(path.join(dir, `${name}.png`))
      .removeAlpha()
      .webp({ quality, smartSubsample: true, effort: 6 })
      .toFile(to);
    sizes.push(`${name} ${(fs.statSync(to).size / 1024).toFixed(0)} KB`);
  }
  console.log(`${file} (${version}): ${triangles} triangles, ${corners} corners, ${sizes.join(', ')}`);
  return info;
}

const [{ bones }] = await Promise.all([pack('game', 'k04'), pack(portrait, 'k04_portrait')]);
const pose = path.join(ROOT, 'src/game/view/actors/heroPose.json');
fs.writeFileSync(pose, JSON.stringify(bones));
execFileSync(path.join(ROOT, 'node_modules/.bin/biome'), ['format', '--write', pose]);
