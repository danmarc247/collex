#!/usr/bin/env node
/**
 * Writes the bodies of the minor enemies on the lean skeleton: `public/assets/enemies/parts/<id>.glb`
 * and the crowd version in `enemies/crowd/`.
 *
 *   blender -b -t 4 --python-exit-code 1 -P scripts/blender/figures_sector3.py
 *   node scripts/forge-figures.mjs optic_stalker ...
 *
 * `--skin` also writes the maps that scripts/blender/figure_bake.py left in the cache (see figure-skin.mjs)
 * and lays the full body over them. `--out <dir>` writes elsewhere than `public/assets/enemies`.
 *
 * File layout: one mesh node per bone, plus one per bone with lamps, in bone space. Node extras: `bone`,
 * `finish` (`plate`, or `optic` for lamps, which stay visible under a cloak), `local` (column-major
 * matrix from the part to the bone) and `motion` for flying enemies. There is no texture and only one
 * material: every vertex carries
 *   COLOR_0  linear colour with the shading of the whole figure baked in
 *   _FINISH  roughness, metal, light (0 to 1)
 * Scene extras: `skeleton`, `clips`, `proportions` (`lean`, or `short` for a hound), `surfaces` (names of the paints), `lights` (names of
 * the glowing paints). The absence of `colors` tells the game that the pieces have a finish of their own.
 *
 * Enemies that fly have no skeleton. Their parts hang on one node (`bone` is `body`) and each may move
 * around its pivot: `motion` is { type: spin | swing | slide, axis, speed, amplitude }. With t the
 * simulation time and p a phase per enemy, the view draws node * local * M, where M is
 *   spin   a turn about `axis` by speed * t + p
 *   swing  a turn about `axis` by amplitude * sin(speed * t + p)
 *   slide  a move along `axis` by amplitude * sin(speed * t + p)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { packMaps, readSkin, skinnedPiece } from './figure-skin.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LEAN = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src/game/view/actors/leanProportions.json'), 'utf8'),
);
const SKELETON = 'rig_medium';
/** Edges sharper than this stay hard. */
const CREASE = (44 * Math.PI) / 180;
/** Street dirt, linear. */
const GRIME = [0.058, 0.051, 0.043];
const LIMIT = { parts: 3500, crowd: 700 };

/** Until every body has its textures, only `--skin` exports with them. `--out <dir>` writes elsewhere. */
const args = process.argv.slice(2);
const textured = args.includes('--skin');
const OUT = args.includes('--out')
  ? path.resolve(args[args.indexOf('--out') + 1])
  : path.join(ROOT, 'public/assets/enemies');
const CACHE = process.env.COLLEX_FOUNDRY ?? path.join(os.homedir(), '.cache/collex/foundry');
const ids = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--out');
if (!ids.length) throw new Error('usage: forge-figures.mjs <id...>');
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

/**
 * Bones of the skeleton file, turned as there but at the places of the lean table. `short` names the file of
 * a body that keeps the places of its source, such as a hound.
 */
async function bonesOf(short) {
  const doc = await io.read(path.join(ROOT, `public/assets/characters/${short ?? SKELETON}.glb`));
  const bones = new Map();
  for (const node of doc.getRoot().listNodes()) {
    const [name, side] = node.getName().split('.');
    const at = LEAN.bones[name];
    if (!at) continue;
    const turn = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().fromArray(node.getWorldMatrix()),
    );
    const place = short
      ? new THREE.Vector3(...node.getWorldTranslation())
      : new THREE.Vector3(side === 'r' ? -at[0] : at[0], at[1], at[2]);
    bones.set(node.getName(), new THREE.Matrix4().compose(place, turn, new THREE.Vector3(1, 1, 1)));
  }
  return bones;
}

/** One piece with its normals, colours and finish. */
function pieceGeometry(piece, toJoint) {
  const geo = new THREE.BufferGeometry();
  const n = piece.pos.length / 3;
  const color = new Float32Array(n * 3);
  const finish = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const g = piece.grime[i];
    for (let k = 0; k < 3; k++)
      color[i * 3 + k] = (piece.color[k] * (1 - g) + GRIME[k] * g) * (piece.light ? 1 : piece.ao[i]);
    finish.set([piece.rough + (0.9 - piece.rough) * g, piece.metal * (1 - g), piece.light ? 1 : 0], i * 3);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(piece.pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geo.setAttribute('finish', new THREE.BufferAttribute(finish, 3));
  geo.setIndex(piece.tri);
  const flat = toCreasedNormals(geo, CREASE);
  flat.applyMatrix4(toJoint);
  return mergeVertices(flat, 1e-5);
}

function joined(pieces) {
  const out = { position: [], normal: [], color: [], finish: [], uv: [], skin: [], index: [] };
  for (const geo of pieces) {
    const base = out.position.length / 3;
    for (const key of ['position', 'normal', 'color', 'finish', 'uv', 'skin'])
      for (const v of geo.getAttribute(key)?.array ?? []) out[key].push(v);
    for (const i of geo.getIndex().array) out.index.push(base + i);
  }
  return out;
}

/**
 * What the bench wrote with `late`, one number a corner: twice the class plus the share (secondary/weights.ts). `at`: from
 * the joint to the figure. The share stays below 1, or it would count as the next class.
 */
function swayWritten(pieces, geometries, at) {
  const p = new THREE.Vector3();
  return pieces.flatMap(({ sway }, k) => {
    const place = geometries[k].getAttribute('position');
    return Array.from({ length: place.count }, (_, i) => {
      if (!sway) return 0;
      const [kind, from, to, top, low] = sway;
      const down = unit((top - p.fromBufferAttribute(place, i).applyMatrix4(at).y) / (top - low));
      return kind * 2 + Math.min(0.99, from + (to - from) * down ** 1.5);
    });
  });
}

/**
 * A flat pane mirrors a lamp everywhere or nowhere. `bow` (axis through the pane, axis across it, middle, half its width)
 * lets its normals lean outwards to both sides as if the glass were bent, so that one streak crosses it.
 */
const BOW = 0.5;
function bowed(geo, bow, at) {
  const [axis, across, middle] = [0, 3, 6].map((k) => new THREE.Vector3().fromArray(bow, k));
  const back = at.clone().invert();
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const { position, normal } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    n.fromBufferAttribute(normal, i).transformDirection(at);
    if (Math.abs(n.dot(axis)) < 0.9) continue;
    p.fromBufferAttribute(position, i).applyMatrix4(at).sub(middle);
    n.addScaledVector(across, BOW * Math.max(-1, Math.min(1, p.dot(across) / bow[9])));
    normal.setXYZ(i, ...n.normalize().transformDirection(back));
  }
  return geo;
}

const unit = (v) => Math.min(1, Math.max(0, v));

async function forge(id, body, version, bones, skin, trails) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN));
  const buffer = doc.createBuffer();
  const paints = new Map(body.pieces.map((p) => [p.paint, p]));
  const scene = doc.createScene(id).setExtras({
    kit: id,
    skeleton: body.flies ? null : (body.short?.[0] ?? SKELETON),
    clips: body.short?.[1] ?? null,
    proportions: body.short ? 'short' : 'lean',
    surfaces: [...paints.values()].filter((p) => !p.light).map((p) => p.paint),
    lights: [...paints.values()].filter((p) => p.light).map((p) => p.paint),
  });
  const material = doc.createMaterial('figure').setMetallicFactor(0.4).setRoughnessFactor(0.6);
  let tris = 0;
  const box = new THREE.Box3();
  for (const [name, node] of Object.entries(body.joints)) {
    const at = body.flies ? new THREE.Matrix4().fromArray(node.matrix) : bones.get(name);
    if (!at) throw new Error(`${id}: no bone ${name}`);
    const toJoint = at.clone().invert();
    for (const lamp of [false, true]) {
      const pieces = body.pieces.filter((p) => p.joint === name && p.light > 0 === lamp && p.tri.length);
      if (!pieces.length) continue;
      const shapes = pieces.map((p) => {
        const corners = skin?.pieces[body.pieces.indexOf(p)];
        const shape = corners ? skinnedPiece(p, corners, toJoint) : pieceGeometry(p, toJoint);
        return p.bow ? bowed(shape, p.bow, at) : shape;
      });
      const geo = joined(shapes);
      const accessor = (type, array, normalized = false) =>
        doc.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer);
      const primitive = doc.createPrimitive().setIndices(accessor('SCALAR', new Uint16Array(geo.index)));
      if (geo.uv.length)
        primitive
          .setAttribute(
            'TEXCOORD_0',
            accessor(
              'VEC2',
              Uint16Array.from(geo.uv, (v) => Math.round(unit(v) * 65535)),
              true,
            ),
          )
          .setAttribute('_SKIN', accessor('VEC3', new Float32Array(geo.skin)));
      // Written shares of the lag (secondary/weights.ts): all 0, so nothing on this node trails.
      if (node?.stiff)
        primitive.setAttribute('_SWAY', accessor('SCALAR', new Float32Array(geo.position.length / 3)));
      else if (trails.has(`${name} ${lamp}`))
        primitive.setAttribute(
          '_SWAY',
          accessor('SCALAR', Float32Array.from(swayWritten(pieces, shapes, at))),
        );
      const mesh = doc.createMesh(lamp ? `${name}.lamp` : name).addPrimitive(
        primitive
          .setAttribute('POSITION', accessor('VEC3', new Float32Array(geo.position)))
          .setAttribute(
            'NORMAL',
            accessor(
              'VEC3',
              Int8Array.from(geo.normal, (v) => Math.round(v * 127)),
              true,
            ),
          )
          .setAttribute(
            'COLOR_0',
            accessor(
              'VEC3',
              Uint16Array.from(geo.color, (v) => Math.round(unit(v) * 65535)),
              true,
            ),
          )
          .setAttribute(
            '_FINISH',
            accessor(
              'VEC3',
              Uint8Array.from(geo.finish, (v) => Math.round(unit(v) * 255)),
              true,
            ),
          )
          .setMaterial(material),
      );
      const local = body.flies ? at : new THREE.Matrix4();
      scene.addChild(
        doc
          .createNode(mesh.getName())
          .setMesh(mesh)
          .setMatrix(at.toArray())
          .setExtras({
            bone: body.flies ? 'body' : name,
            finish: lamp ? 'optic' : 'plate',
            local: local.toArray().map((v) => Number(v.toFixed(5))),
            ...(node?.motion ? { motion: node.motion } : {}),
          }),
      );
      tris += geo.index.length / 3;
      const p = new THREE.Vector3();
      for (let i = 0; i < geo.position.length; i += 3)
        box.expandByPoint(p.fromArray(geo.position, i).applyMatrix4(at));
    }
  }
  if (tris > LIMIT[version]) throw new Error(`${id}: ${tris} triangles, limit ${LIMIT[version]}`);
  await doc.transform(reorder({ encoder: MeshoptEncoder }));
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const file = path.join(OUT, version, `${id}.glb`);
  await io.write(file, doc);
  const s = box.getSize(new THREE.Vector3());
  console.log(
    `${id} ${version}: ${tris} triangles, ${scene.listChildren().length} parts, ${paints.size} paints, ${(fs.statSync(file).size / 1024).toFixed(0)} KB, ${s.x.toFixed(2)} x ${s.y.toFixed(2)} x ${s.z.toFixed(2)}, foot ${box.min.y.toFixed(3)}`,
  );
}

for (const id of ids) {
  const raw = fs.readFileSync(path.join(CACHE, `figure-${id}.json`));
  const cast = JSON.parse(raw);
  const skin = textured ? readSkin(CACHE, id, raw) : null;
  if (skin) await packMaps(CACHE, OUT, id);
  const bones = await bonesOf(cast.parts.short?.[0]);
  // The game wants the same attributes in both versions, even where the crowd lost the only piece that trails.
  const trails = new Set(
    [...cast.parts.pieces, ...cast.crowd.pieces]
      .filter((p) => p.sway)
      .map((p) => `${p.joint} ${p.light > 0}`),
  );
  for (const version of ['parts', 'crowd'])
    await forge(id, cast[version], version, bones, version === 'parts' ? skin : null, trails);
}
