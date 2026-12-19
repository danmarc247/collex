#!/usr/bin/env node
/**
 * Deterministic Brutalist-Industrial Landmark GLB Forge for Collex (`Collex-2hx`).
 *
 * Generates 4 validated, Meshopt + WebP compressed landmark GLBs in `public/assets/landmarks/`:
 *  1. grit_ventilation_shaft.glb  — massive cantilevered concrete exhaust shaft, rusted louvered grates & iron duct collars
 *  2. grit_transformer_bank.glb   — heavy high-voltage transformer rack, ceramic insulator stacks, oil drums & braided iron conduits
 *  3. grit_concrete_sluice.glb    — brutalist drainage sluice gate, weathered concrete piers, rusted spillway wheel & dark waterline stain
 *  4. grit_rebar_obelisk.glb      — fractured cast-concrete brutalist monolith, exposed twisted rebar cage & bolted steel survey plates
 *
 * Budget & conventions (`MOOD.md` + `DESIGN.md` + `Collex-2hx`):
 *  - <= 3,000 tris each, 1 shared 512x512 4x4 PBR + normal + pinpoint hooded-diode emissive atlas
 *  - +Y up, +Z front, ground-centered pivot (minY = 0, X/Z centered at 0)
 *  - Pipeline: Three.js BufferGeometry -> GLTFExporter -> PBR/normal/emissive atlas injection
 *           -> gltf-transform optimize --compress meshopt --texture-compress webp
 *           -> gltf-transform validate (0 errors) -> asset-lint.mjs prop check.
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
import { remapUvToCell } from './lib/gritty-atlas.mjs';

// Minimal Node polyfill so Three.js GLTFExporter can serialize binary Blobs without DOM.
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
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'landmarks');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');
const ASSET_LINT = path.join(ROOT, 'scripts', 'asset-lint.mjs');
const TRI_BUDGET = 3000;
const ATLAS_SIZE = 512;

const ALONG_X = [0, 0, -Math.PI / 2];
const ALONG_Z = [Math.PI / 2, 0, 0];

// ---------------------------------------------------------------------------
// Single 4x4 Brutalist PBR + Normal + Pinpoint-Diode Atlas (`grit_landmark_atlas`)
// ---------------------------------------------------------------------------
const SUB_MATERIALS = {
  // Row 0: Concrete, wet waterline stain & soot interiors
  castConcrete: { mat: 'grit_landmark_atlas', col: 0, row: 0 },
  weatheredConcrete: { mat: 'grit_landmark_atlas', col: 1, row: 0 },
  waterlineStain: { mat: 'grit_landmark_atlas', col: 2, row: 0 },
  voidSoot: { mat: 'grit_landmark_atlas', col: 3, row: 0 },

  // Row 1: Forged iron, scarred plate steel, flaky rust & deformed rebar
  darkIron: { mat: 'grit_landmark_atlas', col: 0, row: 1 },
  scarredSteel: { mat: 'grit_landmark_atlas', col: 1, row: 1 },
  rustedIron: { mat: 'grit_landmark_atlas', col: 2, row: 1 },
  rebarSteel: { mat: 'grit_landmark_atlas', col: 3, row: 1 },

  // Row 2: Braided conduit, cracked insulator ceramic, oxidized copper & chipped hazard stencil
  braidedCable: { mat: 'grit_landmark_atlas', col: 0, row: 2 },
  crackedCeramic: { mat: 'grit_landmark_atlas', col: 1, row: 2 },
  oxidizedCopper: { mat: 'grit_landmark_atlas', col: 2, row: 2 },
  hazardEnamel: { mat: 'grit_landmark_atlas', col: 3, row: 2 },

  // Row 3: Industrial drum paint, survey datum plate & tiny hooded warning diodes
  drumOlive: { mat: 'grit_landmark_atlas', col: 0, row: 3 },
  surveyPlate: { mat: 'grit_landmark_atlas', col: 1, row: 3 },
  diodeAmber: { mat: 'grit_landmark_atlas', col: 2, row: 3 },
  diodeCrimson: { mat: 'grit_landmark_atlas', col: 3, row: 3 },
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

async function buildGritLandmarkAtlas() {
  const S = ATLAS_SIZE;
  const cell = S / 4;

  const baseBuf = Buffer.alloc(S * S * 4);
  const mrBuf = Buffer.alloc(S * S * 4);
  const emBuf = Buffer.alloc(S * S * 4);
  const heightField = new Float32Array(S * S);

  for (let y = 0; y < S; y++) {
    const row = Math.min(3, Math.floor(y / cell));
    const ly = y % cell;
    const qy = ly / cell;
    for (let x = 0; x < S; x++) {
      const col = Math.min(3, Math.floor(x / cell));
      const lx = x % cell;
      const qx = lx / cell;
      const idx = (y * S + x) * 4;

      const micro = hash2d(x, y) - 0.5;
      const blotch = fbm2d(x * 0.08, y * 0.08, 3);
      const fine = fbm2d(x * 0.24, y * 0.24, 2);
      const streak = hash2d(Math.floor(lx / 8), ly * 3) > 0.88 ? 1 : 0;
      const drip = fbm2d(lx * 0.28, ly * 0.04, 2);

      let r = 48;
      let g = 50;
      let b = 54;
      let rough = 0.8;
      let metal = 0.1;
      let h = 0.5;
      let er = 0;
      let eg = 0;
      let eb = 0;

      if (row === 0 && col === 0) {
        // castConcrete: raw formwork concrete with horizontal pour seams & tie-rod dimples
        const seam = ly % 32 < 2 ? -18 : 0;
        const pit = fine < 0.24 ? -14 : 0;
        const grit = micro * 14 + (blotch - 0.5) * 22;
        r = 76 + seam + pit + grit;
        g = 79 + seam + pit + grit;
        b = 84 + seam + pit + grit;
        rough = 0.88 + (1 - fine) * 0.08;
        metal = 0.04;
        h = 0.5 + seam * 0.015 + pit * 0.018 + (fine - 0.5) * 0.26;
      } else if (row === 0 && col === 1) {
        // weatheredConcrete: rain-streaked brutalist slab with hairline cracks & soot blotches
        const rainStreak = drip < 0.36 ? -16 : 0;
        const crack = Math.abs(Math.sin(lx * 0.09 + blotch * 3.5) + (qy - 0.5) * 1.4) < 0.035;
        const grit = micro * 14 + (fine - 0.5) * 20;
        r = 52 + rainStreak + grit - (crack ? 22 : 0);
        g = 55 + rainStreak + grit - (crack ? 22 : 0);
        b = 59 + rainStreak + grit - (crack ? 22 : 0);
        rough = 0.84 + (drip < 0.36 ? -0.14 : 0.08);
        metal = 0.05;
        h = crack ? 0.14 : 0.5 + (fine - 0.5) * 0.28 + micro * 0.1;
      } else if (row === 0 && col === 2) {
        // waterlineStain: dark damp mineral/algae/oil tide mark with wet specular sheen
        const tide = Math.sin(qx * 9.0 + blotch * 4.0) * 0.06;
        const wetBand = qy > 0.22 + tide ? 1 : 0;
        const algae = blotch > 0.56 && wetBand ? 1 : 0;
        const grit = micro * 10 + (fine - 0.5) * 16;
        if (wetBand) {
          r = 21 + algae * 4 + grit * 0.6;
          g = 26 + algae * 10 + grit * 0.6;
          b = 24 + algae * 4 + grit * 0.6;
          rough = 0.24 + (1 - blotch) * 0.16;
          metal = 0.08;
        } else {
          r = 44 + grit;
          g = 46 + grit;
          b = 48 + grit;
          rough = 0.78;
          metal = 0.05;
        }
        h = 0.46 + (fine - 0.5) * 0.24 - wetBand * 0.06;
      } else if (row === 0 && col === 3) {
        // voidSoot: pitch-dark carbon exhaust soot & recessed chute interior
        const soot = blotch > 0.58 ? 8 : -4;
        r = 10 + soot + micro * 5;
        g = 11 + soot + micro * 5;
        b = 13 + soot + micro * 5;
        rough = 0.94;
        metal = 0.04;
        h = 0.48 + (fine - 0.5) * 0.18;
      } else if (row === 1 && col === 0) {
        // darkIron: heavy cast industrial iron with oil grime & pitted scale
        const oil = blotch < 0.42 ? -9 : 0;
        const edgeWear = streak * 16;
        r = 30 + oil + edgeWear + (fine - 0.5) * 12 + micro * 6;
        g = 32 + oil + edgeWear + (fine - 0.5) * 12 + micro * 6;
        b = 37 + oil + edgeWear + (fine - 0.5) * 13 + micro * 6;
        rough = 0.66 + (1 - fine) * 0.12 - streak * 0.1;
        metal = 0.74;
        h = 0.5 + streak * 0.2 + (fine - 0.5) * 0.22;
      } else if (row === 1 && col === 1) {
        // scarredSteel: brushed structural steel plates with weld scorch & scratches
        const burn = blotch < 0.3 ? -26 : 0;
        const brush = (hash2d(Math.floor(lx / 10), ly) - 0.5) * 22;
        r = 86 + burn + brush + streak * 24 + micro * 7;
        g = 90 + burn + brush + streak * 24 + micro * 7;
        b = 96 + burn + brush + streak * 26 + micro * 7;
        rough = 0.38 + (burn < 0 ? 0.22 : 0) + (1 - fine) * 0.14;
        metal = burn < 0 ? 0.56 : 0.84;
        h = 0.5 + streak * 0.26 + (fine - 0.5) * 0.16;
      } else if (row === 1 && col === 2) {
        // rustedIron: flaky corroded iron oxide & pitted dark slag scale
        const flake = fine > 0.54 ? 0.26 : -0.16;
        r = 104 * (0.62 + blotch * 0.66) + micro * 14;
        g = 43 * (0.54 + blotch * 0.6) + micro * 8;
        b = 24 * (0.54 + blotch * 0.5) + micro * 6;
        rough = 0.8 + (1 - fine) * 0.14;
        metal = 0.28 + (flake > 0 ? 0.16 : 0);
        h = 0.5 + flake + blotch * 0.24;
      } else if (row === 1 && col === 3) {
        // rebarSteel: ribbed deformed steel rebar with oxidized rust crevices
        const rib = Math.sin((lx + ly * 0.65) * 0.55) > 0.32 ? 1 : 0;
        const rustCrevice = rib === 0 && blotch > 0.44 ? 1 : 0;
        r = 52 + rib * 26 + rustCrevice * 34 + micro * 7;
        g = 54 + rib * 26 + rustCrevice * 12 + micro * 7;
        b = 58 + rib * 28 + micro * 7;
        rough = rib ? 0.44 : 0.72;
        metal = rustCrevice ? 0.38 : 0.82;
        h = 0.42 + rib * 0.46 + micro * 0.06;
      } else if (row === 2 && col === 0) {
        // braidedCable: woven diagonal steel mesh over oil-soaked conduit
        const d1 = Math.sin((lx + ly) * 0.62);
        const d2 = Math.sin((lx - ly) * 0.62);
        const weave = Math.max(d1, d2) > 0.25 ? 1 : 0;
        const oil = blotch < 0.45 ? -10 : 0;
        r = 36 + weave * 38 + oil + micro * 5;
        g = 38 + weave * 40 + oil + micro * 5;
        b = 43 + weave * 44 + oil + micro * 5;
        rough = weave ? 0.48 : 0.74;
        metal = weave ? 0.78 : 0.32;
        h = 0.4 + weave * 0.46;
      } else if (row === 2 && col === 1) {
        // crackedCeramic: soot-stained insulator porcelain with hairline crazing
        const soot = blotch < 0.4 ? -34 : 0;
        const crack = Math.abs(Math.sin(lx * 0.09 + blotch * 3.2) + (qy - 0.5) * 1.1) < 0.04;
        r = 182 + soot + (fine - 0.5) * 16 - (crack ? 58 : 0) + micro * 6;
        g = 179 + soot + (fine - 0.5) * 16 - (crack ? 58 : 0) + micro * 6;
        b = 170 + soot + (fine - 0.5) * 14 - (crack ? 54 : 0) + micro * 6;
        rough = crack ? 0.88 : 0.36 + (soot < 0 ? 0.22 : 0);
        metal = 0.05;
        h = crack ? 0.14 : 0.56 + (fine - 0.5) * 0.12;
      } else if (row === 2 && col === 2) {
        // oxidizedCopper: dark tarnished copper lugs with verdigris soot pits
        const verdigris = blotch > 0.68 ? (blotch - 0.68) * 2.4 : 0;
        r = 130 * (1 - verdigris * 0.45) + verdigris * 52 + (fine - 0.5) * 20 + streak * 16;
        g = 68 * (1 - verdigris * 0.2) + verdigris * 96 + (fine - 0.5) * 16 + streak * 12;
        b = 42 * (1 - verdigris * 0.2) + verdigris * 76 + (fine - 0.5) * 12;
        rough = 0.46 + verdigris * 0.32 + (1 - fine) * 0.12;
        metal = 0.78 - verdigris * 0.42;
        h = 0.5 + streak * 0.2 + (fine - 0.5) * 0.2;
      } else if (row === 2 && col === 3) {
        // hazardEnamel: heavily chipped faded industrial amber-ochre enamel over bare metal
        const chipped = blotch < 0.36 || streak > 0;
        if (chipped) {
          r = 58 + micro * 8;
          g = 61 + micro * 8;
          b = 66 + micro * 8;
          rough = 0.48;
          metal = 0.78;
          h = 0.38 + micro * 0.08;
        } else {
          const wear = (blotch - 0.5) * 26 + micro * 8;
          r = 152 + wear;
          g = 100 + wear * 0.7;
          b = 34 + wear * 0.3;
          rough = 0.68 + (1 - fine) * 0.12;
          metal = 0.18;
          h = 0.56 + (fine - 0.5) * 0.14;
        }
      } else if (row === 3 && col === 0) {
        // drumOlive: weathered industrial slate-olive drum enamel with rust drips
        const rustDrip = drip > 0.68 ? 1 : 0;
        if (rustDrip) {
          r = 96 + micro * 10;
          g = 44 + micro * 8;
          b = 24 + micro * 6;
          rough = 0.82;
          metal = 0.32;
          h = 0.54 + micro * 0.08;
        } else {
          const grime = (blotch - 0.5) * 20 + micro * 8;
          r = 52 + grime;
          g = 60 + grime;
          b = 50 + grime;
          rough = 0.66 + (1 - fine) * 0.12;
          metal = 0.44;
          h = 0.5 + streak * 0.14 + (fine - 0.5) * 0.12;
        }
      } else if (row === 3 && col === 1) {
        // surveyPlate: dark gunmetal datum plate with stamped border & hairline crosshairs
        const border = qx < 0.08 || qx > 0.92 || qy < 0.08 || qy > 0.92;
        const cross =
          (Math.abs(qx - 0.5) < 0.018 && Math.abs(qy - 0.5) < 0.28) ||
          (Math.abs(qy - 0.5) < 0.018 && Math.abs(qx - 0.5) < 0.28);
        const mark = border || cross ? 36 : 0;
        r = 46 + mark + (blotch - 0.5) * 14 + micro * 6;
        g = 49 + mark + (blotch - 0.5) * 14 + micro * 6;
        b = 54 + mark + (blotch - 0.5) * 14 + micro * 6;
        rough = border || cross ? 0.4 : 0.56;
        metal = 0.78;
        h = border || cross ? 0.58 : 0.48 + micro * 0.08;
      } else {
        // Pinpoint hooded warning diodes (dark iron surround + tiny focused filament dot)
        const dx = qx - 0.5;
        const dy = qy - 0.5;
        const d2 = dx * dx + dy * dy;
        const core = Math.exp(-d2 / 0.075);
        rough = 0.28;
        metal = 0.15;
        h = 0.5 + core * 0.15;

        if (col === 2) {
          // diodeAmber
          r = 22 + core * 195;
          g = 16 + core * 118;
          b = 10 + core * 24;
          er = core * 210;
          eg = core * 120;
          eb = core * 22;
        } else {
          // diodeCrimson
          r = 24 + core * 200;
          g = 10 + core * 20;
          b = 12 + core * 30;
          er = core * 215;
          eg = core * 18;
          eb = core * 32;
        }
      }

      baseBuf[idx] = clampByte(r);
      baseBuf[idx + 1] = clampByte(g);
      baseBuf[idx + 2] = clampByte(b);
      baseBuf[idx + 3] = 255;

      mrBuf[idx] = 255;
      mrBuf[idx + 1] = clampByte(Math.min(0.98, Math.max(0.16, rough)) * 255);
      mrBuf[idx + 2] = clampByte(Math.min(0.95, Math.max(0.0, metal)) * 255);
      mrBuf[idx + 3] = 255;

      emBuf[idx] = clampByte(er);
      emBuf[idx + 1] = clampByte(eg);
      emBuf[idx + 2] = clampByte(eb);
      emBuf[idx + 3] = 255;

      heightField[y * S + x] = h;
    }
  }

  // Derive tangent-space OpenGL normal map from procedural heightfield (flat at cell seams)
  const normBuf = Buffer.alloc(S * S * 4);
  const strength = 2.2;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const idx = (y * S + x) * 4;
      const cx = x % cell;
      const cy = y % cell;
      if (cx === 0 || cx === cell - 1 || cy === 0 || cy === cell - 1) {
        normBuf[idx] = 128;
        normBuf[idx + 1] = 128;
        normBuf[idx + 2] = 255;
        normBuf[idx + 3] = 255;
        continue;
      }
      const dx = (heightField[y * S + (x + 1)] - heightField[y * S + (x - 1)]) * strength;
      const dy = (heightField[(y + 1) * S + x] - heightField[(y - 1) * S + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      normBuf[idx] = clampByte((nx * invLen * 0.5 + 0.5) * 255);
      normBuf[idx + 1] = clampByte((ny * invLen * 0.5 + 0.5) * 255);
      normBuf[idx + 2] = clampByte((nz * invLen * 0.5 + 0.5) * 255);
      normBuf[idx + 3] = 255;
    }
  }

  const mkPng = (buf) =>
    sharp(buf, { raw: { width: S, height: S, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toBuffer();

  return {
    baseColorPng: await mkPng(baseBuf),
    mrPng: await mkPng(mrBuf),
    normalPng: await mkPng(normBuf),
    emissivePng: await mkPng(emBuf),
  };
}

// ---------------------------------------------------------------------------
// Hard-Surface Geometry Builder (UV-packed into single atlas material)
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

function normalizeGeo(raw, spec) {
  const g = raw.index ? raw.toNonIndexed() : raw;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2).fill(0.5), 2));
  }
  remapUvToCell(g, spec.col, spec.row, 4, 4, 0.14);
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') {
      g.deleteAttribute(name);
    }
  }
  return g;
}

class GritLandmarkForge {
  constructor(id) {
    this.id = id;
    /** @type {Map<string, { part: string, mat: string, geos: THREE.BufferGeometry[] }>} */
    this.buckets = new Map();
  }

  add(part, subMatKey, rawGeo, xform) {
    const spec = SUB_MATERIALS[subMatKey];
    if (!spec) throw new Error(`Unknown sub-material key: ${subMatKey}`);

    const g = normalizeGeo(rawGeo, spec);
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

  chamferBox(part, mat, w, h, d, bevel = 0.03, xform) {
    const bw = Math.max(0.004, w / 2 - bevel);
    const bh = Math.max(0.004, h / 2 - bevel);
    const bd = Math.max(0.004, d - bevel * 2);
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

  torus(part, mat, r, tube, radialSeg = 5, tubularSeg = 12, xform) {
    return this.add(part, mat, new THREE.TorusGeometry(r, tube, radialSeg, tubularSeg), xform);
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

  tube(part, mat, pts, radius, tubularSeg = 10, radialSeg = 5, closed = false, xform) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return this.add(part, mat, new THREE.TubeGeometry(curve, tubularSeg, radius, radialSeg, closed), xform);
  }

  strut(part, mat, a, b, r, seg = 6, openEnded = true) {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const len = dir.length();
    if (len < 1e-5) return this;
    const mid = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const g = new THREE.CylinderGeometry(r, r, len, seg, 1, openEnded);
    g.applyQuaternion(q);
    g.translate(mid.x, mid.y, mid.z);
    return this.add(part, mat, g);
  }

  hoodedDiode(part, diodeMat, pos, rot = [0, 0, 0]) {
    // Recessed dark iron cowl around a tiny pinpoint warning diode
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot));
    const offset = (v) => {
      const vec = new THREE.Vector3(...v).applyQuaternion(q);
      return [pos[0] + vec.x, pos[1] + vec.y, pos[2] + vec.z];
    };
    this.box(`${part}_hood`, 'darkIron', 0.11, 0.08, 0.12, { p: pos, r: rot });
    this.box(`${part}_visor`, 'voidSoot', 0.12, 0.025, 0.09, { p: offset([0, 0.036, 0.045]), r: rot });
    this.cyl(`${part}_bulb`, diodeMat, 0.022, 0.022, 0.03, 6, {
      p: offset([0, -0.004, 0.056]),
      r: [rot[0] + Math.PI / 2, rot[1], rot[2]],
    });
    return this;
  }

  /** Center X and Z at 0, place lowest point strictly on ground minY = 0. */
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

    const mat = new THREE.MeshStandardMaterial({
      name: 'grit_landmark_atlas',
      color: 0xffffff,
      roughness: 1.0,
      metalness: 1.0,
    });

    let totalTris = 0;
    for (const { part, geos } of this.buckets.values()) {
      const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (geos.length > 1) for (const g of geos) g.dispose();
      totalTris += Math.round(geo.attributes.position.count / 3);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = part;
      root.add(mesh);
    }

    return { scene, totalTris, matCount: 1 };
  }
}

// ---------------------------------------------------------------------------
// 1. grit_ventilation_shaft — Cantilevered brutalist concrete exhaust shaft
// ---------------------------------------------------------------------------
function buildGritVentilationShaft() {
  const f = new GritLandmarkForge('grit_ventilation_shaft');

  // Stepped cast-concrete foundation pad + damp oil/soot plinth
  f.chamferBox('base_pad', 'castConcrete', 2.4, 0.26, 2.3, 0.04, { p: [0, 0.13, 0] });
  f.chamferBox('plinth_collar', 'waterlineStain', 1.92, 0.28, 1.88, 0.03, { p: [0, 0.4, -0.05] });

  // Heavy anchor gussets & corroded tie-down bolts at corners
  for (const sx of [-0.94, 0.94]) {
    for (const sz of [-0.88, 0.82]) {
      f.box('corner_gusset', 'darkIron', 0.14, 0.26, 0.14, { p: [sx, 0.39, sz] });
      f.cyl('anchor_bolt', 'rustedIron', 0.035, 0.04, 0.1, 6, { p: [sx * 1.06, 0.31, sz * 1.05] });
    }
  }

  // Main battered brutalist concrete exhaust riser shaft
  f.chamferBox('shaft_lower', 'weatheredConcrete', 1.56, 1.5, 1.44, 0.04, { p: [0, 1.28, -0.08] });
  f.chamferBox('shaft_upper', 'castConcrete', 1.44, 1.35, 1.34, 0.035, { p: [0, 2.66, -0.08] });

  // Vertical poured-concrete formwork pilasters
  for (const px of [-0.68, 0.68]) {
    f.box('shaft_pilaster', 'castConcrete', 0.14, 2.75, 0.22, { p: [px, 1.92, 0.52] });
    f.box('shaft_pilaster', 'castConcrete', 0.14, 2.75, 0.22, { p: [px, 1.92, -0.68] });
  }

  // Bolted iron structural compression collars around shaft
  for (const cy of [1.02, 2.02, 2.98]) {
    const w = cy < 2.2 ? 1.62 : 1.52;
    const d = cy < 2.2 ? 1.5 : 1.4;
    f.box('shaft_iron_collar', 'darkIron', w, 0.1, d, { p: [0, cy, -0.08] });
    for (const bx of [-w * 0.44, 0, w * 0.44]) {
      f.box('collar_rivet', 'rustedIron', 0.06, 0.06, 0.05, { p: [bx, cy, d / 2 - 0.06] });
    }
  }

  // Massive cantilevered concrete exhaust hood overhanging +Z
  f.extrude(
    'cantilever_hood',
    'weatheredConcrete',
    [
      [-0.78, 2.95],
      [0.98, 2.76],
      [1.16, 3.88],
      [0.82, 4.18],
      [-0.8, 4.02],
    ],
    1.56,
    0.03,
    { p: [0, 0, 0], r: [0, -Math.PI / 2, 0] },
  );
  // Concrete crown cap slab + soot rim
  f.chamferBox('hood_crown_cap', 'castConcrete', 1.7, 0.16, 2.04, 0.025, { p: [0, 4.14, 0.16] });

  // Twin diagonal scarred-steel cantilever support struts under overhang
  for (const sx of [-0.54, 0.54]) {
    f.strut('cantilever_brace', 'scarredSteel', [sx, 2.08, 0.56], [sx, 2.86, 1.06], 0.055, 6);
    f.box('brace_shoe', 'darkIron', 0.16, 0.18, 0.16, { p: [sx, 2.08, 0.58] });
  }

  // Heavy riveted iron duct collar + recessed soot-stained exhaust chute + rusted louvered grates
  f.box('front_duct_collar', 'darkIron', 1.38, 0.96, 0.18, { p: [0, 3.44, 1.08], r: [-0.14, 0, 0] });
  f.box('front_duct_void', 'voidSoot', 1.16, 0.76, 0.14, { p: [0, 3.44, 1.04], r: [-0.14, 0, 0] });
  for (let i = 0; i < 6; i++) {
    const ly = 3.16 + i * 0.112;
    f.box('front_louver_blade', 'rustedIron', 1.14, 0.026, 0.12, {
      p: [0, ly, 1.1 + (ly - 3.44) * 0.14],
      r: [0.46, 0, 0],
    });
  }
  f.box('front_louver_mullion', 'darkIron', 0.06, 0.78, 0.1, { p: [0, 3.44, 1.12], r: [-0.14, 0, 0] });

  // Lower right-flank intake duct collar & rusted louver grate (+X)
  f.box('side_duct_collar', 'darkIron', 0.16, 0.86, 0.94, { p: [0.8, 1.32, -0.06] });
  f.box('side_duct_void', 'voidSoot', 0.12, 0.68, 0.76, { p: [0.76, 1.32, -0.06] });
  for (let i = 0; i < 5; i++) {
    f.box('side_louver_blade', 'rustedIron', 0.1, 0.024, 0.74, {
      p: [0.82, 1.06 + i * 0.13, -0.06],
      r: [0, 0, -0.46],
    });
  }

  // Twin external iron exhaust bypass ducts running up -X side with flanged collars
  for (const [pz, rad] of [
    [-0.36, 0.13],
    [0.2, 0.095],
  ]) {
    f.tube(
      'bypass_duct',
      'darkIron',
      [
        [-0.98, 0.52, pz],
        [-0.98, 2.2, pz],
        [-0.92, 3.15, pz + 0.04],
        [-0.68, 3.35, pz + 0.06],
      ],
      rad,
      10,
      7,
    );
    for (const fy of [0.95, 1.75, 2.55]) {
      f.cyl('duct_flange', 'rustedIron', rad * 1.28, rad * 1.28, 0.06, 8, { p: [-0.98, fy, pz] });
      f.box('duct_wall_clamp', 'scarredSteel', 0.24, 0.06, 0.1, { p: [-0.84, fy, pz] });
    }
  }

  // Rear maintenance hatch, chipped hazard strip & rusted ladder (-Z)
  f.box('service_hatch', 'surveyPlate', 0.58, 0.74, 0.1, { p: [0, 1.15, -0.82] });
  f.box('hatch_hazard', 'hazardEnamel', 0.52, 0.08, 0.04, { p: [0, 1.46, -0.86] });
  for (const lx of [-0.22, 0.22]) {
    f.cyl('ladder_rail', 'darkIron', 0.022, 0.022, 2.2, 6, { p: [lx, 2.65, -0.88] });
  }
  for (let r = 0; r < 6; r++) {
    f.cyl('ladder_rung', 'rustedIron', 0.016, 0.016, 0.44, 6, {
      p: [0, 1.75 + r * 0.36, -0.88],
      r: ALONG_X,
    });
  }

  // Pinpoint hooded crimson warning diode on upper front parapet
  f.hoodedDiode('top_warning', 'diodeCrimson', [0.58, 4.26, 1.06], [0, 0, 0]);
  return f;
}

// ---------------------------------------------------------------------------
// 2. grit_transformer_bank — Heavy high-voltage transformer rack & oil drums
// ---------------------------------------------------------------------------
function buildGritTransformerBank() {
  const f = new GritLandmarkForge('grit_transformer_bank');

  // Heavy concrete oil-containment pad + stained central sump pan
  f.chamferBox('pad_base', 'castConcrete', 3.16, 0.2, 2.08, 0.03, { p: [0, 0.1, 0] });
  f.box('sump_stain', 'waterlineStain', 2.76, 0.06, 1.68, { p: [0, 0.21, 0] });
  for (const sz of [-0.88, 0.88]) {
    f.box('pad_curb', 'weatheredConcrete', 2.96, 0.1, 0.14, { p: [0, 0.24, sz] });
  }

  // Steel I-beam structural skid rails under transformer tanks
  for (const rz of [-0.46, 0.46]) {
    f.box('skid_beam', 'darkIron', 2.72, 0.12, 0.14, { p: [-0.04, 0.28, rz] });
  }

  // Twin heavy bolted steel transformer cores
  for (const tx of [-0.86, 0.16]) {
    f.chamferBox('transformer_tank', 'darkIron', 0.78, 1.48, 1.12, 0.03, { p: [tx, 1.08, -0.04] });
    f.box('tank_top_plate', 'scarredSteel', 0.86, 0.08, 1.2, { p: [tx, 1.84, -0.04] });
    f.box('tank_hazard_band', 'hazardEnamel', 0.8, 0.11, 1.14, { p: [tx, 1.56, -0.04] });

    // Cooling radiator fins along front (+Z) and back (-Z) faces
    for (let i = 0; i < 4; i++) {
      const fx = tx - 0.24 + i * 0.16;
      f.box('radiator_fin', 'rustedIron', 0.04, 1.04, 0.16, { p: [fx, 1.04, 0.57] });
      f.box('radiator_fin', 'rustedIron', 0.04, 1.04, 0.16, { p: [fx, 1.04, -0.65] });
    }

    // Overhead oil conservator barrel mounted on rear brackets
    f.cyl('conservator_drum', 'darkIron', 0.14, 0.14, 0.72, 8, {
      p: [tx, 2.08, -0.44],
      r: ALONG_X,
    });
    f.cyl('conservator_cap', 'oxidizedCopper', 0.145, 0.145, 0.04, 8, {
      p: [tx - 0.36, 2.08, -0.44],
      r: ALONG_X,
    });

    // 3 ribbed porcelain high-voltage ceramic insulator stacks per tank
    for (let k = -1; k <= 1; k++) {
      const ix = tx + k * 0.24;
      const iz = 0.22;
      f.cyl('insulator_collar', 'scarredSteel', 0.08, 0.09, 0.08, 6, { p: [ix, 1.92, iz] });
      f.cyl('insulator_core', 'crackedCeramic', 0.042, 0.048, 0.62, 6, { p: [ix, 2.26, iz] });
      for (let s = 0; s < 4; s++) {
        f.cyl('insulator_shed', 'crackedCeramic', 0.095 - s * 0.008, 0.105 - s * 0.008, 0.045, 6, {
          p: [ix, 2.05 + s * 0.14, iz],
        });
      }
      f.cyl('terminal_lug', 'oxidizedCopper', 0.032, 0.036, 0.12, 6, { p: [ix, 2.61, iz] });
    }
  }

  // Overhead steel busbar gantry & braided cross-conductors
  for (const gx of [-1.32, 0.64]) {
    f.box('gantry_upright', 'darkIron', 0.1, 2.58, 0.12, { p: [gx, 1.56, 0.22] });
    f.strut('gantry_brace', 'rustedIron', [gx, 2.15, -0.25], [gx, 2.78, 0.22], 0.03, 6);
  }
  f.box('gantry_crossbar', 'scarredSteel', 2.16, 0.1, 0.14, { p: [-0.34, 2.86, 0.22] });
  for (const bz of [0.16, 0.28]) {
    f.tube(
      'busbar_braid',
      'braidedCable',
      [
        [-1.12, 2.65, bz],
        [-0.5, 2.56, bz],
        [0.16, 2.65, bz],
        [0.44, 2.58, bz],
      ],
      0.024,
      8,
      4,
    );
  }

  // Two battered 55-gallon industrial oil drums strapped on the right platform
  for (const [dx, dz, mat] of [
    [1.06, -0.34, 'drumOlive'],
    [1.1, 0.36, 'rustedIron'],
  ]) {
    f.cyl('oil_drum', mat, 0.28, 0.28, 0.86, 10, { p: [dx, 0.63, dz] });
    for (const ry of [0.24, 0.5, 0.76, 1.03]) {
      f.torus('drum_rib', 'darkIron', 0.282, 0.018, 4, 8, {
        p: [dx, ry, dz],
        r: [Math.PI / 2, 0, 0],
      });
    }
    f.cyl('drum_bung', 'oxidizedCopper', 0.032, 0.032, 0.06, 6, { p: [dx + 0.12, 1.08, dz + 0.08] });
  }
  f.box('drum_strap', 'scarredSteel', 0.06, 0.08, 1.38, { p: [0.84, 0.66, 0.01] });

  // Heavy braided iron conduits snaking from tanks into front relay junction box
  f.box('relay_box', 'surveyPlate', 0.44, 0.62, 0.24, { p: [-0.35, 0.74, 0.74] });
  f.tube(
    'conduit_left',
    'braidedCable',
    [
      [-0.86, 0.52, 0.45],
      [-0.88, 0.32, 0.78],
      [-0.52, 0.56, 0.78],
    ],
    0.042,
    8,
    4,
  );
  f.tube(
    'conduit_right',
    'braidedCable',
    [
      [0.16, 0.52, 0.45],
      [0.2, 0.34, 0.82],
      [-0.16, 0.56, 0.78],
    ],
    0.042,
    8,
    4,
  );
  f.tube(
    'conduit_drum_feed',
    'braidedCable',
    [
      [0.98, 0.94, 0.32],
      [0.72, 0.88, 0.64],
      [0.52, 0.44, 0.56],
      [0.18, 0.46, 0.48],
    ],
    0.028,
    8,
    4,
  );

  // Pinpoint hooded amber fault diode on relay box
  f.hoodedDiode('relay_diode', 'diodeAmber', [-0.35, 1.1, 0.76], [0, 0, 0]);
  return f;
}

// ---------------------------------------------------------------------------
// 3. grit_concrete_sluice — Brutalist drainage sluice gate & spillway wheel
// ---------------------------------------------------------------------------
function buildGritConcreteSluice() {
  const f = new GritLandmarkForge('grit_concrete_sluice');

  // Submerged concrete culvert apron + dark soot drainage throat
  f.box('culvert_apron', 'castConcrete', 3.24, 0.16, 2.24, { p: [0, 0.08, 0] });
  f.box('channel_bed', 'voidSoot', 1.48, 0.08, 2.26, { p: [0, 0.15, 0] });
  f.box('spillway_apron_stain', 'waterlineStain', 1.54, 0.06, 2.22, { p: [0, 0.19, 0] });

  // Twin massive weathered concrete piers with dark wet waterline stain at base
  for (const sx of [-1.06, 1.06]) {
    // Wet waterline lower pier block (y = 0.16..1.16)
    f.chamferBox('pier_wet_base', 'waterlineStain', 0.78, 1.02, 1.78, 0.035, { p: [sx, 0.67, 0] });
    // Dry pitted concrete upper pier shaft (y = 1.16..2.88)
    f.chamferBox('pier_upper', 'weatheredConcrete', 0.72, 1.74, 1.52, 0.035, { p: [sx, 2.02, 0] });
    // Angled cutwater concrete buttress facing upstream (+Z) & downstream (-Z)
    f.extrude(
      'pier_buttress',
      'castConcrete',
      [
        [-0.86, 0.16],
        [0.86, 0.16],
        [0.64, 1.45],
        [0.52, 2.86],
        [-0.52, 2.86],
        [-0.64, 1.45],
      ],
      0.24,
      0.02,
      { p: [sx, 0, 0], r: [0, Math.PI / 2, 0] },
    );
    // Top concrete pier capstones
    f.chamferBox('pier_cap', 'castConcrete', 0.84, 0.18, 1.62, 0.025, { p: [sx, 2.96, 0] });
  }

  // Heavy overhead concrete lintel beam & steel hoist catwalk deck
  f.chamferBox('sluice_lintel', 'castConcrete', 2.86, 0.44, 0.96, 0.03, { p: [0, 2.96, 0] });
  f.box('hoist_deck', 'scarredSteel', 1.88, 0.1, 1.24, { p: [0, 3.22, 0] });

  // Vertical iron sluice guide channels bolted to inner pier faces
  for (const gx of [-0.67, 0.67]) {
    f.box('gate_guide_rail', 'darkIron', 0.12, 2.66, 0.22, { p: [gx, 1.48, 0.08] });
  }

  // Heavy ribbed cast-iron sluice gate slab (partially raised to expose dark culvert throat)
  f.box('sluice_gate_leaf', 'darkIron', 1.32, 1.42, 0.14, { p: [0, 1.24, 0.08] });
  f.box('gate_waterline', 'waterlineStain', 1.33, 0.46, 0.15, { p: [0, 0.76, 0.08] });
  for (const ry of [0.68, 1.04, 1.42, 1.78]) {
    f.box('gate_rib', 'rustedIron', 1.28, 0.07, 0.2, { p: [0, ry, 0.08] });
  }

  // Twin vertical threaded rack stems rising into central hoist gearbox pedestal
  for (const rx of [-0.34, 0.34]) {
    f.cyl('rack_stem', 'rebarSteel', 0.042, 0.042, 1.68, 6, { p: [rx, 2.68, 0.08] });
    f.box('stem_collar', 'rustedIron', 0.16, 0.08, 0.16, { p: [rx, 1.94, 0.08] });
  }

  // Hoist gearbox housing + chipped hazard stencil plate on top bridge
  f.chamferBox('gearbox_body', 'darkIron', 0.92, 0.46, 0.48, 0.02, { p: [0, 3.48, 0.08] });
  f.box('gearbox_plate', 'hazardEnamel', 0.66, 0.2, 0.04, { p: [0, 3.48, 0.33] });

  // Large spoked rusted iron spillway handwheel mounted prominently on front gearbox shaft
  const wy = 3.58;
  const wz = 0.56;
  f.cyl('wheel_axle', 'scarredSteel', 0.055, 0.055, 0.28, 8, { p: [0, wy, 0.4], r: ALONG_Z });
  f.torus('spillway_wheel_rim', 'rustedIron', 0.42, 0.044, 6, 14, { p: [0, wy, wz] });
  f.cyl('spillway_wheel_hub', 'darkIron', 0.09, 0.09, 0.12, 8, { p: [0, wy, wz], r: ALONG_Z });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    f.cyl('wheel_spoke', 'rustedIron', 0.022, 0.022, 0.78, 6, {
      p: [0, wy, wz],
      r: [0, 0, a],
    });
  }
  f.cyl('wheel_crank_handle', 'scarredSteel', 0.024, 0.024, 0.16, 6, {
    p: [0.38, wy + 0.18, wz + 0.08],
    r: ALONG_Z,
  });

  // Lower culvert trash-rack rebar grate bars + side rusted service rungs
  for (let i = -3; i <= 3; i++) {
    f.cyl('trash_rack_bar', 'rebarSteel', 0.022, 0.022, 0.52, 6, {
      p: [i * 0.19, 0.38, 0.88],
      r: [0.24, 0, 0],
    });
  }
  for (let r = 0; r < 5; r++) {
    f.box('pier_rung', 'rustedIron', 0.06, 0.028, 0.36, { p: [1.46, 0.9 + r * 0.42, 0] });
  }

  // Survey datum plate + pinpoint hooded crimson flood-level diode on right pier face
  f.box('pier_datum_plate', 'surveyPlate', 0.38, 0.46, 0.06, { p: [1.06, 2.25, 0.78] });
  f.hoodedDiode('sluice_diode', 'diodeCrimson', [1.06, 2.56, 0.8], [0, 0, 0]);
  return f;
}

// ---------------------------------------------------------------------------
// 4. grit_rebar_obelisk — Fractured concrete monolith & exposed rebar cage
// ---------------------------------------------------------------------------
function buildGritRebarObelisk() {
  const f = new GritLandmarkForge('grit_rebar_obelisk');

  // Heavy cracked cast-concrete foundation pad & spalled step tier
  f.chamferBox('obelisk_pad', 'castConcrete', 2.08, 0.28, 2.08, 0.04, { p: [0, 0.14, 0] });
  f.chamferBox('obelisk_plinth', 'weatheredConcrete', 1.52, 0.34, 1.52, 0.04, {
    p: [0, 0.44, 0],
    r: [0, 0.08, 0],
  });
  // Base tie-down iron anchor shoes
  for (const [ax, az] of [
    [-0.78, 0.78],
    [0.78, 0.78],
    [-0.78, -0.78],
    [0.78, -0.78],
  ]) {
    f.box('base_anchor_shoe', 'darkIron', 0.18, 0.24, 0.18, { p: [ax, 0.4, az] });
  }

  // Lower fractured cast-concrete shaft (y = 0.60..2.12) with jagged stepped shear blocks
  f.chamferBox('lower_monolith_core', 'weatheredConcrete', 0.96, 1.38, 0.92, 0.03, { p: [0, 1.28, 0] });
  f.box('lower_fracture_tooth_l', 'castConcrete', 0.42, 0.38, 0.44, {
    p: [-0.22, 2.04, 0.16],
    r: [0.12, 0.18, -0.14],
  });
  f.box('lower_fracture_tooth_r', 'weatheredConcrete', 0.38, 0.28, 0.46, {
    p: [0.24, 1.98, -0.18],
    r: [-0.14, -0.12, 0.16],
  });

  // Upper sheared concrete monolith crown suspended on rebar cage (y = 2.66..4.35)
  f.chamferBox('upper_monolith_core', 'castConcrete', 0.78, 1.52, 0.76, 0.035, {
    p: [0.04, 3.52, -0.02],
    r: [0.04, 0.06, -0.05],
  });
  f.box('upper_fracture_tooth', 'weatheredConcrete', 0.38, 0.32, 0.38, {
    p: [-0.16, 2.74, 0.14],
    r: [0.18, 0.22, 0.12],
  });
  f.chamferBox('upper_crown_cap', 'weatheredConcrete', 0.62, 0.34, 0.6, 0.03, {
    p: [0.07, 4.34, -0.05],
    r: [0.04, 0.06, -0.05],
  });

  // Exposed core rebar cage spanning the fractured concrete gap (8 vertical rods + 4 stirrup hoops)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const rad = i % 2 === 0 ? 0.34 : 0.3;
    const rx = Math.cos(a) * rad;
    const rz = Math.sin(a) * rad;
    const bendX = (i % 2 === 0 ? 0.07 : -0.05) * Math.cos(a);
    const bendZ = (i % 2 === 0 ? 0.07 : -0.05) * Math.sin(a);
    f.tube(
      'rebar_cage_rod',
      i % 3 === 0 ? 'rustedIron' : 'rebarSteel',
      [
        [rx, 1.68, rz],
        [rx + bendX, 2.28, rz + bendZ],
        [rx + 0.04, 2.98, rz - 0.02],
      ],
      0.024,
      6,
      5,
    );
  }
  // Horizontal rebar stirrup tie hoops around exposed cage
  for (const hy of [1.96, 2.2, 2.44, 2.66]) {
    f.torus('rebar_stirrup', 'rustedIron', 0.35, 0.016, 4, 8, {
      p: [0.02, hy, 0],
      r: [Math.PI / 2, 0.04, 0],
    });
  }

  // Violently twisted outrigger rebar strands protruding from sheared concrete
  f.tube(
    'twisted_rebar_outrigger_a',
    'rebarSteel',
    [
      [-0.28, 1.95, 0.28],
      [-0.58, 2.18, 0.44],
      [-0.74, 2.48, 0.22],
      [-0.54, 2.72, 0.04],
    ],
    0.022,
    8,
    5,
  );
  f.tube(
    'twisted_rebar_outrigger_b',
    'rustedIron',
    [
      [0.3, 2.84, -0.2],
      [0.64, 2.64, -0.34],
      [0.72, 2.32, -0.1],
      [0.52, 2.16, 0.16],
    ],
    0.022,
    8,
    5,
  );

  // Heavy bolted steel survey plates & splice straps across concrete faces
  f.box('survey_plate_front', 'surveyPlate', 0.66, 0.54, 0.07, { p: [0, 1.32, 0.48] });
  f.box('survey_hazard_trim', 'hazardEnamel', 0.62, 0.09, 0.08, { p: [0, 1.08, 0.48] });
  f.box('survey_plate_upper', 'scarredSteel', 0.56, 0.64, 0.07, {
    p: [0.04, 3.62, 0.39],
    r: [0.04, 0.06, -0.05],
  });
  for (const bx of [-0.26, 0.26]) {
    for (const by of [1.14, 1.52]) {
      f.cyl('plate_hex_bolt', 'rustedIron', 0.025, 0.025, 0.06, 6, { p: [bx, by, 0.52], r: ALONG_Z });
    }
  }
  // Vertical bolted steel splice straps bridging across the fracture zone on left/right flanks
  for (const sx of [-0.46, 0.48]) {
    f.box('splice_strap', 'darkIron', 0.07, 1.48, 0.2, { p: [sx, 2.42, 0], r: [0, 0, -0.03] });
    for (const by of [1.82, 2.98]) {
      f.cyl('strap_bolt', 'scarredSteel', 0.026, 0.026, 0.08, 6, { p: [sx * 1.08, by, 0], r: ALONG_X });
    }
  }

  // Spalled concrete rubble chunks resting on plinth + braided ground cable
  f.box('spalled_rubble_a', 'weatheredConcrete', 0.32, 0.18, 0.26, {
    p: [-0.62, 0.36, 0.54],
    r: [0.18, 0.42, 0.24],
  });
  f.box('spalled_rubble_b', 'castConcrete', 0.26, 0.15, 0.22, {
    p: [0.58, 0.34, -0.52],
    r: [-0.22, 0.65, -0.14],
  });
  f.tube(
    'survey_ground_cable',
    'braidedCable',
    [
      [0.24, 1.24, 0.5],
      [0.44, 0.72, 0.68],
      [0.72, 0.36, 0.76],
    ],
    0.024,
    8,
    5,
  );

  // Recessed hooded amber survey diode on upper survey plate
  f.hoodedDiode('survey_diode', 'diodeAmber', [0.04, 3.88, 0.44], [0.04, 0.06, -0.05]);
  return f;
}

// ---------------------------------------------------------------------------
// Catalog + Export -> Atlas Inject -> Optimize (Meshopt + WebP) -> Validate
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'grit_ventilation_shaft', build: buildGritVentilationShaft },
  { id: 'grit_transformer_bank', build: buildGritTransformerBank },
  { id: 'grit_concrete_sluice', build: buildGritConcreteSluice },
  { id: 'grit_rebar_obelisk', build: buildGritRebarObelisk },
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

  const atlas = await buildGritLandmarkAtlas();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-landmarks-grit-'));

  try {
    const results = [];
    for (const entry of CATALOG) {
      const forge = entry.build();
      forge.groundCenter();
      const { scene, totalTris, matCount } = forge.buildScene();

      if (totalTris > TRI_BUDGET) {
        throw new Error(`${entry.id} raw triangles (${totalTris}) exceed budget (${TRI_BUDGET})`);
      }
      if (matCount > 1) {
        throw new Error(`${entry.id} material count (${matCount}) exceeds 1`);
      }

      const rawBytes = await exportWithGLTFExporter(scene);
      disposeScene(scene);

      const rawPath = path.join(tmpDir, `${entry.id}.raw.glb`);
      const texPath = path.join(tmpDir, `${entry.id}.tex.glb`);
      const outPath = path.join(OUT_DIR, `${entry.id}.glb`);
      fs.writeFileSync(rawPath, rawBytes);

      const doc = await io.read(rawPath);
      const emissiveExt = doc.createExtension(KHRMaterialsEmissiveStrength);
      for (const mat of doc.getRoot().listMaterials()) {
        const baseTex = doc
          .createTexture('grit_landmark_baseColor')
          .setImage(atlas.baseColorPng)
          .setMimeType('image/png');
        const mrTex = doc
          .createTexture('grit_landmark_metallicRoughness')
          .setImage(atlas.mrPng)
          .setMimeType('image/png');
        const normTex = doc
          .createTexture('grit_landmark_normal')
          .setImage(atlas.normalPng)
          .setMimeType('image/png');
        const emTex = doc
          .createTexture('grit_landmark_emissive')
          .setImage(atlas.emissivePng)
          .setMimeType('image/png');

        const strength = emissiveExt.createEmissiveStrength().setEmissiveStrength(1.25);
        mat
          .setBaseColorFactor([1, 1, 1, 1])
          .setRoughnessFactor(1.0)
          .setMetallicFactor(1.0)
          .setBaseColorTexture(baseTex)
          .setMetallicRoughnessTexture(mrTex)
          .setNormalTexture(normTex)
          .setNormalScale(0.85)
          .setEmissiveFactor([1, 1, 1])
          .setEmissiveTexture(emTex)
          .setExtension('KHR_materials_emissive_strength', strength);
      }
      await io.write(texPath, doc);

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

      const valOut = execFileSync(CLI, ['validate', outPath], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      if (!/No errors found/.test(valOut)) {
        throw new Error(`Validation failed for ${outPath}:\n${valOut}`);
      }

      const lintOut = execFileSync(process.execPath, [ASSET_LINT, outPath, 'prop'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      if (!/\bOK\b/.test(lintOut)) {
        throw new Error(`asset-lint failed for ${outPath}:\n${lintOut}`);
      }

      const finalDoc = await io.read(outPath);
      const report = inspect(finalDoc);
      const tris = Math.round(report.scenes.properties.reduce((sum, s) => sum + s.renderVertexCount / 3, 0));
      const materials = report.materials.properties.length;
      const kb = Number((fs.statSync(outPath).size / 1024).toFixed(2));
      const bboxMin = report.scenes.properties[0]?.bboxMin ?? [0, 0, 0];
      const bboxMax = report.scenes.properties[0]?.bboxMax ?? [0, 0, 0];

      if (tris > TRI_BUDGET) {
        throw new Error(`${entry.id} optimized triangles (${tris}) exceed budget (${TRI_BUDGET})`);
      }
      if (Math.abs(bboxMin[1]) > 0.05) {
        throw new Error(`${entry.id} pivot not on ground (minY=${bboxMin[1]})`);
      }

      results.push({
        id: entry.id,
        file: path.relative(ROOT, outPath),
        tris,
        mats: materials,
        kb,
        minY: Number(bboxMin[1].toFixed(4)),
        maxY: Number(bboxMax[1].toFixed(4)),
        validate: '0 errors',
        lint: 'OK',
      });
      console.log(
        `[forge-landmarks-grit] ${entry.id}.glb | ${tris}/${TRI_BUDGET} tris | ${materials} mat | ${kb} KB | y=${bboxMin[1].toFixed(4)}..${bboxMax[1].toFixed(4)} | validate=0 errors | lint=OK`,
      );
    }

    console.log('\nSummary:');
    console.table(results);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

await main();
