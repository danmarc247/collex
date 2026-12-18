#!/usr/bin/env node
// Regenerates public/assets/ and src/engine/assets/manifest.ts from assets-src/raw/ (fetch them with assets-fetch.mjs).
// Characters: mesh + skin + texture only, props removed, no animations (rig-safe optimize flags).
// Animations: skeleton + a subset of clips in one shared file per rig family.
// Surfaces: colour / OpenGL normal / packed ORM, 1024 px WebP.
// Every GLB is validated and linted; any failure exits non-zero. Safe to run repeatedly.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = path.join(root, 'assets-src', 'raw');
const out = path.join(root, 'public', 'assets');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'assets-src', 'manifest.json'), 'utf8'));
const cli = path.join(root, 'node_modules', '.bin', 'gltf-transform');
const SIZE = 1024;
// Unskinned mesh nodes with these names are costume and stay (hats, hoods, helmets, capes). Other unskinned meshes are
// hand props (weapons, shields, mugs, books, crossbows) and are removed.
const KEEP_COSTUME = /(hat|helmet|hood|cape|cloak)$/i;

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-build-'));
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
const failures = [];
const removedNodes = new Set();

const rel = (p) => path.relative(root, p);
const size = (p) => fs.statSync(p).size;

function run(cmd, args) {
  return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

/** Rig-safe optimize (skill assets-pipeline). */
function optimize(src, dst) {
  run(cli, [
    'optimize',
    src,
    dst,
    '--compress',
    'meshopt',
    '--texture-compress',
    'webp',
    '--texture-size',
    String(SIZE),
    '--flatten',
    'false',
    '--join',
    'false',
    '--palette',
    'false',
    '--simplify',
    'false',
  ]);
}

function checkGlb(file, cls) {
  const v = run(cli, ['validate', file]);
  if (!/No errors found/.test(v)) failures.push(`${rel(file)}: validate reported errors`);
  try {
    const l = run('node', [path.join(root, 'scripts', 'asset-lint.mjs'), file, cls]);
    console.log(l.trim().split('\n').join('\n  '));
  } catch (e) {
    failures.push(`${rel(file)}: lint failed\n${e.stdout ?? ''}`);
  }
}

// ---------------------------------------------------------------------------------------------- characters
async function buildCharacter(id, c) {
  const src = path.join(raw, 'kaykit', c.pack, c.file);
  const doc = await io.read(src);
  const r = doc.getRoot();
  for (const a of r.listAnimations()) a.dispose();
  for (const n of r.listNodes()) {
    if (n.getMesh() && !n.getSkin() && !KEEP_COSTUME.test(n.getName())) {
      removedNodes.add(n.getName());
      n.dispose();
    }
  }
  // keepLeaves: joint nodes with no children are still bones the animation file drives.
  await doc.transform(prune({ keepLeaves: true }));
  const height = measureHeight(doc); // before meshopt quantizes the positions
  const stripped = path.join(tmp, `${id}.glb`);
  await io.write(stripped, doc);
  const dst = path.join(out, 'characters', `${id}.glb`);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  optimize(stripped, dst);
  checkGlb(dst, c.class);
  return { dst, height };
}

/** Height of the skinned geometry in the bind pose, in metres (hats and hoods included when skinned). */
function measureHeight(doc) {
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  const v = [0, 0, 0];
  for (const n of doc.getRoot().listNodes()) {
    if (!n.getMesh() || !n.getSkin()) continue;
    for (const p of n.getMesh().listPrimitives()) {
      const a = p.getAttribute('POSITION');
      for (let i = 0; i < a.getCount(); i++) {
        a.getElement(i, v);
        lo = Math.min(lo, v[1]);
        hi = Math.max(hi, v[1]);
      }
    }
  }
  return Math.round((hi - lo) * 100) / 100;
}

// ------------------------------------------------------------------------------------------------ animations
async function buildAnim(family, a) {
  const src = path.join(raw, 'kaykit', a.pack, a.file);
  const doc = await io.read(src);
  const r = doc.getRoot();
  const have = new Map(r.listAnimations().map((x) => [x.getName(), x]));
  const missing = a.clips.filter((c) => !have.has(c));
  if (missing.length) throw new Error(`${family}: clips not found in ${a.file}: ${missing.join(', ')}`);
  for (const [name, anim] of have) if (!a.clips.includes(name)) anim.dispose();
  // Keep skeleton nodes only: drop meshes, skins, materials and textures (the bone nodes stay).
  for (const n of r.listNodes()) {
    if (n.getMesh()) n.setMesh(null);
    if (n.getSkin()) n.setSkin(null);
  }
  for (const s of r.listSkins()) s.dispose();
  for (const m of r.listMeshes()) m.dispose();
  await doc.transform(prune({ keepLeaves: true }));
  const stripped = path.join(tmp, `anim_${family}.glb`);
  await io.write(stripped, doc);
  const dst = path.join(out, 'characters', `anim_${family}.glb`);
  optimize(stripped, dst);
  const check = await io.read(dst);
  const clips = check
    .getRoot()
    .listAnimations()
    .map((x) => x.getName());
  for (const c of a.clips)
    if (!clips.includes(c)) failures.push(`${rel(dst)}: clip ${c} missing after optimize`);
  const v = run(cli, ['validate', dst]);
  if (!/No errors found/.test(v)) failures.push(`${rel(dst)}: validate reported errors`);
  console.log(`${rel(dst)} ${clips.length} clips, ${size(dst)} bytes`);
  return { dst, clips };
}

/** Every animated node name in the anim file must exist as a joint in each character GLB of that family. */
async function checkAnimTargets(animFile, charFiles) {
  const anim = await io.read(animFile);
  const targets = new Set();
  for (const a of anim.getRoot().listAnimations())
    for (const ch of a.listChannels()) targets.add(ch.getTargetNode()?.getName());
  for (const f of charFiles) {
    const joints = new Set(
      (await io.read(f))
        .getRoot()
        .listSkins()
        .flatMap((s) => s.listJoints().map((j) => j.getName())),
    );
    const bad = [...targets].filter((t) => !joints.has(t));
    if (bad.length) failures.push(`${rel(f)}: animation targets without joint: ${bad.join(', ')}`);
  }
  console.log(`anim targets check: ${targets.size} animated nodes vs ${charFiles.length} characters`);
}

// ------------------------------------------------------------------------------------------------- surfaces
async function buildSurface(sid, s) {
  const id = s.ambientcg;
  const dir = path.join(raw, 'ambientcg', id);
  const f = (m) => path.join(dir, `${id}_${manifest.ambientcgResolution}_${m}.jpg`);
  const exists = (m) => fs.existsSync(f(m));
  const grey = async (m, fill) =>
    exists(m)
      ? sharp(f(m)).resize(SIZE, SIZE).extractChannel(0).raw().toBuffer()
      : Buffer.alloc(SIZE * SIZE, fill);
  const dstDir = path.join(out, 'textures');
  fs.mkdirSync(dstDir, { recursive: true });
  const color = path.join(dstDir, `${sid}_color.webp`);
  const normal = path.join(dstDir, `${sid}_normal.webp`);
  const orm = path.join(dstDir, `${sid}_orm.webp`);
  await sharp(f('Color')).resize(SIZE, SIZE).webp({ quality: 82 }).toFile(color);
  await sharp(f('NormalGL')).resize(SIZE, SIZE).webp({ quality: 90 }).toFile(normal);
  const [ao, rough, metal] = await Promise.all([
    grey('AmbientOcclusion', 255),
    grey('Roughness', 255),
    grey('Metalness', 0),
  ]);
  // Join three greyscale planes into one RGB image: R = AO, G = roughness, B = metalness.
  const planes = Buffer.alloc(SIZE * SIZE * 3);
  for (let i = 0; i < SIZE * SIZE; i++) {
    planes[i * 3] = ao[i];
    planes[i * 3 + 1] = rough[i];
    planes[i * 3 + 2] = metal[i];
  }
  await sharp(planes, { raw: { width: SIZE, height: SIZE, channels: 3 } })
    .webp({ quality: 90 })
    .toFile(orm);
  return {
    color: `assets/textures/${sid}_color.webp`,
    normal: `assets/textures/${sid}_normal.webp`,
    orm: `assets/textures/${sid}_orm.webp`,
    bytes: size(color) + size(normal) + size(orm),
    tile: s.tile,
  };
}

// ------------------------------------------------------------------------------------------------------ main
const characters = {};
for (const [id, c] of Object.entries(manifest.characters)) {
  console.log(`character ${id} <- ${c.file}`);
  const { dst, height } = await buildCharacter(id, c);
  characters[id] = {
    file: `assets/characters/${id}.glb`,
    anim: 'medium',
    bytes: size(dst),
    height,
    abs: dst,
  };
}

const anims = {};
for (const [family, a] of Object.entries(manifest.anims)) {
  const { dst, clips } = await buildAnim(family, a);
  anims[family] = { file: `assets/characters/anim_${family}.glb`, bytes: size(dst), clips };
  await checkAnimTargets(
    dst,
    Object.values(characters).map((c) => c.abs),
  );
}

const surfaces = {};
for (const [sid, s] of Object.entries(manifest.surfaces)) {
  console.log(`surface ${sid} <- ${s.ambientcg}`);
  surfaces[sid] = await buildSurface(sid, s);
}

// ------------------------------------------------------------------------------------------- manifest.ts
const q = (s) => JSON.stringify(s).replaceAll('"', "'");
const union = (o) => Object.keys(o).map(q).join(' | ');
const charLines = Object.entries(characters)
  .map(
    ([k, c]) => `  ${k}: { file: ${q(c.file)}, anim: ${q(c.anim)}, bytes: ${c.bytes}, height: ${c.height} },`,
  )
  .join('\n');
const animLines = Object.entries(anims)
  .map(([k, a]) => {
    const clips = a.clips.map((c) => `    ${q(c)},`).join('\n');
    return `  ${k}: {\n    file: ${q(a.file)},\n    bytes: ${a.bytes},\n    clips: [\n${clips}\n    ],\n  },`;
  })
  .join('\n');
const surfLines = Object.entries(surfaces)
  .map(
    ([k, s]) =>
      `  ${k}: {\n    color: ${q(s.color)},\n    normal: ${q(s.normal)},\n    orm: ${q(s.orm)},\n    bytes: ${s.bytes},\n    tile: ${s.tile},\n  },`,
  )
  .join('\n');

const ts = `/** Generated by scripts/assets-build.mjs. Paths are relative to import.meta.env.BASE_URL. */
export type CharacterId = ${union(characters)};
export type SurfaceId = ${union(surfaces)};
export interface CharacterAsset {
  file: string;
  anim: string;
  bytes: number;
  height: number /* metres, measured or estimated */;
}
export interface AnimAsset {
  file: string;
  bytes: number;
  clips: readonly string[];
}
export interface SurfaceAsset {
  color: string;
  normal: string;
  orm: string;
  bytes: number;
  /** metres covered by one texture repeat */
  tile: number;
}
export const CHARACTERS: Record<CharacterId, CharacterAsset> = {
${charLines}
};
export const ANIMS: Record<string, AnimAsset> = {
${animLines}
};
export const SURFACES: Record<SurfaceId, SurfaceAsset> = {
${surfLines}
};
`;
const tsPath = path.join(root, 'src', 'engine', 'assets', 'manifest.ts');
fs.mkdirSync(path.dirname(tsPath), { recursive: true });
fs.writeFileSync(tsPath, ts);
try {
  run(path.join(root, 'node_modules', '.bin', 'biome'), ['check', '--write', tsPath]);
} catch (e) {
  failures.push(`manifest.ts: biome check failed\n${e.stdout ?? ''}`);
}

console.log(`removed prop nodes: ${[...removedNodes].sort().join(', ')}`);
if (failures.length) {
  console.error(`\nASSET BUILD FAILED\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('asset build ok');
