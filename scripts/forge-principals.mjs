#!/usr/bin/env node
/**
 * Builds the six bosses and writes `public/assets/bosses/*.glb`. One command from source to game:
 *
 *   node scripts/forge-principals.mjs                             all six
 *   node scripts/forge-principals.mjs boss_06_pale_sovereign      only this one
 *   node scripts/forge-principals.mjs --packed                    packs what the last Blender run left
 *
 * A boss with maps needs its bake between the two: first run without `--packed`, then
 * `blender -b -P scripts/blender/figure_bake.py -- <id>`, then `--packed`. Its corners also carry TEXCOORD_0 and
 * _SKIN (./figure-skin.mjs), COLOR_0 holds the shade as its fourth number for the low tiers, which load no maps, and
 * the maps go to `public/assets/bosses/maps/`. The others keep their shade in the colour.
 *
 * The bodies are modelled by scripts/blender/principals.py (Blender 5.3; `BLENDER` names another program). It
 * also leaves an editable copy in `~/.cache/collex/foundry/principals.blend`. Only the skeleton and the clips
 * come from the first files (commit SOURCE); ./ground-principals.mjs stands the clips on the floor.
 *
 * Two skinned meshes per boss: `Shell`, where every corner carries COLOR_0 (linear colour, shaded by its own
 * hollows) and _FINISH (roughness, metal, 0) as on the minor enemies, and `Luminous inlay`, its lamp.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { packMaps, readSkin, skinnedPiece } from './figure-skin.mjs';
import { groundClips } from './ground-principals.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = '6ca4bb1f';
const FOLDER = 'public/assets/bosses';
const CACHE = path.join(os.homedir(), '.cache/collex/foundry');
const LIMIT = 6000;
/** Edges sharper than this stay hard. The same numbers as in forge-figures.mjs. */
const CREASE = (44 * Math.PI) / 180;
/** Street dirt, linear. */
const GRIME = [0.058, 0.051, 0.043];

const args = process.argv.slice(2);
const wanted = args.filter((a) => !a.startsWith('--'));
const known = fs
  .readdirSync(path.join(ROOT, FOLDER))
  .filter((f) => f.endsWith('.glb'))
  .map((f) => f.slice(0, -4))
  // These come from ./forge-boss.mjs.
  .filter((id) => !fs.existsSync(path.join(ROOT, FOLDER, `maps/${id}_color.webp`)))
  .sort();
for (const id of wanted) if (!known.includes(id)) throw new Error(`${id} is none of ${known.join(', ')}`);
const ids = wanted.length ? wanted : known;

if (!args.includes('--packed')) {
  const blender = process.env.BLENDER ?? path.join(os.homedir(), '.local/opt/blender-5.3.1/blender');
  const script = path.join(ROOT, 'scripts/blender/principals.py');
  const run = spawnSync(blender, ['-b', '-t', '10', '--python-exit-code', '1', '-P', script, '--', ...ids], {
    encoding: 'utf8',
  });
  if (run.status !== 0) {
    console.error(run.error?.message ?? run.stderr);
    process.exit(1);
  }
  for (const line of run.stdout.split('\n')) if (line.startsWith('boss_')) console.log(line);
  const baked = ids.filter((id) => fs.existsSync(path.join(CACHE, `skin-${id}.json`)));
  if (baked.length) {
    console.log(
      `Now bake: figure_bake.py -- ${baked.join(' ')}\nThen: forge-principals.mjs --packed ${ids.join(' ')}`,
    );
    process.exit(0);
  }
}

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

/** One closed piece with its normals, colour, finish and bone. */
function pieceGeometry(piece, bone) {
  const count = piece.pos.length / 3;
  const color = new Float32Array(count * 3);
  const finish = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const dirt = piece.grime[i];
    for (let k = 0; k < 3; k++)
      color[i * 3 + k] = (piece.color[k] * (1 - dirt) + GRIME[k] * dirt) * (piece.light ? 1 : piece.ao[i]);
    finish.set([piece.rough + (0.9 - piece.rough) * dirt, piece.metal * (1 - dirt), 0], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(piece.pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geo.setAttribute('finish', new THREE.BufferAttribute(finish, 3));
  geo.setIndex(piece.tri);
  return bound(mergeVertices(toCreasedNormals(geo, CREASE), 1e-5), bone);
}

/** Hangs a whole piece on one bone. */
function bound(sharp, bone) {
  const joints = new Uint8Array(sharp.getAttribute('position').count * 4);
  for (let i = 0; i < joints.length; i += 4) joints[i] = bone;
  sharp.setAttribute('joints', new THREE.BufferAttribute(joints, 4));
  return sharp;
}

/** The maps of a boss and its pieces in the units of the bake, or null for a boss without. */
function readBake(id, pieces) {
  const raw = fs.readFileSync(path.join(CACHE, `figure-${id}.json`));
  const skin = readSkin(CACHE, id, raw);
  if (!skin) return null;
  const { parts, scale } = JSON.parse(raw);
  const size = new THREE.Matrix4().makeScale(scale, scale, scale);
  const at = new Map(pieces.map((p, i) => [p, i]));
  return (p, bone) => bound(skinnedPiece(parts.pieces[at.get(p)], skin.pieces[at.get(p)], size, true), bone);
}

for (const id of ids) {
  const file = `${FOLDER}/${id}.glb`;
  const source = execFileSync('git', ['show', `${SOURCE}:${file}`], { cwd: ROOT, maxBuffer: 1 << 28 });
  const { pieces } = JSON.parse(fs.readFileSync(path.join(CACHE, `principal-${id}.json`), 'utf8'));
  const baked = readBake(id, pieces);
  if (baked) await packMaps(CACHE, path.join(ROOT, FOLDER), id);
  const doc = await io.readBinary(source);
  const root = doc.getRoot();
  const skin = root.listSkins()[0];
  const bones = skin.listJoints().map((j) => j.getName());
  const buffer = root.listBuffers()[0];
  for (const node of root.listNodes()) if (node.getMesh()) node.dispose();
  groundClips(doc, pieces);
  let triangles = 0;
  for (const lamp of [false, true]) {
    const name = lamp ? 'Luminous inlay' : 'Shell';
    const own = pieces.filter((p) => p.light > 0 === lamp && p.tri.length);
    const geo = mergeGeometries(
      own.map((p) => {
        const bone = bones.indexOf(p.joint);
        if (bone < 0) throw new Error(`${id}: no bone ${p.joint}`);
        return baked && !lamp ? baked(p, bone) : pieceGeometry(p, bone);
      }),
    );
    const count = geo.getAttribute('position').count;
    triangles += geo.index.count / 3;
    const put = (type, array, normalized = false) =>
      doc.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer);
    const share = (attribute, Kind, most) =>
      Kind.from(attribute.array, (v) => Math.round(Math.min(1, Math.max(0, v)) * most));
    const material = doc.createMaterial(name).setMetallicFactor(0.4).setRoughnessFactor(0.6);
    const primitive = doc
      .createPrimitive()
      .setMaterial(material)
      .setIndices(put('SCALAR', Uint16Array.from(geo.index.array)))
      .setAttribute('POSITION', put('VEC3', Float32Array.from(geo.getAttribute('position').array)))
      .setAttribute('NORMAL', put('VEC3', Float32Array.from(geo.getAttribute('normal').array)))
      .setAttribute('JOINTS_0', put('VEC4', Uint8Array.from(geo.getAttribute('joints').array)))
      .setAttribute(
        'WEIGHTS_0',
        put(
          'VEC4',
          Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1)),
        ),
      );
    if (lamp) material.setBaseColorFactor([...own[0].color, 1]).setEmissiveFactor(own[0].color);
    else
      primitive
        .setAttribute(
          'COLOR_0',
          put(baked ? 'VEC4' : 'VEC3', share(geo.getAttribute('color'), Uint16Array, 65535), true),
        )
        .setAttribute('_FINISH', put('VEC3', share(geo.getAttribute('finish'), Uint8Array, 255), true));
    if (baked && !lamp)
      primitive
        .setAttribute('TEXCOORD_0', put('VEC2', share(geo.getAttribute('uv'), Uint16Array, 65535), true))
        .setAttribute('_SKIN', put('VEC3', Float32Array.from(geo.getAttribute('skin').array)));
    const mesh = doc.createMesh(name).addPrimitive(primitive);
    root.listScenes()[0].addChild(doc.createNode(name).setMesh(mesh).setSkin(skin));
  }
  if (triangles > LIMIT) throw new Error(`${id}: ${triangles} triangles, limit ${LIMIT}`);
  await doc.transform(
    prune({ keepAttributes: true }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15, quantizeColor: 12 }),
  );
  await io.write(path.join(ROOT, file), doc);
  const size = fs.statSync(path.join(ROOT, file)).size / 1024;
  console.log(`${id}: ${triangles} triangles, ${size.toFixed(0)} KB`);
}
