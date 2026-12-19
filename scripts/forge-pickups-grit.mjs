#!/usr/bin/env node
/**
 * Deterministic Brutalist-Industrial Pickup/Loot GLB Forge for Collex (`Collex-2hx`).
 *
 * Generates 4 validated, Meshopt + WebP compressed gritty industrial pickup GLBs
 * in `public/assets/props/grit_pickup_*.glb` (<= 1,800 tris each, 1 material, +Y up, minY = 0):
 *  1. grit_pickup_scrip_case.glb    — rugged riveted steel currency/scrip strongbox with recessed latch & stamped stencil bar
 *  2. grit_pickup_alloy_ingot.glb   — stacked raw cast-titanium & oxidized iron salvage alloy bars bound by an iron strap
 *  3. grit_pickup_cipher_module.glb — brutalist armored hardware cipher key-cartridge with exposed copper contact pins & pinpoint cyan diode
 *  4. grit_pickup_stim_injector.glb — heavy industrial medical stim canister in a matte iron protective cage with smoked glass vial & pinpoint crimson indicator
 *
 * Follows the single-material 256x256 distressed PBR atlas pattern (`scripts/forge-props-scifi.mjs`),
 * aligned strictly with `MOOD.md` and `DESIGN.md` (zero fantasy chests or glowing sci-fi orbs).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { inspect, weld } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'props');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');
const ASSET_LINT = path.join(ROOT, 'scripts', 'asset-lint.mjs');
const TRI_BUDGET = 1800;

// ---------------------------------------------------------------------------
// Distressed 4x4 256x256 Brutalist Pickup PBR Atlas (1 material per GLB)
// ---------------------------------------------------------------------------
const ATLAS_SIZE = 256;
const cellBox4 = (col, row, m = 0.025) => [col / 4 + m, row / 4 + m, (col + 1) / 4 - m, (row + 1) / 4 - m];

const MATERIAL_SPECS = {
  // Row 0: Steels, Irons & Deep Recess
  batteredSteel: { col: 0, row: 0, uvBox: cellBox4(0, 0) },
  darkIron: { col: 1, row: 0, uvBox: cellBox4(1, 0) },
  oxidizedIron: { col: 2, row: 0, uvBox: cellBox4(2, 0) },
  voidRecess: { col: 3, row: 0, uvBox: cellBox4(3, 0) },

  // Row 1: Salvage Alloys, Brass, Copper & Rust
  castTitanium: { col: 0, row: 1, uvBox: cellBox4(0, 1) },
  oxidizedBrass: { col: 1, row: 1, uvBox: cellBox4(1, 1) },
  copperPin: { col: 2, row: 1, uvBox: cellBox4(2, 1) },
  heavyRust: { col: 3, row: 1, uvBox: cellBox4(3, 1) },

  // Row 2: Polymer, Stamped Stencil Bar, Smoked Glass & Ochre Paint
  rubberGrip: { col: 0, row: 2, uvBox: cellBox4(0, 2) },
  stencilPlate: { col: 1, row: 2, uvBox: cellBox4(1, 2) },
  smokedGlass: { col: 2, row: 2, uvBox: cellBox4(2, 2) },
  hazardOchre: { col: 3, row: 2, uvBox: cellBox4(3, 2) },

  // Row 3: Crimson Paint & Pinpoint Telemetry Diodes
  crimsonPaint: { col: 0, row: 3, uvBox: cellBox4(0, 3) },
  diodeCyan: { col: 1, row: 3, uvBox: cellBox4(1, 3) },
  diodeCrimson: { col: 2, row: 3, uvBox: cellBox4(2, 3) },
  diodeAmber: { col: 3, row: 3, uvBox: cellBox4(3, 3) },
};

function hexBytes(hex) {
  const clean = hex.replace('#', '');
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function hash2d(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2d(x, y, scale) {
  const gx = Math.floor(x / scale);
  const gy = Math.floor(y / scale);
  const fx = (x % scale) / scale;
  const fy = (y % scale) / scale;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2d(gx, gy);
  const b = hash2d(gx + 1, gy);
  const c = hash2d(gx, gy + 1);
  const d = hash2d(gx + 1, gy + 1);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));

async function buildPickupAtlasTextures() {
  const size = ATLAS_SIZE;
  const cell = size / 4;
  const baseBuf = Buffer.alloc(size * size * 4);
  const mrBuf = Buffer.alloc(size * size * 4);
  const emBuf = Buffer.alloc(size * size * 4);
  const heightMap = new Float32Array(size * size);

  const cBatteredSteel = hexBytes('#2B3038');
  const cDarkIron = hexBytes('#16181D');
  const cOxIron = hexBytes('#3D2E27');
  const cVoidRecess = hexBytes('#07080A');
  const cTitanium = hexBytes('#737B84');
  const cBrass = hexBytes('#8F7239');
  const cVerdigris = hexBytes('#3B5347');
  const cCopper = hexBytes('#9E5B34');
  const cHeavyRust = hexBytes('#602B18');
  const cRubber = hexBytes('#101114');
  const cStencilBg = hexBytes('#1C1F25');
  const cStencilInk = hexBytes('#D8DBE0');
  const cSmokedGlass = hexBytes('#141A1F');
  const cSmokedVialCore = hexBytes('#2B1218');
  const cOchre = hexBytes('#9A7030');
  const cBareSteel = hexBytes('#444952');
  const cCrimsonPaint = hexBytes('#7E1927');
  const cCyan = hexBytes('#18E0D0');
  const cCrimsonDiode = hexBytes('#FF2442');
  const cAmberDiode = hexBytes('#FFB347');

  for (let y = 0; y < size; y++) {
    const row = Math.min(3, Math.floor(y / cell));
    const qy = y % cell;
    for (let x = 0; x < size; x++) {
      const qx = x % cell;
      const col = Math.min(3, Math.floor(x / cell));
      const idx = (y * size + x) * 4;

      const fine = hash2d(x, y) - 0.5;
      const grime = valueNoise2d(x, y, 8) - 0.5;
      const blotch = valueNoise2d(x + 29, y + 53, 14) - 0.5;
      const streak = (hash2d(Math.floor(x / 4), y) - 0.5) * 14;
      const scratchMask = hash2d(Math.floor(x / 6), y * 3) > 0.86 ? 1 : 0;
      const chipMask = grime < -0.2 || scratchMask > 0;

      let rgb = cBatteredSteel;
      let rough = 0.65;
      let metal = 0.7;
      let height = 0.5;
      let em = [0, 0, 0];

      if (row === 0 && col === 0) {
        // batteredSteel: scratched dark gunmetal steel with edge wear & light rust speckles
        const rustSpeck = blotch > 0.25 ? (blotch - 0.25) * 2.0 : 0;
        const d = streak * 0.8 + grime * 16 + scratchMask * 20;
        rgb = [
          cBatteredSteel[0] + d + rustSpeck * 16,
          cBatteredSteel[1] + d - rustSpeck * 6,
          cBatteredSteel[2] + d - rustSpeck * 12,
        ];
        rough = Math.max(0.42, Math.min(0.72, 0.54 - scratchMask * 0.1 + rustSpeck * 0.18));
        metal = Math.max(0.5, 0.8 - rustSpeck * 0.25);
        height = 0.5 + streak * 0.01 + scratchMask * 0.2;
      } else if (row === 0 && col === 1) {
        // darkIron: matte sand-cast protective iron
        const pit = grime * 14 + fine * 10 + scratchMask * 12;
        rgb = [cDarkIron[0] + pit, cDarkIron[1] + pit, cDarkIron[2] + pit];
        rough = Math.max(0.58, Math.min(0.84, 0.72 - scratchMask * 0.08 + grime * 0.1));
        metal = 0.72;
        height = 0.5 + fine * 0.22 + scratchMask * 0.14;
      } else if (row === 0 && col === 2) {
        // oxidizedIron: pitted dark oxidized iron salvage metal
        const scale = grime * 22 + blotch * 18 + fine * 12;
        rgb = [cOxIron[0] + scale, cOxIron[1] + scale * 0.75, cOxIron[2] + scale * 0.65];
        rough = Math.max(0.66, Math.min(0.88, 0.78 + grime * 0.1));
        metal = 0.56;
        height = 0.49 + grime * 0.26 + fine * 0.2;
      } else if (row === 0 && col === 3) {
        // voidRecess: deep matte black cavity
        rgb = [cVoidRecess[0] + fine * 3, cVoidRecess[1] + fine * 3, cVoidRecess[2] + fine * 3];
        rough = 0.94;
        metal = 0.05;
        height = 0.45 + fine * 0.06;
      } else if (row === 1 && col === 0) {
        // castTitanium: brushed raw salvage titanium bar with casting pits
        const pit = blotch < -0.22 ? -18 : 0;
        const d = streak * 0.9 + grime * 14 + scratchMask * 16 + pit;
        rgb = [cTitanium[0] + d, cTitanium[1] + d, cTitanium[2] + d + 2];
        rough = Math.max(0.32, Math.min(0.56, 0.42 - scratchMask * 0.08 + (pit < 0 ? 0.16 : 0)));
        metal = pit < 0 ? 0.62 : 0.88;
        height = 0.5 + streak * 0.012 + (pit < 0 ? -0.22 : 0) + scratchMask * 0.15;
      } else if (row === 1 && col === 1) {
        // oxidizedBrass: tarnished industrial brass with patina crevices
        if (grime < -0.18) {
          rgb = [cVerdigris[0] + fine * 8, cVerdigris[1] + fine * 8, cVerdigris[2] + fine * 8];
          rough = 0.78;
          metal = 0.34;
          height = 0.53 + fine * 0.12;
        } else {
          const d = streak * 0.6 + grime * 18 + scratchMask * 14;
          rgb = [cBrass[0] + d, cBrass[1] + d * 0.85, cBrass[2] + d * 0.5];
          rough = Math.max(0.42, Math.min(0.66, 0.52 - scratchMask * 0.1));
          metal = 0.78;
          height = 0.5 + fine * 0.14;
        }
      } else if (row === 1 && col === 2) {
        // copperPin: exposed electrical copper contact fingers
        const d = streak * 0.5 + grime * 14 + scratchMask * 16;
        rgb = [cCopper[0] + d, cCopper[1] + d * 0.65, cCopper[2] + d * 0.45];
        rough = Math.max(0.3, Math.min(0.52, 0.38 - scratchMask * 0.08));
        metal = 0.86;
        height = 0.5 + streak * 0.01;
      } else if (row === 1 && col === 3) {
        // heavyRust: flaky dark rust scale
        const scale = grime * 26 + fine * 14 + blotch * 12;
        rgb = [cHeavyRust[0] + scale, cHeavyRust[1] + scale * 0.52, cHeavyRust[2] + scale * 0.34];
        rough = 0.84;
        metal = 0.36;
        height = 0.48 + grime * 0.3 + fine * 0.2;
      } else if (row === 2 && col === 0) {
        // rubberGrip: knurled matte rubber bumper
        const knurl = (qx + qy) % 4 === 0 ? -3 : 2;
        rgb = [cRubber[0] + knurl + fine * 3, cRubber[1] + knurl + fine * 3, cRubber[2] + knurl + fine * 3];
        rough = 0.89;
        metal = 0.04;
        height = 0.5 + (knurl > 0 ? 0.14 : -0.14);
      } else if (row === 2 && col === 1) {
        // stencilPlate: stamped serial plate with scuffed chalk-white stencil bars
        const border = qx < 9 || qx > cell - 9 || qy < 10 || qy > cell - 10;
        const barBand = qy >= 20 && qy <= 44;
        const stencilSeg =
          barBand &&
          ((qx >= 12 && qx <= 18) ||
            (qx >= 21 && qx <= 23) ||
            (qx >= 26 && qx <= 34) ||
            (qx >= 37 && qx <= 40) ||
            (qx >= 43 && qx <= 51)) &&
          (qy <= 28 || qy >= 34 || qx % 3 !== 0);
        if (!border && stencilSeg && !chipMask) {
          const wear = fine * 12 + grime * 10;
          rgb = [cStencilInk[0] + wear, cStencilInk[1] + wear, cStencilInk[2] + wear];
          rough = 0.72;
          metal = 0.18;
          height = 0.55 + fine * 0.08;
        } else {
          const d = grime * 14 + fine * 8 + scratchMask * 14;
          rgb = [cStencilBg[0] + d, cStencilBg[1] + d, cStencilBg[2] + d];
          rough = 0.6;
          metal = 0.62;
          height = 0.5 + fine * 0.14;
        }
      } else if (row === 2 && col === 2) {
        // smokedGlass: dark smoked borosilicate glass over deep crimson-tinted fluid core
        const edge = qx < 10 || qx > cell - 10;
        const tickMark = (qy % 10 === 0 || qy % 10 === 1) && qx > 16 && qx < 26;
        if (tickMark) {
          rgb = [130, 136, 142];
          rough = 0.5;
          metal = 0.25;
          height = 0.56;
        } else if (edge) {
          rgb = [cSmokedGlass[0] + fine * 4, cSmokedGlass[1] + fine * 4, cSmokedGlass[2] + fine * 4];
          rough = 0.14;
          metal = 0.24;
          height = 0.5;
        } else {
          const swirl = grime * 10 + fine * 4;
          rgb = [
            cSmokedVialCore[0] + swirl,
            cSmokedVialCore[1] + swirl * 0.4,
            cSmokedVialCore[2] + swirl * 0.5,
          ];
          rough = 0.11;
          metal = 0.16;
          height = 0.5 + fine * 0.04;
        }
      } else if (row === 2 && col === 3) {
        // hazardOchre: chipped sodium-ochre paint over bare steel
        if (chipMask) {
          const d = fine * 10 + streak * 0.4;
          rgb = [cBareSteel[0] + d, cBareSteel[1] + d, cBareSteel[2] + d];
          rough = 0.54;
          metal = 0.72;
          height = 0.44 + fine * 0.1;
        } else {
          const wear = grime * 18 + fine * 8;
          rgb = [cOchre[0] + wear, cOchre[1] + wear * 0.8, cOchre[2] + wear * 0.45];
          rough = 0.72;
          metal = 0.24;
          height = 0.54 + fine * 0.08;
        }
      } else if (row === 3 && col === 0) {
        // crimsonPaint: chipped arterial-crimson industrial collar paint
        if (chipMask) {
          const d = fine * 10;
          rgb = [cBareSteel[0] + d, cBareSteel[1] + d, cBareSteel[2] + d];
          rough = 0.54;
          metal = 0.7;
          height = 0.44 + fine * 0.1;
        } else {
          const wear = grime * 16 + fine * 6;
          rgb = [cCrimsonPaint[0] + wear, cCrimsonPaint[1] + wear * 0.4, cCrimsonPaint[2] + wear * 0.4];
          rough = 0.68;
          metal = 0.18;
          height = 0.54 + fine * 0.08;
        }
      } else if (row === 3 && col === 1) {
        // diodeCyan: pinpoint telemetry cyan LED
        rgb = cCyan;
        em = cCyan;
        rough = 0.28;
        metal = 0.1;
        height = 0.5;
      } else if (row === 3 && col === 2) {
        // diodeCrimson: pinpoint arterial crimson indicator
        rgb = cCrimsonDiode;
        em = cCrimsonDiode;
        rough = 0.28;
        metal = 0.1;
        height = 0.5;
      } else {
        // diodeAmber: pinpoint sodium amber LED
        rgb = cAmberDiode;
        em = cAmberDiode;
        rough = 0.3;
        metal = 0.1;
        height = 0.5;
      }

      baseBuf[idx] = clampByte(rgb[0]);
      baseBuf[idx + 1] = clampByte(rgb[1]);
      baseBuf[idx + 2] = clampByte(rgb[2]);
      baseBuf[idx + 3] = 255;

      mrBuf[idx] = 255;
      mrBuf[idx + 1] = clampByte(rough * 255);
      mrBuf[idx + 2] = clampByte(metal * 255);
      mrBuf[idx + 3] = 255;

      emBuf[idx] = clampByte(em[0]);
      emBuf[idx + 1] = clampByte(em[1]);
      emBuf[idx + 2] = clampByte(em[2]);
      emBuf[idx + 3] = 255;

      heightMap[y * size + x] = height;
    }
  }

  // Tangent-space normal map derived from cell heightmap (flat along cell borders)
  const norBuf = Buffer.alloc(size * size * 4);
  const strength = 1.65;
  for (let y = 0; y < size; y++) {
    const cy = y % cell;
    for (let x = 0; x < size; x++) {
      const cx = x % cell;
      const idx = (y * size + x) * 4;
      if (cx === 0 || cx === cell - 1 || cy === 0 || cy === cell - 1) {
        norBuf[idx] = 128;
        norBuf[idx + 1] = 128;
        norBuf[idx + 2] = 255;
        norBuf[idx + 3] = 255;
        continue;
      }
      const hL = heightMap[y * size + (x - 1)];
      const hR = heightMap[y * size + (x + 1)];
      const hU = heightMap[(y - 1) * size + x];
      const hD = heightMap[(y + 1) * size + x];
      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, nz);
      norBuf[idx] = clampByte((dx * invLen * 0.5 + 0.5) * 255);
      norBuf[idx + 1] = clampByte((dy * invLen * 0.5 + 0.5) * 255);
      norBuf[idx + 2] = clampByte((nz * invLen * 0.5 + 0.5) * 255);
      norBuf[idx + 3] = 255;
    }
  }

  const mkPng = (buf) =>
    sharp(buf, { raw: { width: size, height: size, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toBuffer();

  return {
    baseColorPng: await mkPng(baseBuf),
    mrPng: await mkPng(mrBuf),
    normalPng: await mkPng(norBuf),
    emissivePng: await mkPng(emBuf),
  };
}

// ---------------------------------------------------------------------------
// Geometry Builder Helpers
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

function normalizeGeo(raw) {
  const g = raw.index ? raw.toNonIndexed() : raw;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') {
      g.deleteAttribute(name);
    }
  }
  return g;
}

function remapUvToBox(geo, uvBox) {
  const uv = geo.attributes.uv;
  if (!uv) return;
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  const spanU = maxU - minU;
  const spanV = maxV - minV;
  const [u0, v0, u1, v1] = uvBox;
  for (let i = 0; i < uv.count; i++) {
    const nu = spanU > 1e-5 ? (uv.getX(i) - minU) / spanU : 0.5;
    const nv = spanV > 1e-5 ? (uv.getY(i) - minV) / spanV : 0.5;
    uv.setXY(i, u0 + nu * (u1 - u0), v0 + nv * (v1 - v0));
  }
  uv.needsUpdate = true;
}

class PartForge {
  constructor(id) {
    this.id = id;
    /** @type {Map<string, { part: string, mat: string, geos: THREE.BufferGeometry[] }>} */
    this.buckets = new Map();
  }

  add(part, mat, rawGeo, xform) {
    const cellInfo = MATERIAL_SPECS[mat];
    if (!cellInfo) throw new Error(`Unknown material key: ${mat}`);
    const g = normalizeGeo(rawGeo);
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
    remapUvToBox(g, cellInfo.uvBox);
    if (g !== rawGeo) rawGeo.dispose();
    const key = `${part}::${mat}`;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { part, mat, geos: [] };
      this.buckets.set(key, bucket);
    }
    bucket.geos.push(g);
    return this;
  }

  box(part, mat, w, h, d, xform) {
    return this.add(part, mat, new THREE.BoxGeometry(w, h, d), xform);
  }

  chamferBox(part, mat, w, h, d, bevel = 0.01, xform) {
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

  cyl(part, mat, rTop, rBot, h, seg = 12, xform, openEnded = false) {
    return this.add(part, mat, new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, openEnded), xform);
  }

  torus(part, mat, r, tube, radialSeg = 5, tubularSeg = 14, xform) {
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

  strut(part, mat, a, b, r, seg = 6, openEnded = false) {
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

  /** Center X and Z at 0, place lowest vertex at Y = 0. */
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

  buildParts() {
    const merged = [];
    let totalTris = 0;
    for (const { part, mat, geos } of this.buckets.values()) {
      const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (geos.length > 1) for (const g of geos) g.dispose();
      const tris = Math.round(geo.attributes.position.count / 3);
      totalTris += tris;
      merged.push({ name: part, mat, geo, tris });
    }
    return { parts: merged, totalTris };
  }
}

const ALONG_X = [0, 0, -Math.PI / 2];
const ALONG_Z = [Math.PI / 2, 0, 0];

// ---------------------------------------------------------------------------
// 1. grit_pickup_scrip_case.glb
// Rugged riveted steel currency/scrip strongbox with recessed latch & stamped stencil bar
// ---------------------------------------------------------------------------
function buildScripCase() {
  const f = new PartForge('grit_pickup_scrip_case');
  const w = 0.42;
  const d = 0.29;
  const baseH = 0.14;
  const lidH = 0.055;
  const footH = 0.014;

  // 4 rubber corner shock feet + bottom steel skid rails
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      f.box('rubber_feet', 'rubberGrip', 0.055, footH, 0.055, {
        p: [sx * (w / 2 - 0.032), footH / 2, sz * (d / 2 - 0.032)],
      });
    }
    f.box('skid_rails', 'darkIron', 0.034, 0.01, d - 0.08, {
      p: [sx * (w / 2 - 0.05), footH + 0.003, 0],
    });
  }

  // Lower strongbox tub (chamfered battered steel) + recessed seam lip
  const tubY = footH + baseH / 2;
  f.chamferBox('tub_body', 'batteredSteel', w, baseH, d, 0.012, { p: [0, tubY, 0] });
  f.box('tub_seam_rim', 'darkIron', w + 0.014, 0.018, d + 0.014, { p: [0, footH + baseH - 0.005, 0] });

  // Heavy oxidized-iron corner armor guards + oxidized brass dome rivets
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * (w / 2 - 0.008);
      const cz = sz * (d / 2 - 0.008);
      f.box('corner_guards', 'oxidizedIron', 0.044, baseH + 0.008, 0.044, { p: [cx, tubY, cz] });
      f.cyl('corner_rivets', 'oxidizedBrass', 0.006, 0.006, 0.01, 6, {
        p: [sx * (w / 2 + 0.012), footH + 0.03, sz * (d / 2 - 0.022)],
        r: ALONG_X,
      });
      f.cyl('corner_rivets', 'oxidizedBrass', 0.006, 0.006, 0.01, 6, {
        p: [sx * (w / 2 + 0.012), footH + baseH - 0.025, sz * (d / 2 - 0.022)],
        r: ALONG_X,
      });
    }
  }

  // Armored hinged lid with pressed stiffening ribs & top corner rivets
  const lidY = footH + baseH + lidH / 2 + 0.003;
  f.chamferBox('lid_shell', 'batteredSteel', w + 0.008, lidH, d + 0.008, 0.01, { p: [0, lidY, 0] });
  for (const rx of [-0.14, -0.07, 0.07, 0.14]) {
    f.box('lid_ribs', 'darkIron', 0.022, 0.012, d - 0.06, { p: [rx, lidY + lidH / 2 + 0.004, 0] });
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      f.cyl('lid_rivets', 'oxidizedBrass', 0.0065, 0.0065, 0.008, 6, {
        p: [sx * (w / 2 - 0.025), lidY + lidH / 2 + 0.003, sz * (d / 2 - 0.025)],
      });
    }
  }

  // Stamped stencil bar plate across the top lid + ochre denomination accent strip
  f.box('stencil_bar', 'stencilPlate', 0.24, 0.01, 0.078, { p: [0, lidY + lidH / 2 + 0.005, 0.048] });
  f.box('stencil_trim', 'hazardOchre', 0.24, 0.008, 0.016, { p: [0, lidY + lidH / 2 + 0.004, -0.01] });
  for (const sx of [-0.105, 0.105]) {
    f.cyl('stencil_rivets', 'oxidizedBrass', 0.005, 0.005, 0.008, 6, {
      p: [sx, lidY + lidH / 2 + 0.009, 0.048],
    });
  }

  // Recessed front latch pocket (+Z face) with dual brass cam latches & steel padlock hasp
  const frontZ = d / 2 + 0.002;
  f.box('latch_bezel', 'darkIron', 0.18, 0.095, 0.02, { p: [0, footH + baseH - 0.018, frontZ] });
  f.box('latch_recess', 'voidRecess', 0.145, 0.07, 0.014, { p: [0, footH + baseH - 0.018, frontZ + 0.005] });
  for (const lx of [-0.048, 0.048]) {
    f.box('latch_arms', 'oxidizedBrass', 0.024, 0.056, 0.016, {
      p: [lx, footH + baseH - 0.016, frontZ + 0.009],
      r: [0.06, 0, 0],
    });
    f.box('latch_tabs', 'heavyRust', 0.028, 0.012, 0.018, {
      p: [lx, footH + baseH - 0.042, frontZ + 0.014],
    });
  }
  f.box('padlock_hasp', 'batteredSteel', 0.028, 0.042, 0.02, {
    p: [0, footH + baseH - 0.012, frontZ + 0.01],
  });

  // Twin rear heavy knuckle hinges (-Z face)
  for (const hx of [-0.11, 0.11]) {
    f.box('hinge_plates', 'oxidizedIron', 0.044, 0.052, 0.016, {
      p: [hx, footH + baseH, -d / 2 - 0.004],
    });
    f.cyl('hinge_pins', 'oxidizedBrass', 0.009, 0.009, 0.054, 8, {
      p: [hx, footH + baseH + 0.004, -d / 2 - 0.011],
      r: ALONG_X,
    });
  }

  // Twin side folding iron carry handles
  for (const sx of [-1, 1]) {
    const hx = sx * (w / 2 + 0.01);
    f.box('handle_mounts', 'darkIron', 0.016, 0.026, 0.088, { p: [hx, tubY + 0.02, 0] });
    f.strut(
      'handle_bars',
      'batteredSteel',
      [hx + sx * 0.018, tubY + 0.015, -0.048],
      [hx + sx * 0.018, tubY + 0.015, 0.048],
      0.008,
      6,
    );
    f.strut(
      'handle_arms',
      'darkIron',
      [hx, tubY + 0.02, -0.044],
      [hx + sx * 0.018, tubY + 0.015, -0.044],
      0.006,
      6,
    );
    f.strut(
      'handle_arms',
      'darkIron',
      [hx, tubY + 0.02, 0.044],
      [hx + sx * 0.018, tubY + 0.015, 0.044],
      0.006,
      6,
    );
  }

  return f;
}

// ---------------------------------------------------------------------------
// 2. grit_pickup_alloy_ingot.glb
// Stacked raw cast-titanium & oxidized iron salvage alloy bars bound by an iron strap
// ---------------------------------------------------------------------------
function addIngotBar(f, prefix, mat, x, y, z, yaw = 0) {
  // Trapezoidal cast ingot bar profile extruded along X (length 0.34 m)
  const len = 0.34;
  const hwBot = 0.046;
  const hwTop = 0.034;
  const h = 0.052;
  const profile = [
    [-hwBot, -h / 2],
    [hwBot, -h / 2],
    [hwTop, h / 2],
    [0.018, h / 2],
    [0.012, h / 2 - 0.008],
    [-0.012, h / 2 - 0.008],
    [-0.018, h / 2],
    [-hwTop, h / 2],
  ];
  f.extrude(`${prefix}_bar`, mat, profile, len, 0.004, {
    p: [x, y, z],
    r: [0, Math.PI / 2 + yaw, 0],
  });
}

function buildAlloyIngot() {
  const f = new PartForge('grit_pickup_alloy_ingot');
  const h = 0.056;

  // Bottom tier: 3 raw salvage bars (2 cast-titanium flanking 1 central oxidized iron bar)
  addIngotBar(f, 'bot_ti_l', 'castTitanium', 0.0, h / 2, -0.104, 0.02);
  addIngotBar(f, 'bot_fe_c', 'oxidizedIron', 0.008, h / 2, 0.0, -0.015);
  addIngotBar(f, 'bot_ti_r', 'castTitanium', -0.005, h / 2, 0.104, 0.01);

  // Middle tier: 2 stacked bars nestled in the channels
  addIngotBar(f, 'mid_fe', 'oxidizedIron', -0.004, h * 1.5, -0.052, 0.01);
  addIngotBar(f, 'mid_ti', 'castTitanium', 0.006, h * 1.5, 0.052, -0.02);

  // Top tier: 1 crowning raw cast-titanium bar with stamped brass assay plate
  addIngotBar(f, 'top_ti', 'castTitanium', 0.0, h * 2.5, 0.0, 0.03);

  // Slag / rust scale pockets in the top ingot casting trough
  f.box('slag_pocket', 'heavyRust', 0.09, 0.006, 0.02, { p: [-0.05, h * 2.5 + 0.024, 0.0], r: [0, 0.03, 0] });
  f.box('assay_plate', 'stencilPlate', 0.068, 0.008, 0.034, {
    p: [0.095, h * 2.5 + 0.027, 0.0],
    r: [0, 0.03, 0],
  });

  // Twin heavy matte iron binding straps wrapping the pyramid stack (at x = -0.105 and x = +0.105)
  const strapW = 0.026;
  const strapT = 0.008;
  for (const sx of [-0.105, 0.105]) {
    // Bottom strap segment under stack
    f.box('strap_bot', 'darkIron', strapW, strapT, 0.312, { p: [sx, strapT / 2, 0] });
    // Angled left & right strap legs hugging the stepped pyramid edges
    f.strut('strap_l', 'darkIron', [sx, strapT, -0.155], [sx, h * 2.95, -0.04], 0.01, 4);
    f.strut('strap_r', 'darkIron', [sx, strapT, 0.155], [sx, h * 2.95, 0.04], 0.01, 4);
    // Top strap bridge & crimped steel tension buckle
    f.box('strap_top', 'darkIron', strapW, strapT, 0.09, { p: [sx, h * 3 + 0.002, 0] });
    f.box('strap_buckle', 'batteredSteel', strapW + 0.008, 0.016, 0.038, { p: [sx, h * 3 + 0.008, 0] });
    f.cyl('strap_rivet', 'heavyRust', 0.006, 0.006, 0.01, 6, { p: [sx, h * 3 + 0.017, 0] });
  }

  // Wired oxidized-brass salvage tag hanging off front-right strap
  f.box('salvage_tag', 'oxidizedBrass', 0.042, 0.026, 0.006, {
    p: [0.105, h * 1.15, 0.132],
    r: [0.55, 0.12, 0.08],
  });

  return f;
}

// ---------------------------------------------------------------------------
// 3. grit_pickup_cipher_module.glb
// Brutalist armored hardware cipher key-cartridge with exposed copper contact pins & pinpoint cyan diode
// ---------------------------------------------------------------------------
function buildCipherModule() {
  const f = new PartForge('grit_pickup_cipher_module');
  const w = 0.25;
  const h = 0.088;
  const bodyD = 0.31;

  // Heavy rubber bumper skids on bottom (minY = 0)
  for (const sx of [-1, 1]) {
    f.box('bottom_bumpers', 'rubberGrip', 0.044, 0.014, bodyD - 0.02, {
      p: [sx * (w / 2 - 0.028), 0.007, -0.02],
    });
  }

  // Main chamfered battered-steel armored clamshell body
  const bodyY = 0.014 + h / 2;
  f.chamferBox('armor_shell', 'batteredSteel', w, h, bodyD, 0.012, { p: [0, bodyY, -0.02] });

  // Heavy dark-iron dorsal armor spine & bolted cheek plates
  f.box('dorsal_plate', 'darkIron', w - 0.04, 0.014, bodyD - 0.04, { p: [0, bodyY + h / 2 + 0.004, -0.02] });
  for (const sx of [-1, 1]) {
    f.box('side_armor', 'oxidizedIron', 0.016, h - 0.02, bodyD - 0.06, {
      p: [sx * (w / 2 + 0.004), bodyY, -0.02],
    });
    // 3 hex socket bolts per side armor plate
    for (const bz of [-0.12, -0.02, 0.08]) {
      f.cyl('side_bolts', 'oxidizedBrass', 0.006, 0.006, 0.008, 6, {
        p: [sx * (w / 2 + 0.012), bodyY, bz],
        r: ALONG_X,
      });
    }
  }

  // Machined heat-sink cooling fins across rear dorsal deck
  for (let i = 0; i < 5; i++) {
    const fz = -0.14 + i * 0.024;
    f.box('heatsink_fins', 'darkIron', w - 0.07, 0.018, 0.009, { p: [0, bodyY + h / 2 + 0.016, fz] });
  }

  // Stamped cipher serial plate & hazard ochre band on forward dorsal deck
  f.box('serial_plate', 'stencilPlate', 0.13, 0.008, 0.056, { p: [-0.02, bodyY + h / 2 + 0.012, 0.048] });
  f.box('cipher_stripe', 'hazardOchre', 0.026, 0.008, 0.074, { p: [0.074, bodyY + h / 2 + 0.012, 0.048] });

  // Recessed pinpoint cyan telemetry diode in a raised dark-iron bezel (strictly tiny pinpoint!)
  f.cyl('diode_bezel', 'darkIron', 0.014, 0.016, 0.01, 8, { p: [0.074, bodyY + h / 2 + 0.015, 0.098] });
  f.cyl('diode_lens', 'diodeCyan', 0.0075, 0.0075, 0.005, 8, { p: [0.074, bodyY + h / 2 + 0.019, 0.098] });

  // Front (+Z) shrouded edge-connector tongue with exposed copper contact pins
  const plugZ = bodyD / 2 - 0.02;
  // Twin armored guide forks flanking the contact bay
  for (const sx of [-1, 1]) {
    f.box('guide_forks', 'darkIron', 0.028, h * 0.72, 0.078, {
      p: [sx * (w / 2 - 0.018), bodyY - 0.004, plugZ + 0.036],
    });
    f.cyl('guide_posts', 'oxidizedBrass', 0.007, 0.007, 0.018, 6, {
      p: [sx * (w / 2 - 0.018), bodyY - 0.004, plugZ + 0.078],
      r: ALONG_Z,
    });
  }
  // Insulating dark void-black substrate tongue
  f.box('pcb_tongue', 'voidRecess', w - 0.075, 0.022, 0.074, { p: [0, bodyY - 0.006, plugZ + 0.034] });
  // 7 crisp exposed copper contact pins on top & bottom of the substrate tongue
  for (let i = -3; i <= 3; i++) {
    const px = i * 0.022;
    f.box('copper_pins_top', 'copperPin', 0.012, 0.005, 0.064, {
      p: [px, bodyY + 0.0065, plugZ + 0.035],
    });
    f.box('copper_pins_bot', 'copperPin', 0.012, 0.005, 0.064, {
      p: [px, bodyY - 0.0185, plugZ + 0.035],
    });
  }

  // Rear (-Z) rugged D-ring extraction pull-handle
  const rearZ = -bodyD / 2 - 0.02;
  for (const sx of [-0.07, 0.07]) {
    f.box('pull_mounts', 'darkIron', 0.024, 0.032, 0.022, { p: [sx, bodyY, rearZ - 0.008] });
  }
  f.strut('pull_bar', 'rubberGrip', [-0.07, bodyY, rearZ - 0.044], [0.07, bodyY, rearZ - 0.044], 0.011, 6);
  f.strut('pull_arm_l', 'darkIron', [-0.07, bodyY, rearZ - 0.01], [-0.07, bodyY, rearZ - 0.044], 0.008, 6);
  f.strut('pull_arm_r', 'darkIron', [0.07, bodyY, rearZ - 0.01], [0.07, bodyY, rearZ - 0.044], 0.008, 6);

  return f;
}

// ---------------------------------------------------------------------------
// 4. grit_pickup_stim_injector.glb
// Heavy industrial medical stim canister in a matte iron protective cage with smoked glass vial & pinpoint crimson indicator
// ---------------------------------------------------------------------------
function buildStimInjector() {
  const f = new PartForge('grit_pickup_stim_injector');

  // Heavy matte-iron flanged base foot + 4 rubber bumper pads (minY = 0)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    f.box('base_pads', 'rubberGrip', 0.044, 0.014, 0.044, {
      p: [Math.cos(a) * 0.095, 0.007, Math.sin(a) * 0.095],
      r: [0, a, 0],
    });
  }
  f.cyl('base_flange', 'darkIron', 0.122, 0.128, 0.038, 12, { p: [0, 0.033, 0] });
  f.cyl('base_collar', 'batteredSteel', 0.096, 0.104, 0.024, 12, { p: [0, 0.062, 0] });

  // Central smoked-glass vial cylinder + internal dark steel plunger shaft + crimson dosage bands
  const vialBot = 0.074;
  const vialH = 0.21;
  const vialMidY = vialBot + vialH / 2;
  f.cyl('smoked_vial', 'smokedGlass', 0.064, 0.064, vialH, 16, { p: [0, vialMidY, 0] });
  // Brass ferrule rings clamping top and bottom of the smoked glass vial
  f.cyl('vial_ferrule_bot', 'oxidizedBrass', 0.072, 0.072, 0.018, 12, { p: [0, vialBot + 0.009, 0] });
  f.cyl('vial_ferrule_top', 'oxidizedBrass', 0.072, 0.072, 0.018, 12, { p: [0, vialBot + vialH - 0.009, 0] });
  // Subtle dark crimson identification ring on upper vial collar
  f.cyl('stim_collar_band', 'crimsonPaint', 0.069, 0.069, 0.022, 12, { p: [0, vialBot + vialH - 0.034, 0] });

  // Matte-iron protective outer cage: 4 heavy vertical/chamfered guard bars + mid-height weld ring
  const cageR = 0.104;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const cx = Math.cos(a) * cageR;
    const cz = Math.sin(a) * cageR;
    f.box('cage_pillars', 'darkIron', 0.024, vialH + 0.036, 0.024, {
      p: [cx, vialMidY, cz],
      r: [0, -a, 0],
    });
    // Heavy rust-weathered anchor bolts at base & top collar
    f.cyl('cage_bolts', 'heavyRust', 0.007, 0.007, 0.014, 6, {
      p: [Math.cos(a) * (cageR + 0.012), 0.04, Math.sin(a) * (cageR + 0.012)],
      r: [0, -a, Math.PI / 2],
    });
  }
  // Mid-height matte-iron protective guard ring around the cage
  f.torus('cage_mid_ring', 'darkIron', cageR + 0.004, 0.012, 5, 16, {
    p: [0, vialMidY, 0],
    r: [Math.PI / 2, 0, 0],
  });

  // Heavy top injector head cap & armored plunger actuator
  const headBot = vialBot + vialH;
  f.cyl('head_housing', 'darkIron', 0.114, 0.118, 0.048, 12, { p: [0, headBot + 0.024, 0] });
  f.cyl('head_cap', 'batteredSteel', 0.088, 0.104, 0.028, 12, { p: [0, headBot + 0.062, 0] });
  // Spring-loaded crimson/steel autoinjector plunger button on top
  f.cyl('plunger_stem', 'oxidizedIron', 0.034, 0.038, 0.032, 10, { p: [0, headBot + 0.088, 0] });
  f.cyl('plunger_cap', 'crimsonPaint', 0.046, 0.042, 0.016, 10, { p: [0, headBot + 0.108, 0] });

  // Stamped medical batch plate + pinpoint crimson indicator on front (+Z) of head housing
  f.box('batch_plate', 'stencilPlate', 0.072, 0.028, 0.012, { p: [-0.016, headBot + 0.024, 0.114] });
  f.cyl('indicator_bezel', 'darkIron', 0.013, 0.015, 0.014, 8, {
    p: [0.044, headBot + 0.024, 0.112],
    r: ALONG_Z,
  });
  f.cyl('indicator_led', 'diodeCrimson', 0.007, 0.007, 0.006, 8, {
    p: [0.044, headBot + 0.024, 0.119],
    r: ALONG_Z,
  });

  // Side pressure relief valve & brass pull-ring safety pin (+X)
  f.cyl('relief_valve', 'oxidizedBrass', 0.016, 0.018, 0.034, 8, {
    p: [0.122, headBot + 0.024, 0],
    r: ALONG_X,
  });
  f.torus('safety_ring', 'oxidizedBrass', 0.022, 0.005, 5, 12, {
    p: [0.146, headBot + 0.008, 0],
    r: [0, Math.PI / 2, 0],
  });

  return f;
}

const CATALOG = [
  { id: 'grit_pickup_scrip_case', build: buildScripCase, emissive: false },
  { id: 'grit_pickup_alloy_ingot', build: buildAlloyIngot, emissive: false },
  { id: 'grit_pickup_cipher_module', build: buildCipherModule, emissive: true },
  { id: 'grit_pickup_stim_injector', build: buildStimInjector, emissive: true },
];

// ---------------------------------------------------------------------------
// glTF-Transform Export, Meshopt + WebP Compression & Validation
// ---------------------------------------------------------------------------
async function exportAndOptimize(entry, io, tmpDir, atlas) {
  const forge = entry.build();
  forge.groundCenter();
  const { parts } = forge.buildParts();

  const doc = new Document();
  const buffer = doc.createBuffer(entry.id);
  const scene = doc.createScene(entry.id);
  const rootNode = doc.createNode(entry.id);
  scene.addChild(rootNode);

  const baseTex = doc
    .createTexture(`${entry.id}_baseColor`)
    .setImage(atlas.baseColorPng)
    .setMimeType('image/png');
  const mrTex = doc
    .createTexture(`${entry.id}_metallicRoughness`)
    .setImage(atlas.mrPng)
    .setMimeType('image/png');
  const norTex = doc.createTexture(`${entry.id}_normal`).setImage(atlas.normalPng).setMimeType('image/png');

  const atlasMat = doc
    .createMaterial('grit_pickup_industrial_atlas')
    .setBaseColorFactor([1, 1, 1, 1])
    .setRoughnessFactor(1.0)
    .setMetallicFactor(1.0)
    .setBaseColorTexture(baseTex)
    .setMetallicRoughnessTexture(mrTex)
    .setNormalTexture(norTex)
    .setNormalScale(0.75);

  if (entry.emissive) {
    const emissiveExt = doc.createExtension(KHRMaterialsEmissiveStrength);
    const emTex = doc
      .createTexture(`${entry.id}_emissive`)
      .setImage(atlas.emissivePng)
      .setMimeType('image/png');
    const strength = emissiveExt.createEmissiveStrength().setEmissiveStrength(1.15);
    atlasMat
      .setEmissiveFactor([1, 1, 1])
      .setEmissiveTexture(emTex)
      .setExtension('KHR_materials_emissive_strength', strength);
  }

  const geos = parts.map((p) => p.geo);
  const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
  if (geos.length > 1) for (const g of geos) g.dispose();

  const posArr = new Float32Array(merged.attributes.position.array);
  const norArr = new Float32Array(merged.attributes.normal.array);
  const uvArr = new Float32Array(merged.attributes.uv.array);
  const count = merged.attributes.position.count;
  const idxArr = count > 65535 ? new Uint32Array(count) : new Uint16Array(count);
  for (let i = 0; i < count; i++) idxArr[i] = i;

  const posAcc = doc.createAccessor(`${entry.id}_pos`).setType('VEC3').setArray(posArr).setBuffer(buffer);
  const norAcc = doc.createAccessor(`${entry.id}_nor`).setType('VEC3').setArray(norArr).setBuffer(buffer);
  const uvAcc = doc.createAccessor(`${entry.id}_uv`).setType('VEC2').setArray(uvArr).setBuffer(buffer);
  const idxAcc = doc.createAccessor(`${entry.id}_idx`).setType('SCALAR').setArray(idxArr).setBuffer(buffer);

  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', posAcc)
    .setAttribute('NORMAL', norAcc)
    .setAttribute('TEXCOORD_0', uvAcc)
    .setIndices(idxAcc)
    .setMaterial(atlasMat);

  const mesh = doc.createMesh(entry.id).addPrimitive(prim);
  rootNode.addChild(doc.createNode(entry.id).setMesh(mesh));
  merged.dispose();

  await doc.transform(weld());

  const rawPath = path.join(tmpDir, `${entry.id}.raw.glb`);
  const outPath = path.join(OUT_DIR, `${entry.id}.glb`);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  await io.write(rawPath, doc);

  execFileSync(
    CLI,
    [
      'optimize',
      rawPath,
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
  const valid = /No errors found/.test(valOut);
  if (!valid) {
    throw new Error(`Validation failed for ${outPath}:\n${valOut}`);
  }

  const lintOut = execFileSync(process.execPath, [ASSET_LINT, outPath, 'prop'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (!/\bOK\b/.test(lintOut)) {
    throw new Error(`Asset lint failed for ${outPath}:\n${lintOut}`);
  }

  const finalDoc = await io.read(outPath);
  const report = inspect(finalDoc);
  const tris = Math.round(report.scenes.properties.reduce((sum, s) => sum + s.renderVertexCount / 3, 0));
  const materials = report.materials.properties.length;
  const bytes = fs.statSync(outPath).size;
  const minY = report.scenes.properties[0]?.bboxMin[1] ?? 0;

  if (tris > TRI_BUDGET) {
    throw new Error(`${entry.id}: ${tris} tris exceeds pickup budget (${TRI_BUDGET})`);
  }
  if (materials !== 1) {
    throw new Error(`${entry.id}: expected 1 material, got ${materials}`);
  }
  if (Math.abs(minY) > 0.01) {
    throw new Error(`${entry.id}: ground pivot off-center (minY=${minY.toFixed(4)})`);
  }

  return {
    id: entry.id,
    file: path.relative(ROOT, outPath),
    tris,
    materials,
    bytes,
    kb: (bytes / 1024).toFixed(2),
    minY: Number(minY.toFixed(5)),
    valid,
    lintOk: true,
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const atlas = await buildPickupAtlasTextures();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-pickups-grit-'));
process.on('exit', () => fs.rmSync(tmpDir, { recursive: true, force: true }));

const results = [];
for (const entry of CATALOG) {
  const res = await exportAndOptimize(entry, io, tmpDir, atlas);
  results.push(res);
  console.log(
    `[forge-pickups-grit] ${res.file} | ${res.tris}/${TRI_BUDGET} tris | ${res.materials} mat | ${res.kb} KB | minY=${res.minY} | valid=${res.valid} | lint=OK`,
  );
}

console.log(`\n[forge-pickups-grit] Forged and validated ${results.length} gritty pickup GLBs.`);
