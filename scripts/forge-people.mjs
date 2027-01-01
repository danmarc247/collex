#!/usr/bin/env node
/**
 * Writes the people of the Outposts: `public/assets/characters/<id>.glb`.
 *
 *   blender -b -t 4 --python-exit-code 1 -P scripts/blender/figures_deck.py -- crew_pell
 *   blender -b -t 4 --python-exit-code 1 -P scripts/blender/figure_bake.py -- crew_pell
 *   node scripts/forge-people.mjs crew_pell
 *
 * File layout: one skinned mesh `body` in metres, no texture, one material. Every vertex hangs on exactly one
 * joint and carries
 *   COLOR_0  linear colour with the shading of the whole figure baked in
 *   _FINISH  roughness, metal, light (0 to 1), and 1 on cloth that takes the colour of the Sector
 *            (stationPalette.ts). Four in one: WebGPU binds at most eight vertex buffers to a drawing.
 * Scene extras: `arms`, for each side shoulder, elbow and hand as built, and `surfaces` and `lights`, the names
 * of the paints. Skeleton and idle loop are those of the first operators; only the limbs moved to where the new
 * bodies bend, and `Gear` was added: what hangs from the suit and swings a little late (people/sway.ts). The walking
 * crew (`crew_*`) has the same skeleton and no loop.
 *
 * Everybody wears the deck suit, with baked maps and a second file for people far from the player:
 *
 *   `crew_pell.glb`       also TEXCOORD_0 and _SKIN (figure-skin.mjs). Its shading lies in the maps.
 *   `far/crew_pell.glb`   at most 700 triangles, shading in the colours, no place on the maps
 *   `crew_maps.webp`      the maps of all six, written when all are baked (people/personMaps.ts reads it)
 *
 * The five at their stations (`STAFF`) are made the same way, each with maps of its own.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, reorder, resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { readSkin, skinnedPiece } from './figure-skin.mjs';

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
const LIMIT = 3500;
const FAR_LIMIT = 700;
/** Dust of the deck on the crew, linear, and how much of it stays. */
const DUST = [0.05, 0.055, 0.06];
const DUSTY = 0.55;
/** The crew in the order of `HUB_CREW_IDS`, and the texels of one map on its sheet. */
const CREW = ['pell', 'solis', 'kroll', 'sump_sweeper', 'offshift_runner', 'crate_courier'];
const SHEET = 1024;
const STAFF = [
  'op_quartermaster',
  'op_optics_tech',
  'op_telemetry_archivist',
  'op_lamp_rigger',
  'op_records_clerk',
];
const CACHE = path.join(os.homedir(), '.cache/collex/foundry');
const OUT = process.env.COLLEX_PEOPLE_OUT ?? path.join(ROOT, 'public/assets/characters');
const JOINTS = { hips: 'Hips', spine: 'Spine', chest: 'Chest', head: 'Head', gear: 'Gear' };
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

/** What every corner of a piece has in common. */
function marked(geo, joint, dyed) {
  const count = geo.getAttribute('position').count;
  geo.setAttribute('dye', new THREE.BufferAttribute(new Float32Array(count).fill(dyed ? 1 : 0), 1));
  geo.setAttribute('joint', new THREE.BufferAttribute(new Float32Array(count).fill(joint), 1));
  return geo;
}

/**
 * One piece with its place on the maps. The third value of the finish is the light of a lamp, so the dust lies
 * in the colour. Lamps have no place on the maps and read their plain corner.
 */
function mappedGeometry(piece, corners, joint, dyed) {
  if (piece.light) {
    const lamp = pieceGeometry(piece, joint, false);
    const count = lamp.getAttribute('position').count;
    lamp.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    // The direction of nothing is no number, so the grain has a turn, too small to see.
    const about = Float32Array.from({ length: count * 3 }, (_, i) => (i % 3 === 1 ? 1e-4 : 0));
    lamp.setAttribute('skin', new THREE.BufferAttribute(about, 3));
    return lamp;
  }
  const geo = skinnedPiece(piece, corners, new THREE.Matrix4().makeScale(SCALE, SCALE, SCALE));
  const color = geo.getAttribute('color');
  const finish = geo.getAttribute('finish');
  for (let i = 0; i < finish.count; i++) {
    const dust = finish.getZ(i) * DUSTY;
    color.setXYZ(i, ...DUST.map((d, k) => color.getComponent(i, k) * (1 - dust) + d * dust));
    finish.setZ(i, 0);
  }
  return marked(geo, joint, dyed);
}

/** One piece with normals, colour, finish and joint. */
function pieceGeometry(piece, joint, dyed, dirt = DUST, most = DUSTY) {
  const n = piece.pos.length / 3;
  const color = new Float32Array(n * 3);
  const finish = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const g = piece.grime[i] * most;
    for (let k = 0; k < 3; k++)
      color[i * 3 + k] = (piece.color[k] * (1 - g) + dirt[k] * g) * (piece.light ? 1 : piece.ao[i]);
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
  return marked(out, joint, dyed);
}

function joined(pieces) {
  const names = ['position', 'normal', 'color', 'finish', 'dye', 'joint'];
  if (pieces[0].hasAttribute('skin')) names.push('uv', 'skin');
  const out = { index: [], ...Object.fromEntries(names.map((name) => [name, []])) };
  for (const geo of pieces) {
    const base = out.position.length / 3;
    for (const key of names) for (const v of geo.getAttribute(key).array) out[key].push(v);
    for (const i of geo.getIndex().array) out.index.push(base + i);
  }
  return out;
}

/** Moves the joints to where the body bends and writes the matrices of the skin again. */
function placeJoints(skin, arms, gear, buffer, doc) {
  const at = new Map([['Gear', gear]]);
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

/** A near version with maps and a far one. */
async function forge(id) {
  const raw = fs.readFileSync(path.join(CACHE, `figure-${id}.json`));
  const { parts, crowd, arms, gear, dyed } = JSON.parse(raw);
  const skin = readSkin(CACHE, id, raw);
  if (!skin) throw new Error(`${id} has no maps. Run scripts/blender/figure_bake.py -- ${id}`);
  const corners = new Map(parts.pieces.map((p, i) => [p, skin.pieces[i]]));
  const near = (p, joint, dye) => mappedGeometry(p, corners.get(p), joint, dye);
  await write(id, id, { pieces: parts.pieces, arms, gear, dyed }, near, LIMIT);
  await write(id, `far/${id}`, { pieces: crowd.pieces, arms, gear, dyed }, pieceGeometry, FAR_LIMIT);
}

/** One row per person: normal map with stencils, then light, wear and dirt. */
async function writeSheet(name, people) {
  const map = (id, kind) => path.join(CACHE, `skin-${id}_${kind}.png`);
  const missing = people.filter((id) => !fs.existsSync(map(id, 'mask')));
  if (missing.length) return console.log(`${name} not written, no bake of ${missing.join(', ')}`);
  const tiles = await Promise.all(
    people.flatMap((id, row) =>
      ['normal', 'mask'].map(async (kind, k) => ({
        input: await sharp(map(id, kind))
          .removeAlpha()
          .resize(SHEET, SHEET, { kernel: 'cubic' })
          .png()
          .toBuffer(),
        left: k * SHEET,
        top: row * SHEET,
      })),
    ),
  );
  const file = path.join(OUT, name);
  await sharp({
    create: { width: SHEET * 2, height: SHEET * people.length, channels: 3, background: '#000' },
  })
    .composite(tiles)
    .removeAlpha()
    .webp({ quality: 62, smartSubsample: true, effort: 6 })
    .toFile(file);
  console.log(`${name}: ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
}

async function write(id, name, made, geometryOf, limit) {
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
  // Operators keep the clips of their skeleton. From far away they only stand and work (operatorMotion.ts).
  const crew = id.startsWith('crew_');
  for (const clip of root.listAnimations()) {
    if (!crew && (name === id || clip.getName() === 'Idle')) continue;
    for (const part of [...clip.listChannels(), ...clip.listSamplers()]) part.dispose();
    clip.dispose();
  }

  const arms = Object.fromEntries(Object.entries(made.arms).map(([side, pts]) => [side, pts.map(metres)]));
  const parent = skin.listJoints().find((j) => j.getName() === JOINTS[made.gear.on]);
  if (!parent) throw new Error(`${name}: no joint for its gear`);
  const hung = doc.createNode('Gear');
  parent.addChild(hung);
  skin.addJoint(hung);
  placeJoints(skin, arms, metres(made.gear.at), buffer, doc);
  const names = skin.listJoints().map((j) => j.getName());
  const dyed = new Set(made.dyed);
  const pieces = made.pieces.filter((p) => p.tri.length);
  const geo = joined(pieces.map((p) => geometryOf(p, names.indexOf(jointName(p.joint)), dyed.has(p.paint))));
  const tris = geo.index.length / 3;
  if (tris > limit) throw new Error(`${name}: ${tris} triangles, limit ${limit}`);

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
    .setAttribute(
      '_FINISH',
      input(
        'VEC4',
        bytes(Array.from(geo.dye, (dye, i) => [...geo.finish.slice(i * 3, i * 3 + 3), dye]).flat()),
        true,
      ),
    )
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
  if (geo.skin)
    primitive
      .setAttribute(
        'TEXCOORD_0',
        input(
          'VEC2',
          Uint16Array.from(geo.uv, (v) => Math.round(unit(v) * 65535)),
          true,
        ),
      )
      .setAttribute('_SKIN', input('VEC3', new Float32Array(geo.skin)));
  scene.addChild(
    doc.createNode('body').setMesh(doc.createMesh('body').addPrimitive(primitive)).setSkin(skin),
  );
  scene.setExtras({
    arms,
    surfaces: [...new Set(pieces.filter((p) => !p.light).map((p) => p.paint))],
    lights: [...new Set(pieces.filter((p) => p.light).map((p) => p.paint))],
  });
  // Keys that say nothing new go, and tracks with the same times share them.
  await doc.transform(resample(), dedup({ propertyTypes: [PropertyType.ACCESSOR] }));
  // The clips that are gone leave their numbers behind.
  for (const accessor of root.listAccessors())
    if (accessor.listParents().every((p) => p === root)) accessor.dispose();
  await doc.transform(
    prune({ keepAttributes: true, keepLeaves: true }),
    reorder({ encoder: MeshoptEncoder }),
  );
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const file = path.join(OUT, `${name}.glb`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await io.write(file, doc);
  const box = new THREE.Box3().setFromArray(geo.position);
  const s = box.getSize(new THREE.Vector3());
  console.log(
    `${name}: ${tris} triangles, ${count} corners, ${(fs.statSync(file).size / 1024).toFixed(0)} KB, ${s.x.toFixed(2)} x ${s.y.toFixed(2)} x ${s.z.toFixed(2)} m, foot ${box.min.y.toFixed(3)}`,
  );
}

if (!process.argv.includes('--maps-only')) for (const id of ids) await forge(id);
for (const id of ids) if (STAFF.includes(id)) await writeSheet(`${id}_maps.webp`, [id]);
if (ids.some((id) => id.startsWith('crew_')))
  await writeSheet(
    'crew_maps.webp',
    CREW.map((id) => `crew_${id}`),
  );
