#!/usr/bin/env node
// Regenerates public/assets/ and src/engine/assets/manifest.ts from assets-src/raw/ (fetch them with assets-fetch.mjs).
// Characters: mesh + skin + texture only, props removed, no animations (rig-safe optimize flags).
// Animations: skeleton + a subset of clips in one shared file per rig family.
// Surfaces: colour / OpenGL normal / packed ORM / height, WebP. 1024 px; 2048 px for 2K sources when every map
// stays under MAX_MAP_BYTES (else 1024).
// Props (Poly Haven models): weld, join to one mesh and one material, simplify with UV and normal weights,
// pivot at the bottom centre, then the optimize call with meshopt and WebP textures.
// Environment: Poly Haven HDRI re-encoded as a smaller Radiance .hdr.
// Every GLB is validated and linted; any failure exits non-zero. Safe to run repeatedly.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  compactPrimitive,
  dedup,
  flatten,
  getBounds,
  join,
  prune,
  transformPrimitive,
  weld,
} from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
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
await MeshoptSimplifier.ready;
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
const MAX_MAP_BYTES = 600_000;

async function buildSurface(sid, s) {
  const id = s.ambientcg;
  const res = s.res ?? manifest.ambientcgResolution;
  const dir = path.join(raw, 'ambientcg', id);
  const f = (m) => path.join(dir, `${id}_${res}_${m}.jpg`);
  const exists = (m) => fs.existsSync(f(m));
  const dstDir = path.join(out, 'textures');
  fs.mkdirSync(dstDir, { recursive: true });
  const file = (suffix) => path.join(dstDir, `${sid}_${suffix}.webp`);
  const sizes = res.startsWith('2K') ? [2048, 1024] : [1024];
  // Lossy settings: the 1K sets keep the original quality; 2K sets trade a little for the per-map size cap.
  const q = res.startsWith('2K')
    ? { color: 80, normal: 84, orm: 84, height: 78 }
    : { color: 82, normal: 90, orm: 90, height: 78 };
  let size = 1024;
  let hasHeight = false;
  for (const px of sizes) {
    size = px;
    const grey = async (m, fill) =>
      exists(m) ? sharp(f(m)).resize(px, px).extractChannel(0).raw().toBuffer() : Buffer.alloc(px * px, fill);
    await sharp(f('Color')).resize(px, px).webp({ quality: q.color }).toFile(file('color'));
    await sharp(f('NormalGL')).resize(px, px).webp({ quality: q.normal }).toFile(file('normal'));
    const [ao, rough, metal] = await Promise.all([
      grey('AmbientOcclusion', 255),
      grey('Roughness', 255),
      grey('Metalness', 0),
    ]);
    // Join three greyscale planes into one RGB image: R = AO, G = roughness, B = metalness.
    const planes = Buffer.alloc(px * px * 3);
    for (let i = 0; i < px * px; i++) {
      planes[i * 3] = ao[i];
      planes[i * 3 + 1] = rough[i];
      planes[i * 3 + 2] = metal[i];
    }
    await sharp(planes, { raw: { width: px, height: px, channels: 3 } })
      .webp({ quality: q.orm })
      .toFile(file('orm'));
    hasHeight = exists('Displacement');
    if (hasHeight) {
      await sharp(f('Displacement'))
        .resize(px, px)
        .extractChannel(0)
        .webp({ quality: q.height })
        .toFile(file('height'));
    } else if (fs.existsSync(file('height'))) {
      fs.rmSync(file('height'));
    }
    const maps = ['color', 'normal', 'orm', ...(hasHeight ? ['height'] : [])];
    if (px === 1024 || maps.every((m) => size_(file(m)) <= MAX_MAP_BYTES)) break;
  }
  const maps = ['color', 'normal', 'orm', ...(hasHeight ? ['height'] : [])];
  return {
    color: `assets/textures/${sid}_color.webp`,
    normal: `assets/textures/${sid}_normal.webp`,
    orm: `assets/textures/${sid}_orm.webp`,
    height: hasHeight ? `assets/textures/${sid}_height.webp` : null,
    bytes: maps.reduce((sum, m) => sum + size_(file(m)), 0),
    size,
    tile: s.tile,
  };
}
function size_(p) {
  return fs.statSync(p).size;
}

// ---------------------------------------------------------------------------------------------------- props
const PROP_TRI_TARGET = 2900; // GAME.md prop budget is 3000 triangles
const triCount = (prim) => (prim.getIndices()?.getCount() ?? prim.getAttribute('POSITION').getCount()) / 3;

/** Simplifies the single primitive of a joined mesh to the target, weighting UVs and normals so textures hold. */
function simplifyPrim(prim, targetTris) {
  const pos = prim.getAttribute('POSITION');
  const nor = prim.getAttribute('NORMAL');
  const uv = prim.getAttribute('TEXCOORD_0');
  const n = pos.getCount();
  const attrs = new Float32Array(n * 5);
  const e = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    nor.getElement(i, e);
    attrs.set(e, i * 5);
    uv.getElement(i, e);
    attrs[i * 5 + 3] = e[0];
    attrs[i * 5 + 4] = e[1];
  }
  const positions = new Float32Array(pos.getArray());
  let indices = new Uint32Array(prim.getIndices().getArray());
  // Raise the allowed error until the target is reached: silhouette first, then fall back to looser tolerances.
  // Permissive lets edges collapse across UV seams, Prune drops tiny disconnected pieces once the error allows it.
  for (const err of [0.01, 0.03, 0.08, 0.2, 0.5]) {
    const [res] = MeshoptSimplifier.simplifyWithAttributes(
      indices,
      positions,
      3,
      attrs,
      5,
      [0.6, 0.6, 0.6, 1.5, 1.5],
      null,
      targetTris * 3,
      err,
      err > 0.01 ? ['Permissive', 'Prune'] : ['Permissive'],
    );
    indices = res;
    if (indices.length / 3 <= targetTris) break;
  }
  if (indices.length / 3 > targetTris) {
    // Last resort: ignore attributes and topology; coarse but always reaches the target.
    [indices] = MeshoptSimplifier.simplifySloppy(indices, positions, 3, null, targetTris * 3, 0.5);
  }
  prim.getIndices().setArray(indices);
  compactPrimitive(prim);
}

const srgbToByte = (c) => Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));

/**
 * Folds 2 to 4 materials into one by packing their base colour, normal and ORM maps into a 1024 px atlas and
 * remapping the UVs of every primitive. Two materials share the atlas in two bands (full width, half height each),
 * three or four in quadrants. Materials without a texture become a solid fill from their factors.
 * Emission and transmission are dropped; blended or tiling-UV materials are rejected.
 */
async function mergeMaterials(doc, name) {
  const r = doc.getRoot();
  const mats = r.listMaterials();
  if (mats.length > 4) throw new Error(`${name}: ${mats.length} materials, pick another model`);
  const rects =
    mats.length === 2
      ? [
          { x: 0, y: 0, w: 1, h: 0.5 },
          { x: 0, y: 0.5, w: 1, h: 0.5 },
        ]
      : [
          { x: 0, y: 0, w: 0.5, h: 0.5 },
          { x: 0.5, y: 0, w: 0.5, h: 0.5 },
          { x: 0, y: 0.5, w: 0.5, h: 0.5 },
          { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
        ];
  const A = 1024;
  const layers = { color: [], normal: [], orm: [] };
  for (const [i, m] of mats.entries()) {
    const rc = rects[i];
    const w = Math.round(rc.w * A);
    const h = Math.round(rc.h * A);
    const place = (kind, input) =>
      layers[kind].push({ input, left: Math.round(rc.x * A), top: Math.round(rc.y * A), w, h });
    const bf = m.getBaseColorFactor();
    const mf = m.getMetallicFactor();
    const rf = m.getRoughnessFactor();
    const tex = (t) => (t ? { buf: t.getImage() } : null);
    const base = tex(m.getBaseColorTexture());
    const nor = tex(m.getNormalTexture());
    const mr = tex(m.getMetallicRoughnessTexture());
    const solid = (rgb) => ({
      create: { width: w, height: h, channels: 3, background: { r: rgb[0], g: rgb[1], b: rgb[2] } },
    });
    place('color', base ? base.buf : solid([srgbToByte(bf[0]), srgbToByte(bf[1]), srgbToByte(bf[2])]));
    place('normal', nor ? nor.buf : solid([128, 128, 255]));
    place('orm', mr ? mr.buf : solid([255, Math.round(rf * 255), Math.round(mf * 255)]));
  }
  const made = {};
  for (const [kind, list] of Object.entries(layers)) {
    const comps = [];
    for (const l of list) {
      const buf = await sharp(l.input).resize(l.w, l.h, { fit: 'fill' }).removeAlpha().png().toBuffer();
      comps.push({ input: buf, left: l.left, top: l.top });
    }
    const png = await sharp({
      create: { width: A, height: A, channels: 3, background: { r: 0, g: 0, b: 0 } },
    })
      .composite(comps)
      .png()
      .toBuffer();
    made[kind] = doc.createTexture(`${name}_atlas_${kind}`).setImage(png).setMimeType('image/png');
  }
  const merged = doc
    .createMaterial(name)
    .setBaseColorTexture(made.color)
    .setNormalTexture(made.normal)
    .setMetallicRoughnessTexture(made.orm)
    .setOcclusionTexture(made.orm)
    .setMetallicFactor(1)
    .setRoughnessFactor(1)
    .setDoubleSided(mats.some((m) => m.getDoubleSided()));
  for (const mesh of r.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const i = mats.indexOf(prim.getMaterial());
      if (i < 0) throw new Error(`${name}: primitive without material`);
      const uv = prim.getAttribute('TEXCOORD_0');
      const copy = uv.clone();
      const e = [0, 0];
      for (let k = 0; k < uv.getCount(); k++) {
        copy.getElement(k, e);
        if (e[0] < -0.001 || e[0] > 1.001 || e[1] < -0.001 || e[1] > 1.001)
          throw new Error(`${name}: tiling UVs`);
        const rc = rects[i];
        // Keep a half-texel inset so mip levels do not bleed into the neighbour.
        const u = Math.min(1, Math.max(0, e[0]));
        const v = Math.min(1, Math.max(0, e[1]));
        copy.setElement(k, [rc.x + 0.002 + u * (rc.w - 0.004), rc.y + 0.002 + v * (rc.h - 0.004)]);
      }
      prim.setAttribute('TEXCOORD_0', copy);
      prim.setMaterial(merged);
    }
  }
  for (const m of mats) m.dispose();
  await doc.transform(prune());
  return merged;
}

async function buildProp(pid, p) {
  const src = path.join(raw, 'polyhaven', p.ph, `${p.ph}.gltf`);
  const doc = await io.read(src);
  const r = doc.getRoot();
  // Glass and other see-through parts are dropped: props are opaque so they can be instanced and batched.
  const seeThrough = (m) =>
    m && (m.getAlphaMode() === 'BLEND' || m.getExtension('KHR_materials_transmission'));
  const allPrims = r.listMeshes().flatMap((mesh) => mesh.listPrimitives().map((prim) => [mesh, prim]));
  if (allPrims.some(([, prim]) => !seeThrough(prim.getMaterial()))) {
    for (const [mesh, prim] of allPrims)
      if (seeThrough(prim.getMaterial())) {
        mesh.removePrimitive(prim);
        prim.dispose();
      }
  } else {
    for (const m of r.listMaterials()) m.setAlphaMode('OPAQUE');
  }
  await doc.transform(prune());
  const merged = r.listMaterials().length > 1;
  if (merged) await mergeMaterials(doc, `prop_${pid}`);
  if (r.listSkins().length || r.listAnimations().length) throw new Error(`${p.ph}: skinned or animated`);
  await doc.transform(flatten(), weld(), join({ keepMeshes: false, keepNamed: false }), dedup());
  const meshes = r.listMeshes();
  const prims = meshes.flatMap((m) => m.listPrimitives());
  if (meshes.length !== 1 || prims.length !== 1)
    throw new Error(`${p.ph}: join left ${meshes.length} meshes, ${prims.length} primitives`);
  const prim = prims[0];
  // A few sources are not in metres (the payphone is modelled in centimetres): manifest `scale` fixes that.
  if (p.scale && p.scale !== 1)
    transformPrimitive(prim, [p.scale, 0, 0, 0, 0, p.scale, 0, 0, 0, 0, p.scale, 0, 0, 0, 0, 1]);
  const before = triCount(prim);
  if (before > PROP_TRI_TARGET) simplifyPrim(prim, p.tris ?? PROP_TRI_TARGET);
  // Bottom centre pivot, real-world scale. The mesh node carries no transform after flatten + join.
  const node = r.listNodes().find((n) => n.getMesh());
  node.setName(`prop_${pid}`);
  node.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
  let b = getBounds(doc.getRoot().listScenes()[0]);
  transformPrimitive(prim, [
    1,
    0,
    0,
    0,
    0,
    1,
    0,
    0,
    0,
    0,
    1,
    0,
    -(b.min[0] + b.max[0]) / 2,
    -b.min[1],
    -(b.min[2] + b.max[2]) / 2,
    1,
  ]);
  b = getBounds(doc.getRoot().listScenes()[0]);
  const dim = b.max.map((v, i) => Math.round((v - b.min[i]) * 1000) / 1000);
  const mat = r.listMaterials()[0];
  mat.setName(`prop_${pid}`);
  // Poly Haven ships the ARM map as metallicRoughness only; the occlusion slot reads the same texture (R channel).
  const mr = mat.getMetallicRoughnessTexture();
  if (mr && !mat.getOcclusionTexture()) mat.setOcclusionTexture(mr);
  const tris = triCount(prim);
  const tex = !merged && Math.max(...dim) < 0.6 ? 512 : 1024;
  const stripped = path.join(tmp, `prop_${pid}.glb`);
  await io.write(stripped, doc);
  const dst = path.join(out, 'props', `${pid}.glb`);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  run(cli, [
    'optimize',
    stripped,
    dst,
    '--compress',
    'meshopt',
    '--texture-compress',
    'webp',
    '--texture-size',
    String(tex),
    '--flatten',
    'false',
    '--join',
    'false',
    '--palette',
    'false',
    '--simplify',
    'false',
  ]);
  checkGlb(dst, 'prop');
  return {
    file: `assets/props/${pid}.glb`,
    bytes: size_(dst),
    triangles: Math.round(tris),
    size: { x: dim[0], y: dim[1], z: dim[2] },
    kind: p.kind ?? null,
    sourceTriangles: Math.round(before),
  };
}

// ----------------------------------------------------------------------------------------------- environment
/** Reads a Radiance RGBE file into linear float RGB. */
function readHdr(buf) {
  let pos = 0;
  const line = () => {
    const e = buf.indexOf(0x0a, pos);
    const t = buf.toString('latin1', pos, e);
    pos = e + 1;
    return t;
  };
  if (!line().startsWith('#?')) throw new Error('hdr: bad magic');
  while (line() !== '');
  const dims = line().split(' ');
  const height = Number(dims[1]);
  const width = Number(dims[3]);
  const rgbe = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    if (buf[pos] !== 2 || buf[pos + 1] !== 2 || (buf[pos + 2] & 0x80) !== 0)
      throw new Error('hdr: flat scanlines unsupported');
    pos += 4;
    for (let c = 0; c < 4; c++) {
      let x = 0;
      while (x < width) {
        let n = buf[pos++];
        if (n > 128) {
          n -= 128;
          const v = buf[pos++];
          while (n--) rgbe[(y * width + x++) * 4 + c] = v;
        } else {
          while (n--) rgbe[(y * width + x++) * 4 + c] = buf[pos++];
        }
      }
    }
  }
  const f = new Float32Array(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    const e = rgbe[i * 4 + 3];
    const k = e === 0 ? 0 : 2 ** (e - 136);
    f[i * 3] = rgbe[i * 4] * k;
    f[i * 3 + 1] = rgbe[i * 4 + 1] * k;
    f[i * 3 + 2] = rgbe[i * 4 + 2] * k;
  }
  return { width, height, data: f };
}

/** Writes linear float RGB as RLE Radiance RGBE. Mantissas are rounded to `bits` bits for longer runs. */
function writeHdr({ width, height, data }, bits) {
  const chunks = [Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`, 'latin1')];
  const step = 2 ** (8 - bits);
  const line = [new Uint8Array(width), new Uint8Array(width), new Uint8Array(width), new Uint8Array(width)];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      const m = Math.max(data[i], data[i + 1], data[i + 2]);
      if (m < 1e-32) {
        for (let c = 0; c < 4; c++) line[c][x] = 0;
        continue;
      }
      let ex = Math.ceil(Math.log2(m));
      let sc = 256 / 2 ** ex;
      if (m * sc >= 256) {
        ex++;
        sc /= 2;
      }
      for (let c = 0; c < 3; c++) {
        const v = Math.min(255, Math.round((data[i + c] * sc) / step) * step);
        line[c][x] = v;
      }
      line[3][x] = ex + 128;
    }
    const row = [Buffer.from([2, 2, width >> 8, width & 255])];
    for (let c = 0; c < 4; c++) {
      const L = line[c];
      let x = 0;
      const bytes = [];
      while (x < width) {
        let run = 1;
        while (x + run < width && run < 127 && L[x + run] === L[x]) run++;
        if (run >= 4) {
          bytes.push(128 + run, L[x]);
          x += run;
        } else {
          // literal span until the next run of 4 or 128 bytes
          let end = x;
          while (end < width && end - x < 128) {
            let r2 = 1;
            while (end + r2 < width && r2 < 4 && L[end + r2] === L[end]) r2++;
            if (r2 >= 4) break;
            end++;
          }
          if (end === x) end = x + 1;
          bytes.push(end - x);
          for (let k = x; k < end; k++) bytes.push(L[k]);
          x = end;
        }
      }
      row.push(Buffer.from(bytes));
    }
    chunks.push(Buffer.concat(row));
  }
  return Buffer.concat(chunks);
}

/** Box-filter downsample by an integer factor. */
function downsample({ width, height, data }, k) {
  const w = Math.floor(width / k);
  const h = Math.floor(height / k);
  const o = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let dy = 0; dy < k; dy++)
          for (let dx = 0; dx < k; dx++) sum += data[((y * k + dy) * width + x * k + dx) * 3 + c];
        o[(y * w + x) * 3 + c] = sum / (k * k);
      }
  return { width: w, height: h, data: o };
}

function buildEnvironment() {
  const h = manifest.polyhaven?.hdri;
  if (!h) return null;
  const src = path.join(raw, 'polyhaven', 'hdri', `${h.id}_${h.res}.hdr`);
  let img = readHdr(fs.readFileSync(src));
  if (h.downsample > 1) img = downsample(img, h.downsample);
  const dst = path.join(out, 'env', 'night.hdr');
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, writeHdr(img, h.bits ?? 8));
  if (size_(dst) > 1.5e6) failures.push(`${rel(dst)}: ${size_(dst)} bytes > 1.5 MB`);
  console.log(`environment ${img.width}x${img.height}, ${size_(dst)} bytes`);
  return { file: 'assets/env/night.hdr', bytes: size_(dst), width: img.width, height: img.height };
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

const props = {};
for (const [pid, pr] of Object.entries(manifest.polyhaven?.props ?? {})) {
  console.log(`prop ${pid} <- ${pr.ph}`);
  try {
    props[pid] = await buildProp(pid, pr);
  } catch (e) {
    failures.push(`prop ${pid}: ${e.message}`);
  }
}
const environment = buildEnvironment();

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
      `  ${k}: {\n    color: ${q(s.color)},\n    normal: ${q(s.normal)},\n    orm: ${q(s.orm)},\n    height: ${s.height ? q(s.height) : 'null'},\n    size: ${s.size},\n    bytes: ${s.bytes},\n    tile: ${s.tile},\n  },`,
  )
  .join('\n');

const propLines = Object.entries(props)
  .map(
    ([k, p]) =>
      `  ${k}: { file: ${q(p.file)}, bytes: ${p.bytes}, triangles: ${p.triangles}, size: { x: ${p.size.x}, y: ${p.size.y}, z: ${p.size.z} }, kind: ${p.kind ? q(p.kind) : 'null'} },`,
  )
  .join('\n');
const envLine = environment
  ? `export const ENVIRONMENT: EnvironmentAsset = { file: ${q(environment.file)}, bytes: ${environment.bytes}, width: ${environment.width}, height: ${environment.height} };`
  : 'export const ENVIRONMENT: EnvironmentAsset | null = null;';

const ts = `/** Generated by scripts/assets-build.mjs. Paths are relative to import.meta.env.BASE_URL. */
import type { PropKind } from '../../sim/level/schema';

export type CharacterId = ${union(characters)};
export type SurfaceId = ${union(surfaces)};
export type PropId = ${union(props)};
/** Game prop kinds a model stands in for (src/sim/level/schema.ts); null for decoration without a kind. */
export type PropKindId = PropKind | null;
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
  /** Single channel displacement (white = high) for parallax and height blending; null when the source has none. */
  height: string | null;
  /** Edge length in pixels of the written maps. */
  size: number;
  bytes: number;
  /** metres covered by one texture repeat */
  tile: number;
}
export interface PropAsset {
  file: string;
  bytes: number;
  triangles: number;
  /** Bounding box in metres: x width, y height, z depth. Pivot is the bottom centre. */
  size: { x: number; y: number; z: number };
  kind: PropKindId;
}
export interface EnvironmentAsset {
  file: string;
  bytes: number;
  width: number;
  height: number;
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
export const PROPS: Record<PropId, PropAsset> = {
${propLines}
};
${envLine}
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
