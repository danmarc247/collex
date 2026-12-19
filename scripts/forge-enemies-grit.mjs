#!/usr/bin/env node
/**
 * Deterministic Gritty Brutalist / Biomechanical Enemy GLB Forge for Collex (`Collex-2hx`).
 *
 * Generates 4 validated, Meshopt-compressed enemy GLBs under public/assets/enemies/:
 *  - grit_slag_crawler.glb     (low-slung corroded iron swarm crawler, asymmetric mandibles, charred chassis)
 *  - grit_conduit_stalker.glb  (gaunt wire-and-rebar stalker, exposed conduit spine, dim crimson optical slit)
 *  - grit_rebar_juggernaut.glb (heavy brutalist concrete-and-steel slab bruiser, exposed rebar cage & weld plates)
 *  - grit_static_wraith.glb    (fractured monochrome wire-frame & weathered tarp phantom silhouette)
 *
 * Strictly <= 3,500 tris each, <= 2 PBR atlas materials, +Y up, +Z front, ground pivot minY = 0.
 * Pipeline: Three.js BufferGeometry -> GLTFExporter -> PBR/normal/emissive atlas injection
 *        -> gltf-transform optimize --compress meshopt --texture-compress webp
 *        -> gltf-transform validate (0 errors) -> asset-lint.mjs character check.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { inspect } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Node.js FileReader polyfill for Three.js GLTFExporter (binary: true)
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class NodeFileReader {
    constructor() {
      this.result = null;
      this.onload = null;
      this.onloadend = null;
      this.onerror = null;
    }
    readAsArrayBuffer(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          this.onload?.();
          this.onloadend?.();
        })
        .catch((err) => {
          this.onerror?.(err);
        });
    }
    readAsDataURL(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          const b64 = Buffer.from(buf).toString('base64');
          this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
          this.onload?.();
          this.onloadend?.();
        })
        .catch((err) => {
          this.onerror?.(err);
        });
    }
  };
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'enemies');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');
const ASSET_LINT = path.join(ROOT, 'scripts', 'asset-lint.mjs');
const MAX_TRIS = 3500;
const SURF_TEX_SIZE = 512;
const OPTIC_TEX_SIZE = 128;

// ---------------------------------------------------------------------------
// 2-Material PBR Atlas Layout (grit_surface_atlas + grit_optic_atlas)
// ---------------------------------------------------------------------------
const cellBox = (col, row, cols, rows, mx = 0.03, my = 0.05) => [
  col / cols + mx,
  row / rows + my,
  (col + 1) / cols - mx,
  (row + 1) / rows - my,
];

const SUB_MATERIALS = {
  // Material 1: grit_surface_atlas (4 cols x 2 rows)
  charredIron: { mat: 'grit_surface_atlas', uvBox: cellBox(0, 0, 4, 2) },
  oxidizedRust: { mat: 'grit_surface_atlas', uvBox: cellBox(1, 0, 4, 2) },
  brutalistConcrete: { mat: 'grit_surface_atlas', uvBox: cellBox(2, 0, 4, 2) },
  rawRebar: { mat: 'grit_surface_atlas', uvBox: cellBox(3, 0, 4, 2) },
  conduitCable: { mat: 'grit_surface_atlas', uvBox: cellBox(0, 1, 4, 2) },
  weatheredTarp: { mat: 'grit_surface_atlas', uvBox: cellBox(1, 1, 4, 2) },
  scarredSteel: { mat: 'grit_surface_atlas', uvBox: cellBox(2, 1, 4, 2) },
  boneAsh: { mat: 'grit_surface_atlas', uvBox: cellBox(3, 1, 4, 2) },

  // Material 2: grit_optic_atlas (2 cols x 2 rows)
  dimCrimsonSlit: { mat: 'grit_optic_atlas', uvBox: cellBox(0, 0, 2, 2, 0.08, 0.08) },
  slagEmber: { mat: 'grit_optic_atlas', uvBox: cellBox(1, 0, 2, 2, 0.08, 0.08) },
  staticPinpoint: { mat: 'grit_optic_atlas', uvBox: cellBox(0, 1, 2, 2, 0.08, 0.08) },
  oilBlackLens: { mat: 'grit_optic_atlas', uvBox: cellBox(1, 1, 2, 2, 0.08, 0.08) },
};

// ---------------------------------------------------------------------------
// Deterministic Noise & Procedural Weathered Brutalist Atlas Generator
// ---------------------------------------------------------------------------
function hash2d(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function fbm2d(x, y, octaves = 3) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    const fx = x * freq;
    const fy = y * freq;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const a = hash2d(ix, iy);
    const b = hash2d(ix + 1, iy);
    const c = hash2d(ix, iy + 1);
    const d = hash2d(ix + 1, iy + 1);
    const v = (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
    sum += v * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));

async function buildGritAtlases() {
  const S = SURF_TEX_SIZE;
  const half = S / 2;
  const colW = S / 4;

  const surfBase = Buffer.alloc(S * S * 4);
  const surfMr = Buffer.alloc(S * S * 4);
  const heightField = new Float32Array(S * S);

  for (let y = 0; y < S; y++) {
    const row = y >= half ? 1 : 0;
    const ly = y % half;
    for (let x = 0; x < S; x++) {
      const col = Math.min(3, Math.floor(x / colW));
      const lx = x % colW;
      const idx = (y * S + x) * 4;

      const micro = hash2d(x, y) - 0.5;
      const blotch = fbm2d(x * 0.08, y * 0.08, 3);
      const fine = fbm2d(x * 0.24, y * 0.24, 2);

      let r = 40;
      let g = 42;
      let b = 45;
      let rough = 0.85;
      let metal = 0.2;
      let h = 0.5;

      if (row === 0 && col === 0) {
        // charredIron: pitted dark soot-caked iron with faint rust pits
        const pit = fine < 0.34 ? -0.35 : 0.0;
        const rustFleck = blotch > 0.66 ? (blotch - 0.66) * 2.4 : 0;
        r = 24 + blotch * 14 + rustFleck * 46 + micro * 8;
        g = 25 + blotch * 12 + rustFleck * 18 + micro * 7;
        b = 28 + blotch * 12 + rustFleck * 8 + micro * 7;
        rough = 0.78 + (1 - blotch) * 0.14 + (pit < 0 ? 0.08 : 0);
        metal = 0.58 - rustFleck * 0.3;
        h = 0.5 + pit + fine * 0.22;
      } else if (row === 0 && col === 1) {
        // oxidizedRust: heavy flaking iron oxide & scorched weld scale
        const flake = fine > 0.56 ? 0.28 : -0.15;
        r = 98 * (0.65 + blotch * 0.65) + micro * 14;
        g = 43 * (0.55 + blotch * 0.65) + micro * 8;
        b = 25 * (0.55 + blotch * 0.55) + micro * 6;
        rough = 0.8 + (1 - fine) * 0.14;
        metal = 0.26 + (flake > 0 ? 0.18 : 0);
        h = 0.5 + flake + blotch * 0.25;
      } else if (row === 0 && col === 2) {
        // brutalistConcrete: rain-stained raw concrete with aggregate & hairline crack
        const stain = blotch < 0.42 ? -18 : 0;
        const crack = Math.abs(Math.sin(lx * 0.07 + blotch * 3.5) + (ly / half - 0.5) * 1.1) < 0.045;
        const grit = micro * 18 + (fine - 0.5) * 22;
        r = 76 + stain + grit - (crack ? 26 : 0);
        g = 78 + stain + grit - (crack ? 26 : 0);
        b = 82 + stain + grit - (crack ? 25 : 0);
        rough = 0.88 + (crack ? 0.08 : (1 - fine) * 0.08);
        metal = 0.02;
        h = crack ? 0.12 : 0.5 + fine * 0.28 + micro * 0.12;
      } else if (row === 0 && col === 3) {
        // rawRebar: diagonal ribbed industrial rebar steel
        const ribPhase = Math.sin((lx + ly * 0.65) * 0.52);
        const rib = ribPhase > 0.35 ? 1 : 0;
        const rustCrevice = rib === 0 && blotch > 0.52 ? 1 : 0;
        r = 46 + rib * 24 + rustCrevice * 24 + micro * 6;
        g = 50 + rib * 25 + rustCrevice * 9 + micro * 6;
        b = 56 + rib * 27 + micro * 6;
        rough = rib ? 0.42 : 0.64;
        metal = rustCrevice ? 0.46 : 0.84;
        h = 0.45 + rib * 0.42 + micro * 0.06;
      } else if (row === 1 && col === 0) {
        // conduitCable: oil-stained ribbed rubber / flexible conduit
        const ridge = Math.sin(ly * 0.62);
        const sheen = ridge > 0.2 ? 8 : -5;
        r = 18 + sheen + blotch * 8 + micro * 4;
        g = 20 + sheen + blotch * 8 + micro * 4;
        b = 23 + sheen + blotch * 9 + micro * 4;
        rough = 0.58 + (ridge < 0 ? 0.2 : 0);
        metal = 0.14;
        h = 0.5 + ridge * 0.36;
      } else if (row === 1 && col === 1) {
        // weatheredTarp: grimy torn ash-olive industrial tarp with coarse weave
        const warp = lx % 4 < 2 ? 4 : -4;
        const weft = ly % 4 < 2 ? 4 : -4;
        const grime = blotch < 0.45 ? -22 : 0;
        r = 76 + grime + warp + weft + micro * 10;
        g = 77 + grime + warp + weft + micro * 10;
        b = 70 + grime + warp + weft + micro * 9;
        rough = 0.9 + (1 - fine) * 0.07;
        metal = 0.02;
        h = 0.5 + (warp + weft) * 0.03 + blotch * 0.2;
      } else if (row === 1 && col === 2) {
        // scarredSteel: scratched gunmetal & scorched weld edges
        const scratch = hash2d(Math.floor(lx / 10), ly) - 0.5;
        const burn = blotch < 0.32 ? -24 : 0;
        r = 62 + burn + scratch * 26 + micro * 6;
        g = 66 + burn + scratch * 26 + micro * 6;
        b = 73 + burn + scratch * 28 + micro * 6;
        rough = 0.42 + (burn < 0 ? 0.24 : 0) + (1 - fine) * 0.12;
        metal = burn < 0 ? 0.55 : 0.8;
        h = 0.5 + scratch * 0.24 + micro * 0.08;
      } else {
        // boneAsh: weathered monochrome chalk/wire highlight with soot dusting
        const soot = blotch < 0.4 ? -44 : 0;
        r = 166 + soot + (fine - 0.5) * 24 + micro * 10;
        g = 167 + soot + (fine - 0.5) * 24 + micro * 10;
        b = 164 + soot + (fine - 0.5) * 22 + micro * 10;
        rough = 0.82 + (1 - fine) * 0.1;
        metal = 0.08;
        h = 0.5 + fine * 0.2 + micro * 0.1;
      }

      surfBase[idx] = clampByte(r);
      surfBase[idx + 1] = clampByte(g);
      surfBase[idx + 2] = clampByte(b);
      surfBase[idx + 3] = 255;

      surfMr[idx] = 255;
      surfMr[idx + 1] = clampByte(Math.min(0.98, Math.max(0.18, rough)) * 255);
      surfMr[idx + 2] = clampByte(Math.min(0.95, Math.max(0.0, metal)) * 255);
      surfMr[idx + 3] = 255;

      heightField[y * S + x] = h;
    }
  }

  // Derive tangent-space OpenGL normal map from procedural heightfield
  const surfNormal = Buffer.alloc(S * S * 4);
  const strength = 2.6;
  for (let y = 0; y < S; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(S - 1, y + 1);
    for (let x = 0; x < S; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(S - 1, x + 1);
      const dx = (heightField[y * S + xp] - heightField[y * S + xm]) * strength;
      const dy = (heightField[yp * S + x] - heightField[ym * S + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * S + x) * 4;
      surfNormal[idx] = clampByte((nx * invLen * 0.5 + 0.5) * 255);
      surfNormal[idx + 1] = clampByte((ny * invLen * 0.5 + 0.5) * 255);
      surfNormal[idx + 2] = clampByte((nz * invLen * 0.5 + 0.5) * 255);
      surfNormal[idx + 3] = 255;
    }
  }

  // 2) grit_optic_atlas (2x2 quadrants: low-key smoldering crimson, ember, static pinpoint, smoked lens)
  const O = OPTIC_TEX_SIZE;
  const oHalf = O / 2;
  const optBase = Buffer.alloc(O * O * 4);
  const optMr = Buffer.alloc(O * O * 4);
  const optEm = Buffer.alloc(O * O * 4);

  for (let y = 0; y < O; y++) {
    const bottom = y >= oHalf;
    const qy = (y % oHalf) / oHalf;
    for (let x = 0; x < O; x++) {
      const right = x >= oHalf;
      const qx = (x % oHalf) / oHalf;
      const idx = (y * O + x) * 4;
      const grit = (hash2d(x, y) - 0.5) * 14;

      let base = [20, 8, 10];
      let em = [0, 0, 0];
      let rough = 0.35;
      let metal = 0.15;

      if (!right && !bottom) {
        // TL: dimCrimsonSlit (recessed dark casing + focused narrow crimson filament core)
        const slit = Math.exp(-((qy - 0.5) ** 2) / 0.045) * (qx > 0.1 && qx < 0.9 ? 1 : 0.35);
        base = [30 + slit * 150, 8 + slit * 12, 12 + slit * 22];
        em = [slit * 245, slit * 24, slit * 44];
        rough = 0.28;
        metal = 0.12;
      } else if (right && !bottom) {
        // TR: slagEmber (smoldering furnace orange/crimson under soot crust)
        const noise = fbm2d(x * 0.22, y * 0.22, 2);
        const hot = Math.max(0, (noise - 0.28) * 1.4);
        base = [42 + hot * 160, 18 + hot * 56, 12 + hot * 14];
        em = [hot * 220, hot * 72, hot * 14];
        rough = 0.62;
        metal = 0.14;
      } else if (!right && bottom) {
        // BL: staticPinpoint (muted cold cathode white-grey spark)
        const dx = qx - 0.5;
        const dy = qy - 0.5;
        const core = Math.exp(-(dx * dx + dy * dy) / 0.09);
        base = [45 + core * 160, 48 + core * 165, 52 + core * 170];
        em = [core * 185, core * 195, core * 205];
        rough = 0.26;
        metal = 0.18;
      } else {
        // BR: oilBlackLens (smoked obsidian glass housing)
        base = [10 + grit * 0.3, 11 + grit * 0.3, 13 + grit * 0.3];
        em = [6, 2, 3];
        rough = 0.14;
        metal = 0.28;
      }

      optBase[idx] = clampByte(base[0]);
      optBase[idx + 1] = clampByte(base[1]);
      optBase[idx + 2] = clampByte(base[2]);
      optBase[idx + 3] = 255;

      optMr[idx] = 255;
      optMr[idx + 1] = clampByte(rough * 255);
      optMr[idx + 2] = clampByte(metal * 255);
      optMr[idx + 3] = 255;

      optEm[idx] = clampByte(em[0]);
      optEm[idx + 1] = clampByte(em[1]);
      optEm[idx + 2] = clampByte(em[2]);
      optEm[idx + 3] = 255;
    }
  }

  const mkPng = (buf, size) =>
    sharp(buf, { raw: { width: size, height: size, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toBuffer();

  return {
    grit_surface_atlas: {
      baseColorPng: await mkPng(surfBase, S),
      mrPng: await mkPng(surfMr, S),
      normalPng: await mkPng(surfNormal, S),
    },
    grit_optic_atlas: {
      baseColorPng: await mkPng(optBase, O),
      mrPng: await mkPng(optMr, O),
      emissivePng: await mkPng(optEm, O),
    },
  };
}

// ---------------------------------------------------------------------------
// Deterministic Geometry Builder (UV-mapped to 2-material PBR atlas)
// ---------------------------------------------------------------------------
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();

function composeTransform(xform) {
  const p = xform?.p ?? [0, 0, 0];
  const r = xform?.r ?? [0, 0, 0];
  const s = xform?.s ?? [1, 1, 1];
  _pos.set(p[0], p[1], p[2]);
  _euler.set(r[0], r[1], r[2]);
  _quat.setFromEuler(_euler);
  _scale.set(s[0], s[1], s[2]);
  return _mat4.compose(_pos, _quat, _scale);
}

function normalizeGeo(raw, uvBox) {
  const g = raw.index ? raw.toNonIndexed() : raw;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2).fill(0.5), 2));
  }
  const [u0, v0, u1, v1] = uvBox;
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = Math.min(1, Math.max(0, uv.getX(i)));
    const v = Math.min(1, Math.max(0, uv.getY(i)));
    uv.setXY(i, u0 + u * (u1 - u0), v0 + v * (v1 - v0));
  }
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') {
      g.deleteAttribute(name);
    }
  }
  return g;
}

class GritEnemyForge {
  constructor(id) {
    this.id = id;
    /** @type {Map<string, { part: string, mat: string, geos: THREE.BufferGeometry[] }>} */
    this.buckets = new Map();
  }

  add(part, subMatKey, rawGeo, xform) {
    const spec = SUB_MATERIALS[subMatKey];
    if (!spec) throw new Error(`Unknown sub-material key: ${subMatKey}`);

    const g = normalizeGeo(rawGeo, spec.uvBox);
    if (xform) {
      g.applyMatrix4(composeTransform(xform));
      const s = xform.s ?? [1, 1, 1];
      if (s[0] * s[1] * s[2] < 0) {
        const pos = g.attributes.position;
        const nor = g.attributes.normal;
        const uv = g.attributes.uv;
        for (let i = 0; i < pos.count; i += 3) {
          for (const attr of [pos, nor, uv]) {
            for (let k = 0; k < attr.itemSize; k++) {
              const a = attr.array[(i + 1) * attr.itemSize + k];
              attr.array[(i + 1) * attr.itemSize + k] = attr.array[(i + 2) * attr.itemSize + k];
              attr.array[(i + 2) * attr.itemSize + k] = a;
            }
          }
        }
        g.computeVertexNormals();
      }
    }
    if (g !== rawGeo) rawGeo.dispose();

    const key = `${part}::${spec.mat}`;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { part, mat: spec.mat, geos: [] };
      this.buckets.set(key, bucket);
    }
    bucket.geos.push(g);
    return this;
  }

  box(part, mat, w, h, d, xform) {
    return this.add(part, mat, new THREE.BoxGeometry(w, h, d), xform);
  }

  chamferBox(part, mat, w, h, d, bevel = 0.014, xform) {
    const bw = Math.max(0.002, w / 2 - bevel);
    const bh = Math.max(0.002, h / 2 - bevel);
    const bd = Math.max(0.002, d - bevel * 2);
    const shape = new THREE.Shape([
      new THREE.Vector2(-bw, -bh),
      new THREE.Vector2(bw, -bh),
      new THREE.Vector2(bw, bh),
      new THREE.Vector2(-bw, bh),
    ]);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: bd,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 1,
    });
    g.translate(0, 0, -bd / 2);
    return this.add(part, mat, g, xform);
  }

  cyl(part, mat, rTop, rBot, h, seg = 8, xform) {
    return this.add(part, mat, new THREE.CylinderGeometry(rTop, rBot, h, seg, 1), xform);
  }

  cone(part, mat, r, h, seg = 8, xform) {
    return this.add(part, mat, new THREE.ConeGeometry(r, h, seg, 1), xform);
  }

  icosahedron(part, mat, r, detail = 0, xform) {
    return this.add(part, mat, new THREE.IcosahedronGeometry(r, detail), xform);
  }

  extrude(part, mat, pts, depth, bevel = 0, xform) {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 2,
    });
    g.translate(0, 0, -depth / 2);
    return this.add(part, mat, g, xform);
  }

  tube(part, mat, pts, radius, tubularSeg = 10, radialSeg = 4, closed = false, xform) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return this.add(part, mat, new THREE.TubeGeometry(curve, tubularSeg, radius, radialSeg, closed), xform);
  }

  strut(part, mat, a, b, r, seg = 5) {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const len = dir.length();
    if (len < 1e-5) return this;
    const mid = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const g = new THREE.CylinderGeometry(r, r, len, seg, 1);
    g.applyQuaternion(q);
    g.translate(mid.x, mid.y, mid.z);
    return this.add(part, mat, g);
  }

  /** Solid thin parametric sheet (outer + inner + stitched rim) for tattered tarps & plates. */
  thickSheet(part, mat, cols, rows, at, thick = 0.012, xform) {
    const P = [];
    const UV = [];
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const v = r / rows;
        const [x, y, z] = at(u, v);
        P.push(new THREE.Vector3(x, y, z));
        UV.push([u, v]);
      }
    }
    const W = cols + 1;
    const nrm = [];
    const du = new THREE.Vector3();
    const dv = new THREE.Vector3();
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const c0 = Math.max(0, c - 1);
        const c1 = Math.min(cols, c + 1);
        const r0 = Math.max(0, r - 1);
        const r1 = Math.min(rows, r + 1);
        du.subVectors(P[r * W + c1], P[r * W + c0]);
        dv.subVectors(P[r1 * W + c], P[r0 * W + c]);
        const n = new THREE.Vector3().crossVectors(du, dv);
        if (n.lengthSq() < 1e-10) n.set(0, 0, 1);
        else n.normalize();
        nrm.push(n);
      }
    }
    const pos = [];
    const uvs = [];
    const innerOffset = P.length;
    for (let i = 0; i < P.length; i++) {
      pos.push(P[i].x, P[i].y, P[i].z);
      uvs.push(UV[i][0], UV[i][1]);
    }
    for (let i = 0; i < P.length; i++) {
      pos.push(P[i].x - nrm[i].x * thick, P[i].y - nrm[i].y * thick, P[i].z - nrm[i].z * thick);
      uvs.push(UV[i][0], UV[i][1]);
    }
    const idx = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * W + c;
        const b = a + 1;
        const d = a + W;
        const e = d + 1;
        idx.push(a, b, d, b, e, d);
        const ia = innerOffset + a;
        const ib = innerOffset + b;
        const id = innerOffset + d;
        const ie = innerOffset + e;
        idx.push(ia, id, ib, ib, id, ie);
      }
    }
    const loop = [];
    for (let c = 0; c <= cols; c++) loop.push(c);
    for (let r = 1; r <= rows; r++) loop.push(r * W + cols);
    for (let c = cols - 1; c >= 0; c--) loop.push(rows * W + c);
    for (let r = rows - 1; r >= 1; r--) loop.push(r * W);
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i];
      const b = loop[(i + 1) % loop.length];
      const ia = innerOffset + a;
      const ib = innerOffset + b;
      idx.push(a, ia, b, b, ia, ib);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return this.add(part, mat, g, xform);
  }

  /** Center X/Z at 0 and place lowest vertex at y = 0. */
  groundCenter() {
    const box = new THREE.Box3();
    for (const bucket of this.buckets.values()) {
      for (const g of bucket.geos) {
        g.computeBoundingBox();
        if (g.boundingBox) box.union(g.boundingBox);
      }
    }
    if (box.isEmpty()) return;
    const center = new THREE.Vector3();
    box.getCenter(center);
    const dx = -center.x;
    const dy = -box.min.y;
    const dz = -center.z;
    for (const bucket of this.buckets.values()) {
      for (const g of bucket.geos) {
        g.translate(dx, dy, dz);
      }
    }
  }

  buildScene() {
    const scene = new THREE.Scene();
    scene.name = this.id;
    const root = new THREE.Group();
    root.name = this.id;
    scene.add(root);

    const usedMats = new Set();
    for (const b of this.buckets.values()) usedMats.add(b.mat);

    const matDefs = {
      grit_surface_atlas: new THREE.MeshStandardMaterial({
        name: 'grit_surface_atlas',
        color: 0xffffff,
        roughness: 1.0,
        metalness: 1.0,
      }),
      grit_optic_atlas: new THREE.MeshStandardMaterial({
        name: 'grit_optic_atlas',
        color: 0xffffff,
        roughness: 1.0,
        metalness: 1.0,
        emissive: 0xffffff,
        emissiveIntensity: 1.65,
      }),
    };

    let totalTris = 0;
    const partCounts = new Map();
    for (const { part, mat, geos } of this.buckets.values()) {
      const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (geos.length > 1) for (const g of geos) g.dispose();
      totalTris += Math.round(geo.attributes.position.count / 3);
      const idx = partCounts.get(part) ?? 0;
      partCounts.set(part, idx + 1);
      const mesh = new THREE.Mesh(geo, matDefs[mat]);
      mesh.name = idx === 0 ? part : `${part}_${mat}`;
      root.add(mesh);
    }

    for (const [key, m] of Object.entries(matDefs)) {
      if (!usedMats.has(key)) m.dispose();
    }

    return { scene, totalTris, matCount: usedMats.size };
  }
}

// ---------------------------------------------------------------------------
// 1. grit_slag_crawler — Low-slung corroded iron swarm crawler
// ---------------------------------------------------------------------------
function buildGritSlagCrawler() {
  const f = new GritEnemyForge('grit_slag_crawler');

  // Charred low-slung underbelly & central motor block
  f.chamferBox('chassis_core', 'charredIron', 0.44, 0.18, 0.68, 0.02, {
    p: [0, 0.24, -0.02],
    r: [0.06, 0, 0],
  });
  // Recessed furnace intake & dim crimson optic slit under forward brow (+Z)
  f.box('optic_housing', 'charredIron', 0.26, 0.08, 0.1, { p: [0, 0.26, 0.32] });
  f.box('optic_slit', 'dimCrimsonSlit', 0.18, 0.028, 0.04, { p: [0, 0.255, 0.36] });

  // 3 overlapping battered corroded-iron dorsal carapace plates + weld seam ribs
  const plates = [
    { w: 0.46, h: 0.07, d: 0.28, p: [0, 0.36, 0.2], r: [0.22, 0.02, -0.03], mat: 'charredIron' },
    { w: 0.56, h: 0.08, d: 0.3, p: [0, 0.4, -0.04], r: [0.06, -0.03, 0.02], mat: 'oxidizedRust' },
    { w: 0.48, h: 0.09, d: 0.26, p: [0, 0.35, -0.26], r: [-0.22, 0.02, -0.02], mat: 'charredIron' },
  ];
  for (const pl of plates) {
    f.chamferBox('dorsal_plates', pl.mat, pl.w, pl.h, pl.d, 0.014, { p: pl.p, r: pl.r });
    f.box('weld_seams', 'oxidizedRust', pl.w * 0.85, 0.022, 0.025, {
      p: [pl.p[0], pl.p[1] + 0.045, pl.p[2]],
      r: pl.r,
    });
  }

  // Exposed rear slag furnace vents + angled twin soot smokestacks
  f.chamferBox('furnace_box', 'scarredSteel', 0.32, 0.16, 0.2, 0.015, { p: [0, 0.28, -0.4] });
  f.box('slag_vent', 'slagEmber', 0.2, 0.065, 0.04, { p: [0, 0.27, -0.49] });
  for (const s of [-1, 1]) {
    f.cyl('exhaust_stacks', 'charredIron', 0.036, 0.048, 0.24, 7, {
      p: [s * 0.11, 0.44, -0.38],
      r: [-0.42, 0, -s * 0.16],
    });
  }

  // Asymmetric Industrial Mandibles (+Z front):
  // Left (-X): heavy notched hydraulic shear jaw
  f.cyl('mandible_pivots', 'oxidizedRust', 0.06, 0.06, 0.11, 8, { p: [-0.2, 0.23, 0.28] });
  f.extrude(
    'left_shear_mandible',
    'scarredSteel',
    [
      [0, -0.04],
      [0.08, -0.02],
      [0.12, 0.16],
      [0.06, 0.32],
      [-0.04, 0.38],
      [-0.06, 0.28],
      [0.01, 0.21],
      [-0.05, 0.15],
      [0.0, 0.07],
    ],
    0.055,
    0.006,
    { p: [-0.2, 0.22, 0.3], r: [Math.PI / 2 + 0.08, 0, 0.28] },
  );
  f.box('left_weld_patch', 'oxidizedRust', 0.08, 0.068, 0.12, {
    p: [-0.19, 0.22, 0.4],
    r: [0.06, -0.24, 0],
  });

  // Right (+X): longer hooked rebar-braced slag-breaker pincer
  f.cyl('mandible_pivots', 'oxidizedRust', 0.068, 0.068, 0.12, 8, { p: [0.22, 0.24, 0.27] });
  f.extrude(
    'right_hook_mandible',
    'charredIron',
    [
      [0, -0.04],
      [0.09, 0.02],
      [0.11, 0.24],
      [0.02, 0.46],
      [-0.09, 0.5],
      [-0.03, 0.41],
      [0.04, 0.24],
      [-0.02, 0.08],
    ],
    0.048,
    0.005,
    { p: [0.22, 0.24, 0.28], r: [Math.PI / 2 - 0.04, 0, -0.18] },
  );
  f.strut('right_mandible_rebar', 'rawRebar', [0.26, 0.3, 0.22], [0.22, 0.25, 0.56], 0.016, 5);
  f.cone('right_mandible_tip', 'oxidizedRust', 0.026, 0.1, 6, {
    p: [0.09, 0.26, 0.72],
    r: [Math.PI / 2, 0, 0.5],
  });

  // Twin braided hydraulic conduit hoses feeding the mandibles
  for (const s of [-1, 1]) {
    f.tube(
      'mandible_conduits',
      'conduitCable',
      [
        [s * 0.16, 0.33, 0.04],
        [s * 0.3, 0.3, 0.16],
        [s * 0.23, 0.24, 0.28],
      ],
      0.022,
      8,
      4,
    );
  }

  // 6 Splayed articulated corroded-iron crawler legs (grounded at y = 0)
  const legConfigs = [
    { x0: 0.2, z0: 0.16, kx: 0.44, ky: 0.32, kz: 0.32, fx: 0.52, fz: 0.38 },
    { x0: 0.23, z0: -0.02, kx: 0.48, ky: 0.33, kz: -0.02, fx: 0.56, fz: -0.04 },
    { x0: 0.2, z0: -0.22, kx: 0.42, ky: 0.3, kz: -0.36, fx: 0.48, fz: -0.46 },
  ];
  for (const s of [-1, 1]) {
    for (const lg of legConfigs) {
      const hip = [s * lg.x0, 0.24, lg.z0];
      const knee = [s * lg.kx, lg.ky, lg.kz];
      const foot = [s * lg.fx, 0.015, lg.fz];
      f.strut('crawler_femurs', 'rawRebar', hip, knee, 0.026, 5);
      f.icosahedron('crawler_knuckles', 'oxidizedRust', 0.044, 0, { p: knee });
      f.strut('crawler_tibia', 'charredIron', knee, foot, 0.022, 5);
      f.cone('crawler_feet', 'scarredSteel', 0.032, 0.06, 5, {
        p: [foot[0], 0.03, foot[2]],
        r: [Math.PI, 0, 0],
      });
    }
  }

  return f;
}

// ---------------------------------------------------------------------------
// 2. grit_conduit_stalker — Gaunt wire-and-rebar stalker + exposed conduit spine
// ---------------------------------------------------------------------------
function buildGritConduitStalker() {
  const f = new GritEnemyForge('grit_conduit_stalker');

  // Gaunt splayed steel-spike feet (y = 0) & dual-rod rebar digitigrade legs
  for (const s of [-1, 1]) {
    const zShift = s > 0 ? 0.1 : -0.08;
    const fx = s * 0.2;
    f.chamferBox('stalker_feet', 'charredIron', 0.11, 0.055, 0.24, 0.008, {
      p: [fx, 0.028, zShift + 0.05],
    });
    f.cone('heel_spurs', 'rawRebar', 0.022, 0.14, 5, {
      p: [fx, 0.08, zShift - 0.1],
      r: [-1.1, 0, 0],
    });

    // Dual-rod rebar shins & thighs with rusted clamp knees
    const ankle = [fx, 0.06, zShift];
    const knee = [fx * 1.05, 0.48, zShift + 0.12];
    const hip = [s * 0.14, 0.94, -0.02];
    for (const off of [-0.024, 0.024]) {
      f.strut(
        'shin_rebar',
        'rawRebar',
        [ankle[0] + off, ankle[1], ankle[2]],
        [knee[0] + off, knee[1], knee[2]],
        0.016,
        5,
      );
      f.strut(
        'thigh_rebar',
        'rawRebar',
        [knee[0] + off, knee[1], knee[2]],
        [hip[0] + off, hip[1], hip[2]],
        0.018,
        5,
      );
    }
    f.cyl('knee_clamps', 'oxidizedRust', 0.048, 0.048, 0.11, 7, {
      p: knee,
      r: [0, 0, Math.PI / 2],
    });
    f.tube(
      'leg_wires',
      'conduitCable',
      [
        [hip[0], hip[1] - 0.08, hip[2] - 0.03],
        [knee[0] + s * 0.04, knee[1], knee[2] - 0.04],
        [ankle[0], ankle[1] + 0.1, ankle[2] + 0.02],
      ],
      0.014,
      8,
      4,
    );
  }

  // Narrow welded pelvis frame
  f.chamferBox('pelvis_frame', 'charredIron', 0.3, 0.12, 0.18, 0.014, { p: [0, 0.98, -0.02] });

  // Exposed Conduit Spine: 3 thick snaking rubber conduits + oxidized clamp vertebrae
  const spineCenter = [
    [0, 1.02, -0.06],
    [0, 1.24, -0.14],
    [0, 1.48, -0.1],
    [0, 1.7, 0.04],
    [0, 1.82, 0.12],
  ];
  for (const sx of [-0.038, 0, 0.038]) {
    f.tube(
      'conduit_spine',
      'conduitCable',
      spineCenter.map(([x, y, z], i) => [x + sx * (1 + (i % 2) * 0.25), y, z - Math.abs(sx) * 0.4]),
      0.024,
      10,
      5,
    );
  }
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const vy = 1.08 + t * 0.62;
    const vz = -0.08 - Math.sin(t * Math.PI) * 0.07 + t * 0.1;
    f.box('vertebrae_clamps', 'oxidizedRust', 0.14, 0.036, 0.075, {
      p: [0, vy, vz],
      r: [0.35 - t * 0.6, 0, 0],
    });
  }

  // Hollow gaunt rebar ribcage + sunken dark core
  f.cyl('chest_core', 'charredIron', 0.085, 0.07, 0.36, 7, { p: [0, 1.38, 0.02], r: [0.24, 0, 0] });
  for (let r = 0; r < 4; r++) {
    const ry = 1.22 + r * 0.1;
    const rz = 0.04 + r * 0.02;
    const span = 0.13 + r * 0.022;
    for (const s of [-1, 1]) {
      f.tube(
        'rib_rebar',
        'rawRebar',
        [
          [s * 0.04, ry + 0.03, rz - 0.12],
          [s * span, ry, rz],
          [s * 0.05, ry - 0.03, rz + 0.12],
        ],
        0.013,
        7,
        4,
      );
    }
  }

  // Asymmetric scavenged shoulder plates & rebar collar rack
  f.chamferBox('shoulder_left', 'oxidizedRust', 0.22, 0.08, 0.22, 0.012, {
    p: [-0.24, 1.6, 0.04],
    r: [0.18, 0.12, 0.32],
  });
  f.chamferBox('shoulder_right', 'scarredSteel', 0.18, 0.07, 0.18, 0.01, {
    p: [0.23, 1.62, 0.06],
    r: [0.24, -0.15, -0.25],
  });
  f.strut('shoulder_rack', 'rawRebar', [0.18, 1.62, 0.02], [0.3, 1.84, -0.06], 0.014, 5);
  f.strut('shoulder_rack', 'rawRebar', [-0.18, 1.6, 0.0], [-0.26, 1.79, -0.08], 0.012, 5);

  // Gaunt skeletal rebar arms with multi-prong claws
  for (const s of [-1, 1]) {
    const sh = [s * 0.24, 1.56, 0.04];
    const el = [s * 0.32, 1.18, -0.04];
    const wr = [s * 0.26, 0.78, 0.2];
    f.strut('arm_rebar', 'rawRebar', sh, el, 0.018, 5);
    f.icosahedron('elbow_joints', 'oxidizedRust', 0.036, 0, { p: el });
    f.strut('arm_rebar', 'scarredSteel', el, wr, 0.015, 5);
    f.tube('arm_wires', 'conduitCable', [sh, [s * 0.34, 1.24, 0.04], wr], 0.011, 7, 4);
    for (const c of [-1, 0, 1]) {
      f.cone('claw_prongs', 'rawRebar', 0.012, 0.2, 4, {
        p: [wr[0] + c * 0.028, wr[1] - 0.1, wr[2] + 0.06],
        r: [Math.PI - 0.45, 0, c * 0.12],
      });
    }
  }

  // Elongated welded iron cowl-head + dim crimson optical slit (+Z)
  const hx = 0;
  const hy = 1.82;
  const hz = 0.18;
  f.chamferBox('head_cowl', 'charredIron', 0.18, 0.22, 0.26, 0.016, {
    p: [hx, hy, hz],
    r: [0.22, 0, 0.05],
  });
  f.box('head_brow', 'scarredSteel', 0.2, 0.055, 0.18, {
    p: [hx, hy + 0.06, hz + 0.06],
    r: [0.18, 0, 0.05],
  });
  f.box('optic_slit', 'dimCrimsonSlit', 0.15, 0.026, 0.04, {
    p: [hx, hy + 0.01, hz + 0.13],
    r: [0.2, 0, 0.05],
  });
  // Protruding head rebar pins & bent wire loop
  f.strut('head_pins', 'rawRebar', [-0.06, hy + 0.08, hz - 0.02], [-0.14, hy + 0.22, hz - 0.1], 0.009, 4);
  f.strut('head_pins', 'rawRebar', [0.05, hy + 0.09, hz], [0.1, hy + 0.24, hz - 0.06], 0.009, 4);

  return f;
}

// ---------------------------------------------------------------------------
// 3. grit_rebar_juggernaut — Heavy brutalist concrete-and-steel slab bruiser
// ---------------------------------------------------------------------------
function buildGritRebarJuggernaut() {
  const f = new GritEnemyForge('grit_rebar_juggernaut');

  // Heavy brutalist concrete boots + oxidized steel toe rams (y = 0)
  for (const s of [-1, 1]) {
    const lx = s * 0.32;
    f.chamferBox('concrete_boots', 'brutalistConcrete', 0.26, 0.14, 0.36, 0.016, { p: [lx, 0.07, 0.04] });
    f.box('boot_toe_plates', 'oxidizedRust', 0.28, 0.08, 0.12, { p: [lx, 0.045, 0.19] });

    // Concrete pillar shins with exposed rebar rods
    f.chamferBox('shin_slabs', 'brutalistConcrete', 0.22, 0.48, 0.24, 0.016, {
      p: [lx, 0.38, -0.02],
      r: [-0.08, 0, 0],
    });
    for (const rx of [-0.08, 0.08]) {
      f.strut('shin_rebar', 'rawRebar', [lx + rx, 0.14, 0.09], [lx + rx, 0.62, 0.06], 0.016, 5);
    }

    // Welded steel knee armor & massive concrete thigh blocks
    f.chamferBox('knee_plates', 'scarredSteel', 0.25, 0.16, 0.14, 0.015, { p: [lx, 0.66, 0.08] });
    f.chamferBox('thigh_slabs', 'brutalistConcrete', 0.26, 0.42, 0.28, 0.02, {
      p: [lx, 0.9, 0.02],
      r: [0.1, 0, 0],
    });
  }

  // Heavy welded steel pelvis + brutalist concrete chest monolith
  f.chamferBox('pelvis_block', 'scarredSteel', 0.72, 0.24, 0.44, 0.025, { p: [0, 1.14, 0] });
  // Left & Right thick concrete chest slabs flanking an exposed rebar cage core
  f.chamferBox('chest_slab_left', 'brutalistConcrete', 0.34, 0.62, 0.56, 0.024, {
    p: [-0.28, 1.54, 0.02],
    r: [0.06, 0.08, -0.04],
  });
  f.chamferBox('chest_slab_right', 'brutalistConcrete', 0.36, 0.64, 0.58, 0.024, {
    p: [0.29, 1.56, 0.03],
    r: [0.08, -0.06, 0.04],
  });
  f.chamferBox('back_slab', 'brutalistConcrete', 0.78, 0.66, 0.24, 0.024, {
    p: [0, 1.56, -0.22],
    r: [0.08, 0, 0],
  });

  // Recessed charred core & exposed interlocking Rebar Cage across center chest
  f.box('torso_inner_core', 'charredIron', 0.28, 0.48, 0.34, { p: [0, 1.52, -0.02] });
  for (let i = -2; i <= 2; i++) {
    f.strut('cage_vertical', 'rawRebar', [i * 0.048, 1.24, 0.24], [i * 0.048, 1.84, 0.27], 0.014, 5);
  }
  for (let j = 0; j < 4; j++) {
    const cy = 1.32 + j * 0.14;
    f.strut(
      'cage_horizontal',
      'rawRebar',
      [-0.16, cy, 0.25],
      [0.16, cy + (j % 2 === 0 ? 0.02 : -0.02), 0.26],
      0.013,
      5,
    );
  }

  // Oxidized weld plates bolted across concrete slabs
  f.box('weld_plate_chest', 'oxidizedRust', 0.32, 0.22, 0.05, {
    p: [0.28, 1.48, 0.31],
    r: [0.06, -0.06, 0.08],
  });
  f.box('weld_plate_flank', 'oxidizedRust', 0.06, 0.34, 0.36, {
    p: [-0.46, 1.52, 0.02],
    r: [0, 0, -0.06],
  });
  f.box('weld_seam_bars', 'scarredSteel', 0.44, 0.045, 0.06, {
    p: [-0.24, 1.72, 0.29],
    r: [0, 0.08, -0.14],
  });

  // Massive hunched concrete pauldrons with broken exposed rebar spikes jutting out
  for (const s of [-1, 1]) {
    const px = s * 0.56;
    const py = 1.84;
    f.chamferBox('shoulder_slabs', 'brutalistConcrete', 0.36, 0.28, 0.46, 0.024, {
      p: [px, py, 0.02],
      r: [0.1, 0, -s * 0.22],
    });
    f.box('pauldron_weld_cap', 'oxidizedRust', 0.24, 0.06, 0.34, {
      p: [px + s * 0.08, py + 0.12, 0.04],
      r: [0.1, 0, -s * 0.22],
    });
    // Irregular bent rebar rods protruding from top of spalled concrete shoulders
    f.strut(
      'shoulder_rebar',
      'rawRebar',
      [px - s * 0.06, py + 0.1, -0.08],
      [px - s * 0.02, py + 0.34, -0.12],
      0.015,
      5,
    );
    f.strut(
      'shoulder_rebar',
      'rawRebar',
      [px + s * 0.02, py + 0.11, 0.08],
      [px + s * 0.1, py + 0.32, 0.06],
      0.014,
      5,
    );
    f.strut(
      'shoulder_rebar',
      'rawRebar',
      [px + s * 0.08, py + 0.08, -0.02],
      [px + s * 0.2, py + 0.24, -0.06],
      0.013,
      5,
    );
  }

  // Asymmetric heavy industrial arms:
  // Right (+X): gigantic concrete & rebar pile-driver ram fist
  f.cyl('right_upper_arm', 'scarredSteel', 0.11, 0.1, 0.38, 8, {
    p: [0.64, 1.48, 0.04],
    r: [0.12, 0, -0.14],
  });
  f.chamferBox('right_ram_fist', 'brutalistConcrete', 0.32, 0.48, 0.34, 0.02, {
    p: [0.68, 1.04, 0.14],
    r: [-0.24, 0, -0.08],
  });
  f.box('right_ram_plate', 'oxidizedRust', 0.34, 0.12, 0.36, {
    p: [0.69, 0.84, 0.19],
    r: [-0.24, 0, -0.08],
  });
  f.box('right_ram_bands', 'rawRebar', 0.35, 0.045, 0.36, {
    p: [0.68, 1.08, 0.13],
    r: [-0.24, 0, -0.08],
  });

  // Left (-X): heavy welded steel clamp forearm + hydraulic conduit loop
  f.cyl('left_upper_arm', 'scarredSteel', 0.1, 0.095, 0.36, 8, {
    p: [-0.62, 1.46, 0.04],
    r: [0.15, 0, 0.14],
  });
  f.chamferBox('left_forearm', 'scarredSteel', 0.24, 0.42, 0.24, 0.018, {
    p: [-0.64, 1.08, 0.14],
    r: [-0.32, 0, 0.06],
  });
  f.box('left_weld_guard', 'oxidizedRust', 0.1, 0.34, 0.26, {
    p: [-0.74, 1.08, 0.14],
    r: [-0.32, 0, 0.06],
  });
  f.tube(
    'left_arm_conduit',
    'conduitCable',
    [
      [-0.44, 1.66, -0.14],
      [-0.7, 1.54, -0.12],
      [-0.7, 1.22, 0.04],
    ],
    0.026,
    8,
    5,
  );

  // Deep-set brutalist concrete pillbox bunker head + dim ember firing slit
  f.chamferBox('bunker_head', 'brutalistConcrete', 0.34, 0.26, 0.32, 0.02, {
    p: [0, 1.92, 0.08],
    r: [0.1, 0, 0],
  });
  f.box('bunker_brow', 'oxidizedRust', 0.36, 0.065, 0.24, {
    p: [0, 2.01, 0.15],
    r: [0.12, 0, 0],
  });
  f.box('bunker_slit', 'slagEmber', 0.22, 0.03, 0.04, {
    p: [0, 1.92, 0.24],
    r: [0.1, 0, 0],
  });

  return f;
}

// ---------------------------------------------------------------------------
// 4. grit_static_wraith — Fractured monochrome wire-frame & weathered tarp phantom
// ---------------------------------------------------------------------------
function buildGritStaticWraith() {
  const f = new GritEnemyForge('grit_static_wraith');

  // Dark soot inner core silhouette so wire-frame + tarp read crisply over any floor
  f.icosahedron('soot_head_core', 'charredIron', 0.12, 0, { p: [0, 1.72, 0.06], s: [0.85, 1.15, 0.9] });
  f.chamferBox('soot_chest_core', 'charredIron', 0.26, 0.44, 0.16, 0.02, { p: [0, 1.28, 0.01] });

  // Faint monochrome cathode static pinpoints inside the head cage
  for (const s of [-1, 1]) {
    f.box('static_eyes', 'staticPinpoint', 0.032, 0.022, 0.022, {
      p: [s * 0.048, 1.73, 0.155],
      r: [0, 0, s * 0.15],
    });
  }
  f.box('static_chest_node', 'staticPinpoint', 0.028, 0.045, 0.024, { p: [0.02, 1.32, 0.095] });

  // Fractured Monochrome Wire-Frame Skeleton (boneAsh & scarredSteel angular loops)
  const wireLoops = [
    // Jagged fractured cranium wireframe cage
    {
      mat: 'boneAsh',
      r: 0.01,
      pts: [
        [-0.14, 1.62, 0.12],
        [-0.18, 1.84, 0.02],
        [0.02, 1.96, -0.05],
        [0.18, 1.82, 0.06],
        [0.11, 1.6, 0.14],
      ],
      closed: true,
    },
    {
      mat: 'scarredSteel',
      r: 0.009,
      pts: [
        [-0.16, 1.76, -0.06],
        [-0.03, 1.94, 0.12],
        [0.15, 1.86, 0.08],
        [0.12, 1.66, -0.11],
      ],
      closed: true,
    },
    // Off-kilter fractured halo / telemetry antenna frame above head
    {
      mat: 'boneAsh',
      r: 0.0085,
      pts: [
        [-0.24, 1.86, -0.06],
        [-0.08, 2.04, 0.06],
        [0.22, 1.98, -0.04],
        [0.12, 1.78, -0.14],
      ],
      closed: true,
    },
    // Asymmetrical collar & ribcage wire-frame
    {
      mat: 'boneAsh',
      r: 0.011,
      pts: [
        [-0.38, 1.5, 0.04],
        [-0.12, 1.58, 0.14],
        [0.36, 1.54, 0.02],
        [0.22, 1.24, -0.12],
        [-0.2, 1.2, 0.13],
      ],
      closed: true,
    },
    {
      mat: 'scarredSteel',
      r: 0.01,
      pts: [
        [-0.28, 1.38, -0.1],
        [0.24, 1.4, 0.14],
        [0.18, 1.02, 0.12],
        [-0.18, 0.98, -0.1],
      ],
      closed: true,
    },
  ];

  // Spindly fractured wire-frame arms & lower anchor wire-tails descending to y = 0
  for (const s of [-1, 1]) {
    wireLoops.push({
      mat: 'boneAsh',
      r: 0.009,
      pts: [
        [s * 0.3, 1.5, 0.04],
        [s * 0.44, 1.26, 0.12],
        [s * 0.34, 1.04, 0.04],
        [s * 0.42, 0.78, 0.24],
        [s * 0.36, 0.62, 0.32],
      ],
      closed: false,
    });
    // Skeletal finger wire prongs
    for (const fOff of [-0.03, 0.03]) {
      f.strut('wire_fingers', 'boneAsh', [s * 0.36, 0.62, 0.32], [s * 0.36 + fOff, 0.48, 0.38], 0.007, 4);
    }
    // Lower wire-frame rib tails anchoring down to ground y = 0
    wireLoops.push({
      mat: 'scarredSteel',
      r: 0.0095,
      pts: [
        [s * 0.14, 1.04, 0.04],
        [s * 0.22, 0.68, -0.06],
        [s * 0.12, 0.34, 0.08],
        [s * 0.18, 0.01, -0.04],
      ],
      closed: false,
    });
  }

  for (const loop of wireLoops) {
    f.tube('wire_frame', loop.mat, loop.pts, loop.r, 10, 4, loop.closed);
  }

  // Cross-bracing fractured struts
  f.strut('wire_cross', 'boneAsh', [-0.34, 1.48, 0.04], [0.22, 1.06, 0.12], 0.008, 4);
  f.strut('wire_cross', 'boneAsh', [0.32, 1.52, 0.02], [-0.2, 1.0, -0.08], 0.008, 4);

  // Weathered Tarp Shroud & Tattered Hanging Flaps (solid thickSheet, hems reach y = 0)
  // 1. Draped asymmetrical shoulder-and-back tarp mantle
  f.thickSheet(
    'tarp_mantle',
    'weatheredTarp',
    6,
    7,
    (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.45; // wraps across back & shoulders, open at front +Z
      const rad = 0.24 + v * 0.16 + Math.sin(u * Math.PI * 3) * 0.035;
      const x = Math.sin(ang) * rad;
      const z = -Math.cos(ang) * rad * 0.88 - 0.02;
      const notch = Math.sin(u * Math.PI * 5) * 0.08 * v;
      const y = 1.62 - v * 0.96 - notch;
      return [x, y, z];
    },
    0.014,
  );

  // 2. Left & Right ragged tattered lower tarp strips hanging all the way to ground (minY = 0)
  f.thickSheet(
    'tarp_tail_left',
    'weatheredTarp',
    3,
    7,
    (u, v) => {
      const w = 0.22 * (1 - v * 0.35);
      const x = -0.26 + (u - 0.5) * w + Math.sin(v * Math.PI * 1.6) * 0.05;
      const y = 1.18 * (1 - v);
      const z = -0.04 + Math.cos(v * Math.PI * 2) * 0.06 + (u - 0.5) * 0.08;
      return [x, y, z];
    },
    0.012,
  );

  f.thickSheet(
    'tarp_tail_right',
    'weatheredTarp',
    3,
    7,
    (u, v) => {
      const w = 0.24 * (1 - v * 0.4);
      const x = 0.24 + (u - 0.5) * w - Math.sin(v * Math.PI * 1.4) * 0.06;
      const y = 1.24 * (1 - v) + (u > 0.65 && v > 0.7 ? 0.16 : 0);
      const z = -0.06 + Math.sin(v * Math.PI * 1.8) * 0.07 - (u - 0.5) * 0.07;
      return [x, y, z];
    },
    0.012,
  );

  // 3. Rear tattered tarp hem strip grounding at y = 0
  f.thickSheet(
    'tarp_tail_rear',
    'weatheredTarp',
    3,
    6,
    (u, v) => {
      const x = (u - 0.5) * (0.28 * (1 - v * 0.25)) + Math.sin(v * 3.2) * 0.04;
      const y = 0.92 * (1 - v);
      const z = -0.22 - v * 0.08 + Math.sin(u * Math.PI) * 0.04;
      return [x, y, z];
    },
    0.012,
  );

  return f;
}

// ---------------------------------------------------------------------------
// Catalog & Export Pipeline (GLTFExporter -> Atlas Inject -> Meshopt -> Lint)
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'grit_slag_crawler', build: buildGritSlagCrawler },
  { id: 'grit_conduit_stalker', build: buildGritConduitStalker },
  { id: 'grit_rebar_juggernaut', build: buildGritRebarJuggernaut },
  { id: 'grit_static_wraith', build: buildGritStaticWraith },
];

async function exportWithGLTFExporter(scene) {
  const exporter = new GLTFExporter();
  const glbBuffer = await exporter.parseAsync(scene, { binary: true });
  return Buffer.from(glbBuffer);
}

function disposeScene(scene) {
  const mats = new Set();
  scene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) mats.add(m);
      } else if (obj.material) {
        mats.add(obj.material);
      }
    }
  });
  for (const m of mats) m.dispose();
}

async function main() {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

  const atlases = await buildGritAtlases();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-enemies-grit-'));

  try {
    const results = [];
    for (const entry of CATALOG) {
      const forge = entry.build();
      forge.groundCenter();
      const { scene, totalTris, matCount } = forge.buildScene();

      if (totalTris > MAX_TRIS) {
        throw new Error(`${entry.id} raw triangles (${totalTris}) exceed budget (${MAX_TRIS})`);
      }
      if (matCount > 2) {
        throw new Error(`${entry.id} material count (${matCount}) exceeds 2`);
      }

      const rawBytes = await exportWithGLTFExporter(scene);
      disposeScene(scene);

      const rawPath = path.join(tmpDir, `${entry.id}.raw.glb`);
      const texPath = path.join(tmpDir, `${entry.id}.tex.glb`);
      const outPath = path.join(OUT_DIR, `${entry.id}.glb`);
      fs.writeFileSync(rawPath, rawBytes);

      // Inject PBR + normal + emissive atlas textures
      const doc = await io.read(rawPath);
      const emissiveExt = doc.createExtension(KHRMaterialsEmissiveStrength);
      for (const mat of doc.getRoot().listMaterials()) {
        const name = mat.getName();
        const texSpec = atlases[name];
        if (!texSpec) throw new Error(`Missing atlas textures for material "${name}"`);

        const baseTex = doc
          .createTexture(`${name}_baseColor`)
          .setImage(texSpec.baseColorPng)
          .setMimeType('image/png');
        const mrTex = doc
          .createTexture(`${name}_metallicRoughness`)
          .setImage(texSpec.mrPng)
          .setMimeType('image/png');

        mat
          .setBaseColorFactor([1, 1, 1, 1])
          .setRoughnessFactor(1.0)
          .setMetallicFactor(1.0)
          .setBaseColorTexture(baseTex)
          .setMetallicRoughnessTexture(mrTex);

        if (texSpec.normalPng) {
          const normTex = doc
            .createTexture(`${name}_normal`)
            .setImage(texSpec.normalPng)
            .setMimeType('image/png');
          mat.setNormalTexture(normTex).setNormalScale(0.85);
        }

        if (texSpec.emissivePng) {
          const emTex = doc
            .createTexture(`${name}_emissive`)
            .setImage(texSpec.emissivePng)
            .setMimeType('image/png');
          mat.setEmissiveFactor([1, 1, 1]).setEmissiveTexture(emTex);
          const strength = emissiveExt.createEmissiveStrength().setEmissiveStrength(1.65);
          mat.setExtension('KHR_materials_emissive_strength', strength);
        }
      }
      await io.write(texPath, doc);

      // Meshopt + WebP texture compression while preserving named nodes, topology, and <=2 materials
      execFileSync(
        CLI,
        [
          'optimize',
          texPath,
          outPath,
          '--compress',
          'meshopt',
          '--texture-compress',
          'webp',
          '--texture-size',
          '1024',
          '--flatten',
          'false',
          '--join',
          'false',
          '--palette',
          'false',
          '--simplify',
          'false',
        ],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
      );

      // Validate with gltf-transform validate
      const valOut = execFileSync(CLI, ['validate', outPath], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const valid = /No errors found/.test(valOut);
      if (!valid) {
        throw new Error(`Validation failed for ${outPath}:\n${valOut}`);
      }

      // Run character class asset-lint
      const lintOut = execFileSync(process.execPath, [ASSET_LINT, outPath, 'character'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const lintOk = /\bOK\b/.test(lintOut);
      if (!lintOk) {
        throw new Error(`asset-lint failed for ${outPath}:\n${lintOut}`);
      }

      const finalDoc = await io.read(outPath);
      const report = inspect(finalDoc);
      const tris = Math.round(report.scenes.properties.reduce((sum, s) => sum + s.renderVertexCount / 3, 0));
      const materials = report.materials.properties.length;
      const bytes = fs.statSync(outPath).size;
      const kb = Number((bytes / 1024).toFixed(2));
      const bboxMin = report.scenes.properties[0]?.bboxMin ?? [0, 0, 0];
      const bboxMax = report.scenes.properties[0]?.bboxMax ?? [0, 0, 0];

      if (tris > MAX_TRIS) {
        throw new Error(`${entry.id}: ${tris} tris exceeds max budget (${MAX_TRIS})`);
      }
      if (materials > 2) {
        throw new Error(`${entry.id}: ${materials} materials exceeds max 2`);
      }
      if (Math.abs(bboxMin[1]) > 0.005) {
        throw new Error(`${entry.id}: minY (${bboxMin[1]}) is not ground-centered at 0`);
      }

      results.push({
        id: entry.id,
        file: path.relative(ROOT, outPath),
        tris,
        kb,
        materials,
        minY: Number(bboxMin[1].toFixed(4)),
        maxY: Number(bboxMax[1].toFixed(4)),
        validate: '0 errors',
        lint: 'OK',
      });
      console.log(
        `[forge-enemies-grit] ${entry.id}.glb | ${tris}/${MAX_TRIS} tris | ${kb} KB | ${materials} mats | y=${bboxMin[1].toFixed(4)}..${bboxMax[1].toFixed(4)} | validate=0 errors | lint=OK`,
      );
    }

    console.log('\nSummary:');
    console.table(results);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

await main();
