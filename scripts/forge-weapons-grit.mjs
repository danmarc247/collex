#!/usr/bin/env node
/**
 * Deterministic Gritty Brutalist Industrial Weapon GLB Forge for Collex (`Collex-2hx`).
 *
 * Generates 4 validated, Meshopt-compressed weapon GLBs under public/assets/weapons/:
 *  1. grit_rebar_driver.glb     (heavy pneumatic rebar nail-driver rifle, steel cylinder, rusted shroud)
 *  2. grit_rivet_scattergun.glb (chunky twin-chamber industrial rivet scattergun, battered muzzle brake)
 *  3. grit_slag_cutter.glb      (brutalist arc-slag lance/cutter, ceramic rings, braided cable, copper electrodes)
 *  4. grit_conduit_maul.glb     (heavy weighted steel conduit breaker/hammer, counterweight plates, tape grip)
 *
 * Budget & conventions:
 *  - <= 2,500 tris each, 1 shared PBR+normal+emissive atlas material (<= 2 materials & passes `prop` lint)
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
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'weapons');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');
const ASSET_LINT = path.join(ROOT, 'scripts', 'asset-lint.mjs');
const MAX_TRIS = 2500;
const ATLAS_SIZE = 512;

const ALONG_X = [0, 0, -Math.PI / 2];
const ALONG_Z = [Math.PI / 2, 0, 0];

// ---------------------------------------------------------------------------
// Single 4x4 PBR + Normal + Pinpoint-LED Emissive Atlas (`grit_weapon_atlas`)
// ---------------------------------------------------------------------------
const cellBox = (col, row, cols = 4, rows = 4, mx = 0.03, my = 0.03) => [
  col / cols + mx,
  row / rows + my,
  (col + 1) / cols - mx,
  (row + 1) / rows - my,
];

const SUB_MATERIALS = {
  // Row 0: Primary structural metals
  rawWeldedSteel: { mat: 'grit_weapon_atlas', uvBox: cellBox(0, 0) },
  matteGunmetal: { mat: 'grit_weapon_atlas', uvBox: cellBox(1, 0) },
  rustedIron: { mat: 'grit_weapon_atlas', uvBox: cellBox(2, 0) },
  rebarSteel: { mat: 'grit_weapon_atlas', uvBox: cellBox(3, 0) },

  // Row 1: Oxidized alloys, braided conduit, worn tape grip
  oxidizedBrass: { mat: 'grit_weapon_atlas', uvBox: cellBox(0, 1) },
  oxidizedCopper: { mat: 'grit_weapon_atlas', uvBox: cellBox(1, 1) },
  braidedCable: { mat: 'grit_weapon_atlas', uvBox: cellBox(2, 1) },
  wornTapeGrip: { mat: 'grit_weapon_atlas', uvBox: cellBox(3, 1) },

  // Row 2: Insulators, counterweight concrete, chipped hazard paint, gauge glass
  crackedCeramic: { mat: 'grit_weapon_atlas', uvBox: cellBox(0, 2) },
  charredConcrete: { mat: 'grit_weapon_atlas', uvBox: cellBox(1, 2) },
  hazardEnamel: { mat: 'grit_weapon_atlas', uvBox: cellBox(2, 2) },
  smokedGauge: { mat: 'grit_weapon_atlas', uvBox: cellBox(3, 2) },

  // Row 3: Dim pinpoint indicator LEDs & subtle slag tip only
  ledAmber: { mat: 'grit_weapon_atlas', uvBox: cellBox(0, 3, 4, 4, 0.05, 0.05) },
  ledCrimson: { mat: 'grit_weapon_atlas', uvBox: cellBox(1, 3, 4, 4, 0.05, 0.05) },
  ledStatic: { mat: 'grit_weapon_atlas', uvBox: cellBox(2, 3, 4, 4, 0.05, 0.05) },
  slagGlow: { mat: 'grit_weapon_atlas', uvBox: cellBox(3, 3, 4, 4, 0.05, 0.05) },
};

// ---------------------------------------------------------------------------
// Deterministic Noise & Procedural Weathered Brutalist Weapon Atlas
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

async function buildGritWeaponAtlas() {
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
      const scratch = hash2d(Math.floor(lx / 8), ly * 3) > 0.88 ? 1 : 0;

      let r = 48;
      let g = 50;
      let b = 54;
      let rough = 0.72;
      let metal = 0.4;
      let h = 0.5;
      let er = 0;
      let eg = 0;
      let eb = 0;

      if (row === 0 && col === 0) {
        // rawWeldedSteel: brushed & scarred structural steel with dark weld scorch
        const burn = blotch < 0.34 ? -28 : 0;
        const streak = (hash2d(Math.floor(lx / 10), ly) - 0.5) * 24;
        r = 84 + burn + streak + scratch * 26 + micro * 8;
        g = 88 + burn + streak + scratch * 26 + micro * 8;
        b = 94 + burn + streak + scratch * 28 + micro * 8;
        rough = 0.38 + (burn < 0 ? 0.24 : 0) + (1 - fine) * 0.14;
        metal = burn < 0 ? 0.58 : 0.85;
        h = 0.5 + scratch * 0.26 + (fine - 0.5) * 0.18;
      } else if (row === 0 && col === 1) {
        // matteGunmetal: heavy parkerized gunmetal with oil grime & worn edges
        const edgeWear = scratch * 18;
        const grime = blotch < 0.42 ? -10 : 0;
        r = 36 + grime + edgeWear + (fine - 0.5) * 14 + micro * 6;
        g = 38 + grime + edgeWear + (fine - 0.5) * 14 + micro * 6;
        b = 43 + grime + edgeWear + (fine - 0.5) * 15 + micro * 6;
        rough = 0.48 + (1 - fine) * 0.14 - scratch * 0.08;
        metal = 0.78 - (blotch < 0.38 ? 0.12 : 0);
        h = 0.5 + scratch * 0.22 + (fine - 0.5) * 0.2;
      } else if (row === 0 && col === 2) {
        // rustedIron: flaky corroded iron oxide & pitted dark slag scale
        const flake = fine > 0.54 ? 0.28 : -0.18;
        r = 104 * (0.62 + blotch * 0.68) + micro * 14;
        g = 44 * (0.55 + blotch * 0.62) + micro * 8;
        b = 26 * (0.55 + blotch * 0.52) + micro * 6;
        rough = 0.78 + (1 - fine) * 0.15;
        metal = 0.28 + (flake > 0 ? 0.18 : 0);
        h = 0.5 + flake + blotch * 0.24;
      } else if (row === 0 && col === 3) {
        // rebarSteel: diagonal ribbed rebar with oxidized rust crevices
        const rib = Math.sin((lx + ly * 0.65) * 0.55) > 0.32 ? 1 : 0;
        const rustCrevice = rib === 0 && blotch > 0.48 ? 1 : 0;
        r = 48 + rib * 26 + rustCrevice * 28 + micro * 7;
        g = 51 + rib * 27 + rustCrevice * 11 + micro * 7;
        b = 56 + rib * 29 + micro * 7;
        rough = rib ? 0.42 : 0.68;
        metal = rustCrevice ? 0.42 : 0.84;
        h = 0.44 + rib * 0.44 + micro * 0.06;
      } else if (row === 1 && col === 0) {
        // oxidizedBrass: tarnished industrial brass fittings with dark patina
        const patina = blotch < 0.38 ? -26 : 0;
        r = 148 + patina + (fine - 0.5) * 24 + scratch * 18 + micro * 8;
        g = 114 + patina + (fine - 0.5) * 18 + scratch * 14 + micro * 7;
        b = 52 + patina * 0.5 + (fine - 0.5) * 12 + micro * 6;
        rough = 0.42 + (patina < 0 ? 0.22 : 0) + (1 - fine) * 0.12;
        metal = patina < 0 ? 0.58 : 0.84;
        h = 0.5 + scratch * 0.2 + (fine - 0.5) * 0.16;
      } else if (row === 1 && col === 1) {
        // oxidizedCopper: dark tarnished copper with subtle verdigris soot pits
        const verdigris = blotch > 0.68 ? (blotch - 0.68) * 2.5 : 0;
        r = 132 * (1 - verdigris * 0.45) + verdigris * 52 + (fine - 0.5) * 22 + scratch * 18;
        g = 68 * (1 - verdigris * 0.2) + verdigris * 98 + (fine - 0.5) * 16 + scratch * 12;
        b = 42 * (1 - verdigris * 0.2) + verdigris * 78 + (fine - 0.5) * 12;
        rough = 0.44 + verdigris * 0.34 + (1 - fine) * 0.12;
        metal = 0.8 - verdigris * 0.42;
        h = 0.5 + scratch * 0.22 + (fine - 0.5) * 0.2;
      } else if (row === 1 && col === 2) {
        // braidedCable: woven diagonal steel mesh over dark oil-soaked conduit
        const d1 = Math.sin((lx + ly) * 0.62);
        const d2 = Math.sin((lx - ly) * 0.62);
        const weave = Math.max(d1, d2) > 0.25 ? 1 : 0;
        const oil = blotch < 0.45 ? -10 : 0;
        r = 34 + weave * 38 + oil + micro * 5;
        g = 36 + weave * 40 + oil + micro * 5;
        b = 40 + weave * 44 + oil + micro * 5;
        rough = weave ? 0.48 : 0.72;
        metal = weave ? 0.78 : 0.32;
        h = 0.4 + weave * 0.46;
      } else if (row === 1 && col === 3) {
        // wornTapeGrip: grimy diagonal cloth grip tape wrap (charcoal-olive)
        const wrap = Math.sin((lx * 0.35 + ly * 0.85) * 0.55);
        const ridge = wrap > 0.55 ? 8 : wrap < -0.55 ? -8 : 0;
        const grime = blotch < 0.46 ? -14 : 0;
        const weave = (lx + ly) % 3 === 0 ? 4 : -3;
        r = 58 + ridge + grime + weave + micro * 8;
        g = 57 + ridge + grime + weave + micro * 8;
        b = 49 + ridge + grime + weave + micro * 7;
        rough = 0.9 + (1 - fine) * 0.06;
        metal = 0.03;
        h = 0.5 + wrap * 0.28 + weave * 0.02;
      } else if (row === 2 && col === 0) {
        // crackedCeramic: soot-stained off-white industrial insulator ceramic
        const soot = blotch < 0.44 ? -36 : 0;
        const crack = Math.abs(Math.sin(lx * 0.09 + blotch * 3.2) + (qy - 0.5) * 1.1) < 0.04;
        r = 176 + soot + (fine - 0.5) * 18 - (crack ? 60 : 0) + micro * 7;
        g = 174 + soot + (fine - 0.5) * 18 - (crack ? 60 : 0) + micro * 7;
        b = 166 + soot + (fine - 0.5) * 16 - (crack ? 58 : 0) + micro * 7;
        rough = crack ? 0.88 : 0.52 + (soot < 0 ? 0.2 : 0);
        metal = 0.05;
        h = crack ? 0.14 : 0.55 + (fine - 0.5) * 0.14;
      } else if (row === 2 && col === 1) {
        // charredConcrete: dark cast aggregate counterweight slab
        const stain = blotch < 0.44 ? -14 : 0;
        const grit = micro * 16 + (fine - 0.5) * 20;
        r = 62 + stain + grit;
        g = 64 + stain + grit;
        b = 67 + stain + grit;
        rough = 0.9;
        metal = 0.04;
        h = 0.5 + (fine - 0.5) * 0.3 + micro * 0.12;
      } else if (row === 2 && col === 2) {
        // hazardEnamel: heavily chipped faded industrial amber-ochre enamel over bare metal
        const chipped = blotch < 0.34 || scratch > 0;
        if (chipped) {
          r = 62 + micro * 8;
          g = 65 + micro * 8;
          b = 70 + micro * 8;
          rough = 0.48;
          metal = 0.78;
          h = 0.38 + micro * 0.08;
        } else {
          const wear = (blotch - 0.5) * 28 + micro * 8;
          r = 156 + wear;
          g = 104 + wear * 0.7;
          b = 34 + wear * 0.3;
          rough = 0.68 + (1 - fine) * 0.12;
          metal = 0.18;
          h = 0.56 + (fine - 0.5) * 0.14;
        }
      } else if (row === 2 && col === 3) {
        // smokedGauge: dark oil-smudged pressure gauge dial with faint tick lines
        const dx = qx - 0.5;
        const dy = qy - 0.5;
        const rad = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const ring = rad > 0.36 && rad < 0.44;
        const tick = rad > 0.28 && rad < 0.36 && Math.abs(Math.sin(ang * 6)) > 0.95;
        const needle = Math.abs(dy + dx * 0.6) < 0.025 && rad < 0.32 && dx > -0.05;
        const mark = ring || tick || needle;
        r = (mark ? 128 : 20) + (blotch - 0.5) * 14 + micro * 4;
        g = (mark ? 122 : 22) + (blotch - 0.5) * 14 + micro * 4;
        b = (mark ? 104 : 24) + (blotch - 0.5) * 14 + micro * 4;
        rough = 0.22 + blotch * 0.15;
        metal = 0.2;
        h = mark ? 0.52 : 0.48;
      } else {
        // Row 3: Dim pinpoint indicator LEDs & restrained slag glow
        const dx = qx - 0.5;
        const dy = qy - 0.5;
        const d2 = dx * dx + dy * dy;
        const core = Math.exp(-d2 / 0.11);
        rough = 0.32;
        metal = 0.12;
        h = 0.52;

        if (col === 0) {
          // ledAmber
          r = 45 + core * 165;
          g = 28 + core * 102;
          b = 10 + core * 22;
          er = core * 190;
          eg = core * 108;
          eb = core * 18;
        } else if (col === 1) {
          // ledCrimson
          r = 46 + core * 168;
          g = 10 + core * 22;
          b = 12 + core * 30;
          er = core * 195;
          eg = core * 20;
          eb = core * 34;
        } else if (col === 2) {
          // ledStatic
          r = 44 + core * 150;
          g = 52 + core * 160;
          b = 56 + core * 165;
          er = core * 155;
          eg = core * 175;
          eb = core * 180;
        } else {
          // slagGlow
          const hot = Math.max(0, (fbm2d(x * 0.2, y * 0.2, 2) - 0.22) * 1.35) * (0.4 + 0.6 * core);
          r = 48 + hot * 155;
          g = 20 + hot * 58;
          b = 12 + hot * 14;
          er = hot * 170;
          eg = hot * 56;
          eb = hot * 10;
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

  // Derive tangent-space OpenGL normal map from procedural heightfield
  const normBuf = Buffer.alloc(S * S * 4);
  const strength = 2.4;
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
// Deterministic Geometry Builder (UV-mapped into 1 shared atlas material)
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
    const rawU = uv.getX(i);
    const rawV = uv.getY(i);
    // Wrap ExtrudeGeometry world-scale UVs into [0, 1] before packing into atlas cell
    const u = ((rawU % 1) + 1) % 1;
    const v = ((rawV % 1) + 1) % 1;
    uv.setXY(i, u0 + u * (u1 - u0), v0 + v * (v1 - v0));
  }
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') {
      g.deleteAttribute(name);
    }
  }
  return g;
}

class GritWeaponForge {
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

  chamferBox(part, mat, w, h, d, bevel = 0.008, xform) {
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

  cyl(part, mat, rTop, rBot, h, seg = 10, xform) {
    return this.add(part, mat, new THREE.CylinderGeometry(rTop, rBot, h, seg, 1), xform);
  }

  cone(part, mat, r, h, seg = 8, xform) {
    return this.add(part, mat, new THREE.ConeGeometry(r, h, seg, 1), xform);
  }

  icosahedron(part, mat, r, detail = 0, xform) {
    return this.add(part, mat, new THREE.IcosahedronGeometry(r, detail), xform);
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

  tube(part, mat, pts, radius, tubularSeg = 12, radialSeg = 5, closed = false, xform) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return this.add(part, mat, new THREE.TubeGeometry(curve, tubularSeg, radius, radialSeg, closed), xform);
  }

  strut(part, mat, a, b, r, seg = 6) {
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

    const atlasMat = new THREE.MeshStandardMaterial({
      name: 'grit_weapon_atlas',
      color: 0xffffff,
      roughness: 1.0,
      metalness: 1.0,
      emissive: 0xffffff,
      emissiveIntensity: 1.35,
    });

    let totalTris = 0;
    for (const { part, geos } of this.buckets.values()) {
      const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (geos.length > 1) for (const g of geos) g.dispose();
      totalTris += Math.round(geo.attributes.position.count / 3);
      const mesh = new THREE.Mesh(geo, atlasMat);
      mesh.name = part;
      root.add(mesh);
    }

    return { scene, totalTris, matCount: 1 };
  }
}

// ---------------------------------------------------------------------------
// 1. grit_rebar_driver — Heavy pneumatic rebar nail-driver rifle (+Z front)
// ---------------------------------------------------------------------------
function buildGritRebarDriver() {
  const f = new GritWeaponForge('grit_rebar_driver');

  // Skeletal rebar buttstock (-Z) + ribbed rusted iron shoulder pad
  f.strut('buttstock_frame', 'rebarSteel', [0, 0.17, -0.14], [0, 0.18, -0.42], 0.011, 6);
  f.strut('buttstock_frame', 'rebarSteel', [0, 0.09, -0.12], [0, 0.07, -0.42], 0.01, 6);
  f.strut('buttstock_frame', 'rawWeldedSteel', [0, 0.16, -0.26], [0, 0.08, -0.4], 0.008, 5);
  f.chamferBox('buttpad', 'rustedIron', 0.044, 0.155, 0.036, 0.006, { p: [0, 0.12, -0.43] });
  f.box('buttpad_ribs', 'rawWeldedSteel', 0.048, 0.018, 0.014, { p: [0, 0.16, -0.448] });
  f.box('buttpad_ribs', 'rawWeldedSteel', 0.048, 0.018, 0.014, { p: [0, 0.08, -0.448] });

  // Distressed tape-wrapped pistol grip & heavy stamped steel trigger guard
  f.chamferBox('pistol_grip', 'wornTapeGrip', 0.038, 0.125, 0.052, 0.006, {
    p: [0, 0.04, -0.07],
    r: [-0.28, 0, 0],
  });
  f.box('grip_pommel', 'rustedIron', 0.044, 0.02, 0.058, { p: [0, -0.022, -0.088], r: [-0.28, 0, 0] });
  f.box('trigger_guard', 'matteGunmetal', 0.014, 0.01, 0.068, { p: [0, 0.062, -0.01] });
  f.box('trigger_guard', 'matteGunmetal', 0.014, 0.042, 0.01, { p: [0, 0.082, 0.022] });
  f.box('trigger_blade', 'rawWeldedSteel', 0.008, 0.03, 0.012, { p: [0, 0.088, -0.018], r: [0.3, 0, 0] });

  // Heavy chamfered matte-gunmetal receiver with welded side gussets & iron sights
  f.chamferBox('receiver', 'matteGunmetal', 0.066, 0.102, 0.3, 0.01, { p: [0, 0.162, 0.01] });
  for (const s of [-1, 1]) {
    f.box('receiver_gussets', 'rawWeldedSteel', 0.01, 0.062, 0.22, { p: [s * 0.036, 0.162, 0.01] });
    for (const rz of [-0.08, 0.01, 0.1]) {
      f.icosahedron('receiver_rivets', 'oxidizedBrass', 0.0065, 0, { p: [s * 0.043, 0.184, rz] });
    }
  }
  // Top welded sight rail & notched industrial iron sights
  f.box('top_rail', 'rawWeldedSteel', 0.026, 0.018, 0.26, { p: [0, 0.22, 0.02] });
  f.box('rear_sight', 'rustedIron', 0.038, 0.028, 0.026, { p: [0, 0.238, -0.09] });
  f.box('hazard_plate', 'hazardEnamel', 0.068, 0.022, 0.065, { p: [0, 0.195, -0.04] });
  // Dim pinpoint amber pressure indicator LED on rear receiver top
  f.box('indicator_led', 'ledAmber', 0.009, 0.007, 0.009, { p: [0.026, 0.214, -0.08] });

  // Exposed side/underside steel pressure cylinder + brass regulator valve + smoked gauge
  f.cyl('pressure_cylinder', 'rawWeldedSteel', 0.042, 0.042, 0.28, 10, {
    p: [-0.038, 0.11, 0.09],
    r: ALONG_Z,
  });
  f.cyl('cylinder_endcaps', 'oxidizedBrass', 0.044, 0.034, 0.024, 10, {
    p: [-0.038, 0.11, -0.056],
    r: ALONG_Z,
  });
  f.cyl('cylinder_endcaps', 'oxidizedBrass', 0.034, 0.044, 0.024, 10, {
    p: [-0.038, 0.11, 0.236],
    r: ALONG_Z,
  });
  for (const cz of [0.0, 0.17]) {
    f.torus('cylinder_straps', 'rustedIron', 0.045, 0.006, 5, 10, { p: [-0.038, 0.11, cz] });
  }
  f.cyl('pressure_gauge', 'oxidizedBrass', 0.022, 0.022, 0.018, 10, {
    p: [-0.052, 0.168, -0.02],
    r: ALONG_X,
  });
  f.cyl('gauge_dial', 'smokedGauge', 0.017, 0.017, 0.005, 10, {
    p: [-0.062, 0.168, -0.02],
    r: ALONG_X,
  });
  // Braided pneumatic feed hose from pressure cylinder into top breech
  f.tube(
    'pneumatic_hose',
    'braidedCable',
    [
      [-0.038, 0.11, -0.065],
      [-0.062, 0.13, -0.11],
      [-0.044, 0.18, -0.075],
      [-0.024, 0.185, -0.03],
    ],
    0.009,
    10,
    5,
  );

  // Rusted iron barrel shroud + cooling collars + exposed rebar drive barrel (+Z)
  f.chamferBox('barrel_shroud', 'rustedIron', 0.058, 0.086, 0.34, 0.008, { p: [0, 0.166, 0.32] });
  for (const fz of [0.2, 0.26, 0.32, 0.38, 0.44]) {
    f.box('shroud_ribs', 'rawWeldedSteel', 0.066, 0.094, 0.014, { p: [0, 0.166, fz] });
  }
  f.cyl('drive_barrel', 'rawWeldedSteel', 0.017, 0.017, 0.42, 10, { p: [0, 0.168, 0.36], r: ALONG_Z });
  f.box('front_sight', 'rawWeldedSteel', 0.01, 0.028, 0.02, { p: [0, 0.222, 0.46] });

  // Battered pneumatic nail-driver striker anvil muzzle (+Z)
  f.chamferBox('muzzle_anvil', 'matteGunmetal', 0.052, 0.066, 0.056, 0.006, { p: [0, 0.168, 0.54] });
  for (const sy of [-0.024, 0.024]) {
    f.box('muzzle_teeth', 'rustedIron', 0.044, 0.012, 0.034, { p: [0, 0.168 + sy, 0.576] });
  }

  // Angled underside rebar-nail magazine + exposed ribbed rebar rods
  f.chamferBox('rebar_mag_housing', 'matteGunmetal', 0.044, 0.135, 0.072, 0.005, {
    p: [0, 0.052, 0.11],
    r: [0.22, 0, 0],
  });
  for (const mz of [0.095, 0.115, 0.135]) {
    f.cyl('exposed_rebar_nails', 'rebarSteel', 0.006, 0.006, 0.125, 6, {
      p: [0.021, 0.05, mz],
      r: [0.22, 0, 0],
    });
  }
  // Forward under-shroud handstop grip wrapped in worn tape
  f.cyl('fore_grip', 'wornTapeGrip', 0.021, 0.023, 0.085, 8, { p: [0, 0.08, 0.31], r: [0.1, 0, 0] });

  return f;
}

// ---------------------------------------------------------------------------
// 2. grit_rivet_scattergun — Chunky twin-chamber riveted scattergun (+Z front)
// ---------------------------------------------------------------------------
function buildGritRivetScattergun() {
  const f = new GritWeaponForge('grit_rivet_scattergun');

  // Heavy stubby welded-steel stock (-Z) + tape wrap cheek rest
  f.chamferBox('stock_body', 'rustedIron', 0.052, 0.105, 0.24, 0.008, {
    p: [0, 0.125, -0.28],
    r: [0.08, 0, 0],
  });
  f.box('stock_tape', 'wornTapeGrip', 0.056, 0.045, 0.11, { p: [0, 0.16, -0.27], r: [0.08, 0, 0] });
  f.box('butt_plate', 'rawWeldedSteel', 0.058, 0.125, 0.022, { p: [0, 0.115, -0.4] });

  // Worn-tape-wrapped grip & chunky riveted trigger guard
  f.chamferBox('pistol_grip', 'wornTapeGrip', 0.042, 0.125, 0.054, 0.007, {
    p: [0, 0.035, -0.11],
    r: [-0.26, 0, 0],
  });
  f.box('trigger_guard', 'matteGunmetal', 0.016, 0.01, 0.068, { p: [0, 0.056, -0.05] });
  f.box('trigger_guard', 'matteGunmetal', 0.016, 0.04, 0.01, { p: [0, 0.075, -0.018] });

  // Chunky riveted matte-gunmetal twin-chamber receiver
  f.chamferBox('receiver_main', 'matteGunmetal', 0.098, 0.112, 0.28, 0.01, { p: [0, 0.155, -0.02] });
  f.box('top_carry_rib', 'rawWeldedSteel', 0.048, 0.024, 0.24, { p: [0, 0.222, -0.01] });
  f.box('hazard_plate', 'hazardEnamel', 0.102, 0.028, 0.072, { p: [0, 0.162, -0.07] });
  // Side armor plates studded with rivets
  for (const s of [-1, 1]) {
    f.box('side_plates', 'rawWeldedSteel', 0.012, 0.076, 0.21, { p: [s * 0.053, 0.155, -0.02] });
    for (const rz of [-0.1, -0.04, 0.02, 0.08]) {
      f.icosahedron('receiver_rivets', 'oxidizedBrass', 0.0065, 0, { p: [s * 0.061, 0.184, rz] });
      f.icosahedron('receiver_rivets', 'rustedIron', 0.0065, 0, { p: [s * 0.061, 0.126, rz] });
    }
  }
  // Dim crimson safety LED recessed on rear-left receiver flank
  f.box('safety_led', 'ledCrimson', 0.008, 0.008, 0.01, { p: [-0.055, 0.188, -0.14] });

  // Twin side-by-side pneumatic rivet feed chambers beneath barrels
  for (const s of [-1, 1]) {
    f.cyl('twin_chambers', 'rustedIron', 0.028, 0.028, 0.24, 10, {
      p: [s * 0.029, 0.112, 0.18],
      r: ALONG_Z,
    });
    f.cyl('chamber_valves', 'oxidizedBrass', 0.024, 0.024, 0.028, 8, {
      p: [s * 0.029, 0.112, 0.305],
      r: ALONG_Z,
    });
    // Twin heavy raw-steel scatter barrels (+Z)
    f.cyl('twin_barrels', 'rawWeldedSteel', 0.024, 0.024, 0.35, 10, {
      p: [s * 0.028, 0.174, 0.26],
      r: ALONG_Z,
    });
  }

  // Ribbed worn-tape pump forend sliding around twin chambers
  f.chamferBox('pump_forend', 'wornTapeGrip', 0.096, 0.064, 0.155, 0.008, { p: [0, 0.108, 0.19] });
  for (const pz of [0.135, 0.17, 0.205, 0.24]) {
    f.box('pump_ribs', 'matteGunmetal', 0.102, 0.068, 0.01, { p: [0, 0.108, pz] });
  }
  // Welded barrel clamp bridge
  f.chamferBox('barrel_clamp', 'matteGunmetal', 0.102, 0.096, 0.028, 0.005, { p: [0, 0.145, 0.34] });

  // Heavy battered baffled muzzle brake (+Z) with welded side fins & notched vents
  f.chamferBox('muzzle_brake', 'rustedIron', 0.112, 0.088, 0.092, 0.008, { p: [0, 0.172, 0.45] });
  for (const s of [-1, 1]) {
    f.box('brake_baffles', 'rawWeldedSteel', 0.014, 0.094, 0.018, { p: [s * 0.056, 0.172, 0.43] });
    f.box('brake_baffles', 'rawWeldedSteel', 0.014, 0.094, 0.018, { p: [s * 0.056, 0.172, 0.472] });
    // Twin dark muzzle bores
    f.cyl('muzzle_bores', 'charredConcrete', 0.015, 0.015, 0.012, 8, {
      p: [s * 0.028, 0.174, 0.495],
      r: ALONG_Z,
    });
  }

  return f;
}

// ---------------------------------------------------------------------------
// 3. grit_slag_cutter — Brutalist arc-slag lance/cutter (+Z front)
// ---------------------------------------------------------------------------
function buildGritSlagCutter() {
  const f = new GritWeaponForge('grit_slag_cutter');

  // Rear counterweight battery/capacitor block (-Z)
  f.chamferBox('capacitor_box', 'matteGunmetal', 0.096, 0.14, 0.22, 0.01, { p: [0, 0.14, -0.36] });
  f.box('counterweight_plate', 'charredConcrete', 0.104, 0.125, 0.04, { p: [0, 0.14, -0.47] });
  f.box('hazard_plate', 'hazardEnamel', 0.102, 0.032, 0.09, { p: [0, 0.175, -0.36] });
  f.box('status_led', 'ledStatic', 0.008, 0.008, 0.008, { p: [0.046, 0.195, -0.3] });
  f.box('fault_led', 'ledAmber', 0.008, 0.008, 0.008, { p: [0.046, 0.195, -0.33] });

  // Dual worn-tape-wrapped grip handles (rear D-grip + forward angled support grip)
  f.cyl('rear_grip', 'wornTapeGrip', 0.021, 0.023, 0.135, 8, { p: [0, 0.04, -0.22], r: [-0.22, 0, 0] });
  f.box('grip_guard', 'rawWeldedSteel', 0.016, 0.014, 0.14, { p: [0, -0.02, -0.28] });
  f.cyl('forward_grip', 'wornTapeGrip', 0.02, 0.022, 0.12, 8, { p: [0, 0.065, 0.02], r: [0.22, 0, 0] });
  f.cyl('brass_switch', 'oxidizedBrass', 0.014, 0.014, 0.032, 8, { p: [0, 0.11, -0.18], r: ALONG_X });

  // Heavy raw welded steel central lance spine (+Z)
  f.cyl('lance_spine', 'rawWeldedSteel', 0.028, 0.032, 0.84, 10, { p: [0, 0.148, 0.08], r: ALONG_Z });
  f.box('top_rebar_brace', 'rebarSteel', 0.016, 0.018, 0.54, { p: [0, 0.195, 0.04] });

  // 5 stacked cracked-ceramic insulator rings with rusted-iron clamping collars
  for (let i = 0; i < 5; i++) {
    const cz = -0.06 + i * 0.105;
    f.cyl('ceramic_insulators', 'crackedCeramic', 0.048, 0.044, 0.042, 10, {
      p: [0, 0.148, cz],
      r: ALONG_Z,
    });
    f.cyl('insulator_flanges', 'rustedIron', 0.039, 0.039, 0.016, 8, {
      p: [0, 0.148, cz + 0.03],
      r: ALONG_Z,
    });
  }

  // Exposed braided metallic power cable looping visibly along lower-left flank
  f.tube(
    'braided_power_cable',
    'braidedCable',
    [
      [-0.048, 0.12, -0.28],
      [-0.074, 0.065, -0.14],
      [-0.068, 0.055, 0.1],
      [-0.052, 0.105, 0.34],
      [-0.03, 0.145, 0.44],
    ],
    0.013,
    14,
    5,
  );
  for (const bz of [-0.14, 0.1, 0.34]) {
    f.box('cable_clamps', 'rawWeldedSteel', 0.03, 0.032, 0.018, { p: [-0.054, 0.085, bz] });
  }

  // Forward bolted gunmetal yoke + twin oxidized copper electrodes (+Z tip)
  f.chamferBox('electrode_yoke', 'matteGunmetal', 0.105, 0.076, 0.11, 0.008, { p: [0, 0.148, 0.46] });
  for (const s of [-1, 1]) {
    f.strut(
      'copper_electrodes',
      'oxidizedCopper',
      [s * 0.038, 0.148, 0.5],
      [s * 0.016, 0.148, 0.78],
      0.013,
      8,
    );
    f.box('electrode_clamps', 'oxidizedBrass', 0.026, 0.042, 0.026, { p: [s * 0.035, 0.148, 0.53] });
    // Tapered arc slag prongs
    f.cone('electrode_tips', 'oxidizedCopper', 0.012, 0.065, 6, {
      p: [s * 0.013, 0.148, 0.81],
      r: [Math.PI / 2, 0, s * 0.12],
    });
  }
  // Restrained dim smoldering slag arc pinpoint between electrode tips
  f.icosahedron('arc_slag_pinpoint', 'slagGlow', 0.011, 0, { p: [0, 0.148, 0.79] });

  return f;
}

// ---------------------------------------------------------------------------
// 4. grit_conduit_maul — Heavy weighted steel conduit breaker/hammer (+Y up, +Z face)
// ---------------------------------------------------------------------------
function buildGritConduitMaul() {
  const f = new GritWeaponForge('grit_conduit_maul');

  // Heavy flanged rusted-iron pommel base (lowest point)
  f.cyl('pommel_cap', 'rustedIron', 0.034, 0.042, 0.045, 8, { p: [0, 0.022, 0] });
  f.cone('pommel_spike', 'rawWeldedSteel', 0.024, 0.055, 6, { p: [0, 0.015, 0], r: [Math.PI, 0, 0] });

  // Thick raw-steel conduit pipe shaft rising along +Y
  f.cyl('conduit_shaft', 'rawWeldedSteel', 0.022, 0.024, 0.96, 10, { p: [0, 0.51, 0] });
  // Welded side rebar stiffening spines along shaft
  for (const s of [-1, 1]) {
    f.strut('shaft_rebar', 'rebarSteel', [s * 0.025, 0.08, 0], [s * 0.025, 0.86, 0], 0.007, 5);
  }

  // Two distressed worn-tape grip wrap zones + ribbed tape collars
  for (const gy of [0.18, 0.56]) {
    f.cyl('grip_wraps', 'wornTapeGrip', 0.029, 0.028, 0.21, 10, { p: [0, gy, 0] });
    for (const ry of [-0.075, 0, 0.075]) {
      f.torus('grip_ridges', 'wornTapeGrip', 0.028, 0.0045, 4, 10, { p: [0, gy + ry, 0], r: ALONG_Z });
    }
  }

  // Bolted gunmetal neck collar + exposed conduit jumper loop + dim amber impact LED
  f.chamferBox('neck_collar', 'matteGunmetal', 0.078, 0.11, 0.078, 0.008, { p: [0, 0.86, 0] });
  f.box('collar_led', 'ledAmber', 0.009, 0.009, 0.008, { p: [0.039, 0.87, 0.02] });
  f.tube(
    'neck_conduit_loop',
    'braidedCable',
    [
      [-0.024, 0.72, -0.018],
      [-0.056, 0.79, -0.028],
      [-0.054, 0.86, -0.018],
      [-0.035, 0.92, 0.0],
    ],
    0.01,
    10,
    5,
  );

  // Massive brutalist weighted hammer head (main face +Z, rear demolition pick -Z)
  f.chamferBox('hammer_core', 'matteGunmetal', 0.135, 0.165, 0.26, 0.014, { p: [0, 0.98, 0.01] });
  // Welded counterweight side plates & concrete ballast slabs (±X)
  for (const s of [-1, 1]) {
    f.chamferBox('counterweight_plates', 'rawWeldedSteel', 0.026, 0.145, 0.21, 0.005, {
      p: [s * 0.078, 0.98, 0.01],
    });
    f.box('ballast_inserts', 'charredConcrete', 0.016, 0.095, 0.14, { p: [s * 0.094, 0.98, 0.01] });
    for (const bz of [-0.055, 0.01, 0.075]) {
      f.icosahedron('head_bolts', 'oxidizedBrass', 0.008, 0, { p: [s * 0.103, 1.03, bz] });
      f.icosahedron('head_bolts', 'rustedIron', 0.008, 0, { p: [s * 0.103, 0.93, bz] });
    }
  }
  // Top hazard-enamel counterweight cap
  f.box('top_cap_plate', 'hazardEnamel', 0.118, 0.024, 0.18, { p: [0, 1.07, 0.01] });

  // Heavy scored steel striking face (+Z) with welded impact lugs
  f.chamferBox('striking_face', 'rawWeldedSteel', 0.148, 0.175, 0.052, 0.008, { p: [0, 0.98, 0.162] });
  for (const ly of [-0.05, 0, 0.05]) {
    f.box('impact_lugs', 'rustedIron', 0.154, 0.018, 0.018, { p: [0, 0.98 + ly, 0.188] });
  }

  // Rear tapered rusted-iron breaker wedge (-Z) + angled rebar gusset strut
  f.extrude(
    'rear_breaker_wedge',
    'rustedIron',
    [
      [0, -0.05],
      [0.13, -0.015],
      [0.13, 0.015],
      [0, 0.055],
    ],
    0.068,
    0.005,
    { p: [0, 0.98, -0.11], r: [0, Math.PI / 2, 0] },
  );
  f.strut('head_rebar_brace', 'rebarSteel', [0, 0.84, 0.03], [0, 0.92, 0.14], 0.011, 6);

  return f;
}

const CATALOG = [
  { id: 'grit_rebar_driver', build: buildGritRebarDriver },
  { id: 'grit_rivet_scattergun', build: buildGritRivetScattergun },
  { id: 'grit_slag_cutter', build: buildGritSlagCutter },
  { id: 'grit_conduit_maul', build: buildGritConduitMaul },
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

  const atlas = await buildGritWeaponAtlas();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-weapons-grit-'));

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

      const doc = await io.read(rawPath);
      const emissiveExt = doc.createExtension(KHRMaterialsEmissiveStrength);
      for (const mat of doc.getRoot().listMaterials()) {
        const baseTex = doc
          .createTexture('grit_weapon_baseColor')
          .setImage(atlas.baseColorPng)
          .setMimeType('image/png');
        const mrTex = doc
          .createTexture('grit_weapon_metallicRoughness')
          .setImage(atlas.mrPng)
          .setMimeType('image/png');
        const normTex = doc
          .createTexture('grit_weapon_normal')
          .setImage(atlas.normalPng)
          .setMimeType('image/png');
        const emTex = doc
          .createTexture('grit_weapon_emissive')
          .setImage(atlas.emissivePng)
          .setMimeType('image/png');

        const strength = emissiveExt.createEmissiveStrength().setEmissiveStrength(1.35);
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
        `[forge-weapons-grit] ${entry.id}.glb | ${tris}/${MAX_TRIS} tris | ${kb} KB | ${materials} mat | y=${bboxMin[1].toFixed(4)}..${bboxMax[1].toFixed(4)} | validate=0 errors | lint=OK`,
      );
    }

    console.log('\nSummary:');
    console.table(results);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

await main();
