#!/usr/bin/env node
/**
 * Deterministic Brutalist Architectural Landmark GLB Forge for Collex (`Collex-2hx`).
 *
 * Generates 4 validated, Meshopt + WebP compressed architectural landmark GLBs in
 * `public/assets/landmarks/`:
 *  1. grit_arch_buttress.glb      — sloped cast-concrete brutalist wall buttress with bolted iron tie-plates & rain streak recesses
 *  2. grit_arch_catwalk_pylon.glb — elevated rusted steel gantry/catwalk support pylon with caged access ladder & concrete footing
 *  3. grit_arch_bulkhead_door.glb — heavy sealed industrial blast bulkhead frame with manual iron wheel lock & weathered hazard bars
 *  4. grit_arch_drain_culvert.glb — recessed brutalist storm-drain culvert arch with heavy iron bar grating & dark waterline stain
 *
 * Budget & conventions (`MOOD.md` + `DESIGN.md` + `Collex-2hx`):
 *  - <= 2,500 tris each, 1 shared 512x512 4x4 PBR + normal + pinpoint hooded-diode emissive atlas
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
const TRI_BUDGET = 2500;
const ATLAS_SIZE = 512;

const ALONG_X = [0, 0, -Math.PI / 2];
const ALONG_Z = [Math.PI / 2, 0, 0];

// ---------------------------------------------------------------------------
// Single 4x4 Brutalist PBR + Normal + Pinpoint-Diode Atlas (`grit_arch_atlas`)
// ---------------------------------------------------------------------------
const SUB_MATERIALS = {
  // Row 0: Concrete, wet waterline stain & soot interiors
  castConcrete: { mat: 'grit_arch_atlas', col: 0, row: 0 },
  weatheredConcrete: { mat: 'grit_arch_atlas', col: 1, row: 0 },
  waterlineStain: { mat: 'grit_arch_atlas', col: 2, row: 0 },
  voidSoot: { mat: 'grit_arch_atlas', col: 3, row: 0 },

  // Row 1: Forged iron, scarred plate steel, flaky rust & deformed rebar
  darkIron: { mat: 'grit_arch_atlas', col: 0, row: 1 },
  scarredSteel: { mat: 'grit_arch_atlas', col: 1, row: 1 },
  rustedIron: { mat: 'grit_arch_atlas', col: 2, row: 1 },
  rebarSteel: { mat: 'grit_arch_atlas', col: 3, row: 1 },

  // Row 2: Braided conduit, cracked insulator ceramic, oxidized copper & chipped hazard stencil
  braidedCable: { mat: 'grit_arch_atlas', col: 0, row: 2 },
  crackedCeramic: { mat: 'grit_arch_atlas', col: 1, row: 2 },
  oxidizedCopper: { mat: 'grit_arch_atlas', col: 2, row: 2 },
  hazardEnamel: { mat: 'grit_arch_atlas', col: 3, row: 2 },

  // Row 3: Industrial drum paint, survey datum plate & tiny hooded warning diodes
  drumOlive: { mat: 'grit_arch_atlas', col: 0, row: 3 },
  surveyPlate: { mat: 'grit_arch_atlas', col: 1, row: 3 },
  diodeAmber: { mat: 'grit_arch_atlas', col: 2, row: 3 },
  diodeCrimson: { mat: 'grit_arch_atlas', col: 3, row: 3 },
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

async function buildGritArchAtlas() {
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

class GritArchForge {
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

  cyl(part, mat, rTop, rBot, h, seg = 6, xform) {
    return this.add(part, mat, new THREE.CylinderGeometry(rTop, rBot, h, seg, 1), xform);
  }

  torus(part, mat, r, tube, radialSeg = 4, tubularSeg = 10, xform) {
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
      curveSegments: 1,
    });
    g.translate(0, 0, -depth / 2);
    return this.add(part, mat, g, xform);
  }

  tube(part, mat, pts, radius, tubularSeg = 8, radialSeg = 5, closed = false, xform) {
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
      name: 'grit_arch_atlas',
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
// 1. grit_arch_buttress — Sloped cast-concrete brutalist wall buttress
// ---------------------------------------------------------------------------
function buildGritArchButtress() {
  const f = new GritArchForge('grit_arch_buttress');

  // Heavy cast-concrete footing & damp waterline base plinth
  f.chamferBox('footing_pad', 'castConcrete', 2.86, 0.24, 2.66, 0.035, { p: [0, 0.12, 0.06] });
  f.box('footing_wet_skirt', 'waterlineStain', 2.48, 0.28, 2.28, { p: [0, 0.36, 0] });

  // Main rear vertical concrete wall spine (-Z) with stepped crown coping
  f.chamferBox('wall_spine_lower', 'weatheredConcrete', 2.38, 1.95, 0.72, 0.03, { p: [0, 1.44, -0.72] });
  f.chamferBox('wall_spine_upper', 'castConcrete', 2.28, 1.85, 0.66, 0.03, { p: [0, 3.24, -0.74] });
  f.chamferBox('crown_coping', 'castConcrete', 2.54, 0.22, 1.12, 0.03, { p: [0, 4.22, -0.52] });

  // Twin massive sloped brutalist concrete buttress fins projecting toward +Z
  for (const bx of [-0.72, 0.72]) {
    f.extrude(
      'buttress_fin',
      'castConcrete',
      [
        [-0.46, 0.44],
        [1.18, 0.44],
        [1.06, 1.12],
        [0.64, 2.62],
        [0.18, 4.14],
        [-0.46, 4.14],
      ],
      0.48,
      0.025,
      { p: [bx, 0, 0], r: [0, -Math.PI / 2, 0] },
    );

    // Rain-streak recessed vertical channel carved into front slope & outer flank
    f.box('rain_recess_back', 'voidSoot', 0.22, 2.86, 0.08, {
      p: [bx, 2.22, 0.72],
      r: [-0.26, 0, 0],
    });
    f.box('rain_streak_stain', 'waterlineStain', 0.28, 1.56, 0.1, {
      p: [bx, 1.18, 0.99],
      r: [-0.24, 0, 0],
    });
    // Drip overhang sill cap at top of rain recess + iron weep scupper at bottom
    f.box('drip_lip', 'weatheredConcrete', 0.36, 0.12, 0.24, { p: [bx, 3.68, 0.36] });
    f.cyl('weep_scupper', 'rustedIron', 0.045, 0.045, 0.22, 6, { p: [bx, 0.54, 1.14], r: ALONG_Z });
  }

  // Deep central rain-streak alcove & soot shadow flute between the twin fins
  f.box('center_recess_wall', 'weatheredConcrete', 0.96, 3.6, 0.38, { p: [0, 2.28, -0.22] });
  for (const rx of [-0.24, 0.24]) {
    f.box('center_rain_flute', 'voidSoot', 0.16, 3.2, 0.12, { p: [rx, 2.22, -0.02] });
    f.box('center_rain_stain', 'waterlineStain', 0.22, 1.35, 0.14, { p: [rx, 1.06, 0.0] });
  }
  f.box('center_drip_sill', 'castConcrete', 0.98, 0.18, 0.34, { p: [0, 3.88, -0.02] });
  f.box('center_mid_tie_beam', 'weatheredConcrete', 1.96, 0.26, 0.44, { p: [0, 2.15, 0.22] });

  // Bolted iron tie-plates clamping the sloped concrete joints + hex bolts
  for (const bx of [-0.72, 0.72]) {
    // Lower base shoe tie-plate
    f.box('footing_tie_plate', 'darkIron', 0.62, 0.34, 0.24, { p: [bx, 0.56, 1.12] });
    for (const dx of [-0.2, 0.2]) {
      f.cyl('shoe_bolt', 'rustedIron', 0.028, 0.028, 0.08, 6, { p: [bx + dx, 0.56, 1.24], r: ALONG_Z });
    }
    // Mid-elevation outer cheek tie-plates
    for (const [py, pz] of [
      [1.48, 0.38],
      [2.86, -0.06],
    ]) {
      const sideX = bx < 0 ? bx - 0.27 : bx + 0.27;
      f.box('flank_tie_plate', 'scarredSteel', 0.06, 0.44, 0.52, { p: [sideX, py, pz] });
      for (const dz of [-0.16, 0.16]) {
        f.cyl('flank_bolt', 'rustedIron', 0.024, 0.024, 0.08, 6, {
          p: [sideX + (bx < 0 ? -0.03 : 0.03), py, pz + dz],
          r: ALONG_X,
        });
      }
    }
  }

  // Central horizontal bolted iron tie-plate + chipped hazard bar + tension rods
  f.box('center_tie_plate', 'darkIron', 1.28, 0.38, 0.1, { p: [0, 2.15, 0.46] });
  f.box('center_hazard_bar', 'hazardEnamel', 0.88, 0.09, 0.05, { p: [0, 2.15, 0.52] });
  for (const tx of [-0.52, 0.52]) {
    for (const ty of [2.03, 2.27]) {
      f.cyl('center_plate_bolt', 'rustedIron', 0.026, 0.026, 0.07, 6, {
        p: [tx, ty, 0.52],
        r: ALONG_Z,
      });
    }
  }
  // Diagonal iron tension rods bridging footing to mid tie-beam
  for (const rx of [-0.38, 0.38]) {
    f.strut('tension_rod', 'rebarSteel', [rx, 0.5, 1.06], [rx, 2.04, 0.48], 0.028, 6);
    f.box('turnbuckle', 'rustedIron', 0.09, 0.18, 0.09, { p: [rx, 1.28, 0.77], r: [-0.36, 0, 0] });
  }

  // Rear concrete tie-beam & survey datum plate + pinpoint hooded amber diode
  f.box('rear_tie_plate', 'darkIron', 1.62, 0.24, 0.08, { p: [0, 2.48, -1.08] });
  f.box('buttress_datum_plate', 'surveyPlate', 0.42, 0.46, 0.06, { p: [0, 3.35, -0.39] });
  f.hoodedDiode('buttress_diode', 'diodeAmber', [0, 3.68, -0.37], [0, 0, 0]);
  return f;
}

// ---------------------------------------------------------------------------
// 2. grit_arch_catwalk_pylon — Elevated rusted steel gantry/catwalk pylon
// ---------------------------------------------------------------------------
function buildGritArchCatwalkPylon() {
  const f = new GritArchForge('grit_arch_catwalk_pylon');

  // Heavy cast-concrete stepped footing + damp base stain
  f.chamferBox('pylon_footing', 'castConcrete', 2.34, 0.32, 2.24, 0.04, { p: [0, 0.16, 0] });
  f.chamferBox('pylon_plinth', 'waterlineStain', 1.76, 0.24, 1.66, 0.03, { p: [0, 0.42, 0] });

  // 4 corner baseplates + anchor bolts + battered rusted-steel pylon columns
  const botCorners = [
    [-0.64, -0.58],
    [0.64, -0.58],
    [-0.64, 0.58],
    [0.64, 0.58],
  ];
  const topCorners = [
    [-0.48, -0.44],
    [0.48, -0.44],
    [-0.48, 0.44],
    [0.48, 0.44],
  ];
  for (let i = 0; i < 4; i++) {
    const [bx, bz] = botCorners[i];
    const [tx, tz] = topCorners[i];
    f.box('base_shoe', 'scarredSteel', 0.26, 0.08, 0.26, { p: [bx, 0.56, bz] });
    f.cyl('shoe_anchor_bolt', 'rustedIron', 0.025, 0.025, 0.08, 6, {
      p: [bx + (bx < 0 ? -0.07 : 0.07), 0.62, bz + (bz < 0 ? -0.07 : 0.07)],
    });
    f.strut(
      'pylon_leg',
      i % 2 === 0 ? 'darkIron' : 'rustedIron',
      [bx, 0.56, bz],
      [tx, 3.68, tz],
      0.072,
      6,
      false,
    );
  }

  // Horizontal steel tie-girders & diagonal X-bracing across 2 structural bays
  for (const [hy, hw, hd] of [
    [1.62, 1.26, 1.14],
    [2.68, 1.14, 1.02],
  ]) {
    for (const sz of [-hd / 2, hd / 2]) {
      f.box('bay_girder_x', 'darkIron', hw, 0.1, 0.09, { p: [0, hy, sz] });
    }
    for (const sx of [-hw / 2, hw / 2]) {
      f.box('bay_girder_z', 'rustedIron', 0.09, 0.1, hd, { p: [sx, hy, 0] });
    }
  }
  // X-braces on left (-X), right (+X), and back (-Z) bays
  f.strut('brace_back_a', 'rustedIron', [-0.6, 0.64, -0.55], [0.55, 1.62, -0.52], 0.026, 5);
  f.strut('brace_back_b', 'scarredSteel', [0.6, 0.64, -0.55], [-0.55, 1.62, -0.52], 0.026, 5);
  f.strut('brace_back_c', 'rustedIron', [-0.55, 1.62, -0.52], [0.5, 2.68, -0.47], 0.026, 5);
  f.strut('brace_back_d', 'scarredSteel', [0.55, 1.62, -0.52], [-0.5, 2.68, -0.47], 0.026, 5);
  for (const sx of [-1, 1]) {
    const xb = sx * 0.61;
    const xm = sx * 0.54;
    const xt = sx * 0.49;
    f.strut('brace_side_a', 'rustedIron', [xb, 0.64, -0.52], [xm, 1.62, 0.48], 0.024, 5);
    f.strut('brace_side_b', 'darkIron', [xb, 0.64, 0.52], [xm, 1.62, -0.48], 0.024, 5);
    f.strut('brace_side_c', 'rustedIron', [xm, 1.62, -0.48], [xt, 2.68, 0.43], 0.024, 5);
    f.strut('brace_side_d', 'darkIron', [xm, 1.62, 0.48], [xt, 2.68, -0.43], 0.024, 5);
  }

  // Elevated cantilevered steel gantry/catwalk cross-deck (y = 3.68..3.88)
  for (const gz of [-0.46, 0.46]) {
    f.box('cantilever_ibeam', 'darkIron', 2.94, 0.18, 0.14, { p: [0, 3.68, gz] });
  }
  for (const sx of [-0.88, 0.88]) {
    f.strut('cantilever_knee', 'scarredSteel', [sx * 0.58, 2.7, 0.44], [sx * 1.38, 3.6, 0.44], 0.042, 6);
    f.strut('cantilever_knee', 'scarredSteel', [sx * 0.58, 2.7, -0.44], [sx * 1.38, 3.6, -0.44], 0.042, 6);
  }
  f.box('catwalk_deck', 'surveyPlate', 3.06, 0.08, 1.26, { p: [0, 3.81, 0] });
  f.box('catwalk_toe_f', 'hazardEnamel', 3.06, 0.1, 0.05, { p: [0, 3.89, 0.61] });
  f.box('catwalk_toe_b', 'rustedIron', 3.06, 0.1, 0.05, { p: [0, 3.89, -0.61] });

  // Upper catwalk steel pipe guardrails (opening in front center for ladder landing)
  for (const rx of [-1.48, -0.85, -0.32, 0.32, 0.85, 1.48]) {
    f.cyl('rail_post', 'scarredSteel', 0.022, 0.022, 0.92, 6, { p: [rx, 4.3, -0.6] });
    if (Math.abs(rx) > 0.35) {
      f.cyl('rail_post', 'scarredSteel', 0.022, 0.022, 0.92, 6, { p: [rx, 4.3, 0.6] });
    }
  }
  f.box('top_rail_back', 'rustedIron', 3.02, 0.045, 0.045, { p: [0, 4.74, -0.6] });
  f.box('mid_rail_back', 'darkIron', 3.02, 0.036, 0.036, { p: [0, 4.32, -0.6] });
  for (const sideSign of [-1, 1]) {
    f.box('top_rail_front', 'rustedIron', 1.16, 0.045, 0.045, { p: [sideSign * 0.93, 4.74, 0.6] });
    f.box('mid_rail_front', 'darkIron', 1.16, 0.036, 0.036, { p: [sideSign * 0.93, 4.32, 0.6] });
    f.box('top_rail_end', 'rustedIron', 0.045, 0.045, 1.24, { p: [sideSign * 1.48, 4.74, 0] });
  }

  // Caged access ladder climbing +Z flank from y = 0.48 up to catwalk landing
  const lz = 0.72;
  for (const lx of [-0.24, 0.24]) {
    f.cyl('ladder_rail', 'darkIron', 0.024, 0.024, 3.85, 6, { p: [lx, 2.4, lz] });
  }
  for (let r = 0; r < 10; r++) {
    f.cyl('ladder_rung', 'rustedIron', 0.017, 0.017, 0.48, 6, {
      p: [0, 0.68 + r * 0.34, lz],
      r: ALONG_X,
    });
  }
  // Safety cage hoops + vertical cage guard bars
  for (const cy of [2.05, 2.65, 3.25, 3.85]) {
    f.torus('cage_hoop', 'rustedIron', 0.34, 0.018, 4, 10, {
      p: [0, cy, lz + 0.22],
      r: [Math.PI / 2, 0, 0],
    });
  }
  for (const [cx, cz] of [
    [-0.31, lz + 0.34],
    [0.31, lz + 0.34],
    [0, lz + 0.56],
  ]) {
    f.cyl('cage_stringer', 'darkIron', 0.016, 0.016, 2.02, 5, { p: [cx, 3.04, cz] });
  }

  // Vertical braided power conduit riser + junction box + pinpoint hooded amber diode
  f.tube(
    'pylon_conduit',
    'braidedCable',
    [
      [-0.42, 0.54, 0.48],
      [-0.4, 2.1, 0.44],
      [-0.38, 3.74, 0.36],
    ],
    0.036,
    6,
    5,
  );
  f.box('pylon_junction_box', 'surveyPlate', 0.34, 0.44, 0.18, { p: [-0.95, 4.18, 0.5] });
  f.hoodedDiode('pylon_diode', 'diodeAmber', [-0.95, 4.46, 0.52], [0, 0, 0]);
  return f;
}

// ---------------------------------------------------------------------------
// 3. grit_arch_bulkhead_door — Heavy sealed industrial blast bulkhead frame
// ---------------------------------------------------------------------------
function buildGritArchBulkheadDoor() {
  const f = new GritArchForge('grit_arch_bulkhead_door');

  // Cast-concrete threshold apron + oil/waterline stain + floor seal trench
  f.chamferBox('threshold_pad', 'castConcrete', 3.46, 0.22, 1.86, 0.035, { p: [0, 0.11, 0] });
  f.box('threshold_stain', 'waterlineStain', 2.48, 0.06, 1.54, { p: [0, 0.23, 0.08] });
  f.box('seal_trench', 'voidSoot', 2.04, 0.04, 0.34, { p: [0, 0.24, 0.18] });

  // Massive brutalist concrete bunker surround frame (jamb piers + angled lintel hood)
  for (const sx of [-1.26, 1.26]) {
    f.chamferBox('jamb_wet_base', 'waterlineStain', 0.68, 0.96, 1.38, 0.03, { p: [sx, 0.7, -0.04] });
    f.chamferBox('jamb_pier_upper', 'weatheredConcrete', 0.64, 2.38, 1.26, 0.035, { p: [sx, 2.36, -0.04] });
    // Armored iron jamb bumper & corner collar
    f.box('jamb_armor', 'darkIron', 0.14, 2.94, 0.94, { p: [sx - Math.sign(sx) * 0.28, 1.72, 0.06] });
  }
  f.chamferBox('lintel_beam', 'castConcrete', 3.28, 0.64, 1.34, 0.035, { p: [0, 3.52, -0.02] });
  f.box('lintel_drip_hood', 'weatheredConcrete', 2.96, 0.18, 0.36, { p: [0, 3.24, 0.64] });
  f.box('recess_shadow_cavity', 'voidSoot', 2.04, 2.96, 0.68, { p: [0, 1.72, -0.22] });

  // Heavy sealed industrial blast bulkhead door leaf (recessed inside concrete frame)
  f.chamferBox('bulkhead_leaf', 'darkIron', 1.88, 2.78, 0.24, 0.03, { p: [0, 1.64, 0.04] });
  f.box('bulkhead_armor_plate', 'scarredSteel', 1.56, 2.36, 0.08, { p: [0, 1.64, 0.17] });
  f.box('leaf_waterline_grime', 'waterlineStain', 1.86, 0.56, 0.26, { p: [0, 0.54, 0.04] });

  // Horizontal structural blast ribs & bolted perimeter frame
  for (const ry of [0.84, 2.44]) {
    f.box('door_blast_rib', 'darkIron', 1.78, 0.14, 0.12, { p: [0, ry, 0.21] });
    for (const bx of [-0.74, -0.37, 0.37, 0.74]) {
      f.cyl('rib_bolt', 'rustedIron', 0.024, 0.024, 0.06, 6, { p: [bx, ry, 0.28], r: ALONG_Z });
    }
  }
  // Vertical locking dog-bars radiating from center gearbox to jamb pockets
  for (const sx of [-1, 1]) {
    f.cyl('lock_bar_horiz', 'rebarSteel', 0.03, 0.03, 0.68, 6, { p: [sx * 0.64, 1.64, 0.26], r: ALONG_X });
    f.box('jamb_dog_lug', 'rustedIron', 0.18, 0.2, 0.16, { p: [sx * 0.94, 1.64, 0.24] });
    f.cyl('hinge_knuckle', 'darkIron', 0.07, 0.07, 0.32, 6, { p: [-0.92, ryPos(sx), 0.16] });
  }
  // Additional vertical locking rods up/down
  for (const sy of [-1, 1]) {
    f.cyl('lock_bar_vert', 'rebarSteel', 0.028, 0.028, 0.86, 6, { p: [0, 1.64 + sy * 0.82, 0.26] });
    f.box('top_bot_dog_lug', 'rustedIron', 0.22, 0.18, 0.16, { p: [0, 1.64 + sy * 1.32, 0.22] });
  }

  // Prominent manual cast-iron spoked lock wheel mounted on center gearbox
  const wy = 1.64;
  const wz = 0.44;
  f.cyl('gearbox_hub', 'darkIron', 0.26, 0.28, 0.14, 8, { p: [0, wy, 0.26], r: ALONG_Z });
  f.cyl('wheel_shaft', 'scarredSteel', 0.055, 0.055, 0.2, 8, { p: [0, wy, 0.36], r: ALONG_Z });
  f.torus('wheel_lock_rim', 'rustedIron', 0.4, 0.042, 5, 12, { p: [0, wy, wz] });
  f.cyl('wheel_center_cap', 'darkIron', 0.095, 0.095, 0.1, 8, { p: [0, wy, wz], r: ALONG_Z });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    f.cyl('wheel_spoke', 'rustedIron', 0.022, 0.022, 0.74, 5, {
      p: [0, wy, wz],
      r: [0, 0, a],
    });
  }
  f.cyl('wheel_spin_handle', 'scarredSteel', 0.022, 0.022, 0.14, 6, {
    p: [0.36, wy + 0.18, wz + 0.07],
    r: ALONG_Z,
  });

  // Weathered chipped hazard bars across lintel header & lower kick-guard
  f.box('lintel_hazard_bar', 'hazardEnamel', 2.08, 0.18, 0.08, { p: [0, 3.44, 0.65] });
  for (const hx of [-1.02, 1.02]) {
    f.box('hazard_end_cap', 'darkIron', 0.12, 0.22, 0.12, { p: [hx, 3.44, 0.65] });
  }
  f.box('lower_hazard_bar', 'hazardEnamel', 1.48, 0.11, 0.07, { p: [0, 0.46, 0.21] });
  // Protective knee-high iron crash bollards flanking doorway (+Z)
  for (const bx of [-1.24, 1.24]) {
    f.cyl('crash_bollard', 'darkIron', 0.09, 0.1, 0.72, 6, { p: [bx, 0.54, 0.74] });
    f.cyl('bollard_band', 'hazardEnamel', 0.096, 0.096, 0.12, 6, { p: [bx, 0.74, 0.74] });
  }

  // Survey datum plate & pinpoint hooded crimson lock diode on right concrete jamb
  f.box('bulkhead_datum_plate', 'surveyPlate', 0.36, 0.48, 0.06, { p: [1.26, 2.24, 0.61] });
  f.hoodedDiode('bulkhead_diode', 'diodeCrimson', [1.26, 2.58, 0.63], [0, 0, 0]);
  return f;
}

function ryPos(sx) {
  return sx < 0 ? 1.04 : 2.24;
}

// ---------------------------------------------------------------------------
// 4. grit_arch_drain_culvert — Recessed brutalist storm-drain culvert arch
// ---------------------------------------------------------------------------
function buildGritArchDrainCulvert() {
  const f = new GritArchForge('grit_arch_drain_culvert');

  // Wide concrete spillway apron + dark wet recessed outfall channel
  f.chamferBox('culvert_slab', 'castConcrete', 3.64, 0.2, 2.56, 0.035, { p: [0, 0.1, 0.1] });
  f.box('outfall_bed', 'voidSoot', 1.66, 0.06, 2.48, { p: [0, 0.21, 0.1] });
  f.box('outfall_wet_film', 'waterlineStain', 1.82, 0.04, 2.38, { p: [0, 0.22, 0.12] });

  // Flared brutalist concrete wing-walls channeling runoff out toward +Z
  for (const sx of [-1, 1]) {
    f.extrude(
      'wing_wall',
      'weatheredConcrete',
      [
        [-1.18, 0.2],
        [1.26, 0.2],
        [1.18, 0.96],
        [0.42, 2.04],
        [-0.36, 2.98],
        [-1.18, 2.98],
      ],
      0.42,
      0.025,
      { p: [sx * 1.18, 0, 0.1], r: [0, -Math.PI / 2, 0] },
    );
    // Dark waterline stain band along inner lower wing-wall face
    f.box('wing_waterline', 'waterlineStain', 0.1, 0.78, 2.26, { p: [sx * 0.94, 0.6, 0.12] });
    // Vertical front pilaster rib
    f.box('culvert_pilaster', 'castConcrete', 0.48, 2.9, 0.46, { p: [sx * 1.16, 1.64, -0.14] });
  }

  // Deep recessed brutalist storm-drain culvert arch headwall & barrel vault
  // Arch opening spanned via chamfered brutalist polygonal arch extrude (low tri count, sharp silhouette)
  f.extrude(
    'culvert_headwall',
    'castConcrete',
    [
      [-1.44, 0.2],
      [-0.86, 0.2],
      [-0.86, 1.68],
      [-0.52, 2.26],
      [0.52, 2.26],
      [0.86, 1.68],
      [0.86, 0.2],
      [1.44, 0.2],
      [1.44, 3.12],
      [-1.44, 3.12],
    ],
    1.56,
    0.03,
    { p: [0, 0, -0.44] },
  );
  // Concrete crown parapet & drip overhang lintel
  f.chamferBox('culvert_crown_cap', 'weatheredConcrete', 3.16, 0.26, 1.84, 0.03, { p: [0, 3.24, -0.42] });

  // Pitch-dark recessed culvert tunnel interior + waterline wall stains inside throat
  f.box('culvert_back_void', 'voidSoot', 1.82, 2.24, 0.22, { p: [0, 1.32, -1.16] });
  f.box('culvert_roof_soot', 'voidSoot', 1.76, 0.24, 1.44, { p: [0, 2.34, -0.44] });
  for (const sx of [-0.84, 0.84]) {
    f.box('throat_waterline', 'waterlineStain', 0.08, 0.92, 1.48, { p: [sx, 0.68, -0.42] });
  }

  // Heavy iron bar grating across recessed culvert mouth (frame + vertical bars + cross tie-bars)
  const gz = 0.06;
  f.box('grate_frame_top', 'darkIron', 1.72, 0.12, 0.16, { p: [0, 2.22, gz] });
  f.box('grate_frame_bot', 'darkIron', 1.72, 0.12, 0.16, { p: [0, 0.28, gz] });
  for (const sx of [-0.82, 0.82]) {
    f.box('grate_frame_side', 'darkIron', 0.1, 1.98, 0.16, { p: [sx, 1.25, gz] });
  }
  for (let i = -3; i <= 3; i++) {
    f.cyl('grate_vert_bar', i % 2 === 0 ? 'rebarSteel' : 'rustedIron', 0.03, 0.03, 1.94, 6, {
      p: [i * 0.22, 1.25, gz],
    });
  }
  for (const cy of [0.82, 1.42, 1.92]) {
    f.box('grate_cross_tie', 'darkIron', 1.66, 0.07, 0.1, { p: [0, cy, gz] });
  }
  f.box('grate_lock_clasp', 'scarredSteel', 0.24, 0.2, 0.16, { p: [0, 1.42, gz + 0.03] });

  // Horizontal storm-drain floor trench grate on front apron (+Z) for strong top-down silhouette
  f.box('apron_grate_pit', 'voidSoot', 1.72, 0.06, 0.56, { p: [0, 0.21, 0.86] });
  f.box('apron_grate_frame', 'darkIron', 1.84, 0.07, 0.08, { p: [0, 0.23, 0.56] });
  f.box('apron_grate_frame', 'darkIron', 1.84, 0.07, 0.08, { p: [0, 0.23, 1.16] });
  for (let i = -4; i <= 4; i++) {
    f.box('apron_grate_bar', 'rustedIron', 0.045, 0.06, 0.56, { p: [i * 0.19, 0.23, 0.86] });
  }

  // Side overflow weep pipes + rusted maintenance rungs + hazard stripe + flood diode
  for (const sx of [-1, 1]) {
    f.cyl('overflow_pipe', 'darkIron', 0.09, 0.09, 0.34, 6, { p: [sx * 0.96, 1.45, 0.38], r: ALONG_X });
    f.box('overflow_drip_stain', 'waterlineStain', 0.1, 0.98, 0.24, { p: [sx * 0.94, 0.88, 0.38] });
  }
  for (let r = 0; r < 5; r++) {
    f.box('culvert_rung', 'rustedIron', 0.32, 0.03, 0.08, { p: [-1.18, 0.65 + r * 0.44, 0.12] });
  }
  f.box('culvert_hazard_bar', 'hazardEnamel', 1.74, 0.13, 0.06, { p: [0, 2.54, 0.35] });
  f.box('culvert_depth_plate', 'surveyPlate', 0.32, 0.54, 0.06, { p: [1.16, 1.85, 0.12] });
  f.hoodedDiode('culvert_diode', 'diodeCrimson', [1.16, 2.24, 0.13], [0, 0, 0]);
  return f;
}

// ---------------------------------------------------------------------------
// Catalog + Export -> Atlas Inject -> Optimize (Meshopt + WebP) -> Validate
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'grit_arch_buttress', build: buildGritArchButtress },
  { id: 'grit_arch_catwalk_pylon', build: buildGritArchCatwalkPylon },
  { id: 'grit_arch_bulkhead_door', build: buildGritArchBulkheadDoor },
  { id: 'grit_arch_drain_culvert', build: buildGritArchDrainCulvert },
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

  const atlas = await buildGritArchAtlas();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-arch-grit-'));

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
          .createTexture('grit_arch_baseColor')
          .setImage(atlas.baseColorPng)
          .setMimeType('image/png');
        const mrTex = doc
          .createTexture('grit_arch_metallicRoughness')
          .setImage(atlas.mrPng)
          .setMimeType('image/png');
        const normTex = doc
          .createTexture('grit_arch_normal')
          .setImage(atlas.normalPng)
          .setMimeType('image/png');
        const emTex = doc
          .createTexture('grit_arch_emissive')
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
      if (materials !== 1) {
        throw new Error(`${entry.id} material count (${materials}) must be 1`);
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
        `[forge-arch-grit] ${entry.id}.glb | ${tris}/${TRI_BUDGET} tris | ${materials} mat | ${kb} KB | y=${bboxMin[1].toFixed(4)}..${bboxMax[1].toFixed(4)} | validate=0 errors | lint=OK`,
      );
    }

    console.log('\nSummary:');
    console.table(results);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

await main();
