#!/usr/bin/env node
/**
 * Deterministic Brutalist-Industrial Gear & Armor Loot Drop GLB Forge for Collex (`Collex-2hx`).
 *
 * Generates 4 validated, Meshopt + WebP compressed gritty gear/armor drop GLBs
 * in `public/assets/props/grit_drop_*.glb` (<= 1,800 tris each, 1 material, +Y up, minY = 0):
 *  1. grit_drop_helmet_shell.glb   — scuffed matte-ceramic & dark-visor operative helmet shell resting on a steel transit tray
 *  2. grit_drop_pauldron_plate.glb — chipped arterial-crimson & oxidized-titanium asymmetric shoulder plate with bolt tabs
 *  3. grit_drop_relay_core.glb     — compact armored tungsten-and-copper telemetry relay module with pinpoint cyan status LED
 *  4. grit_drop_coat_bundle.glb    — folded matte-obsidian technical field coat strapped with heavy iron buckles
 *
 * Follows the single-material 256x256 distressed PBR atlas pattern (`scripts/forge-pickups-grit.mjs`),
 * aligned strictly with `MOOD.md` and `DESIGN.md` (zero glowing fantasy chests or neon sci-fi orbs).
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
// Distressed 4x4 256x256 Brutalist Gear Drop PBR Atlas (1 material per GLB)
// ---------------------------------------------------------------------------
const ATLAS_SIZE = 256;
const cellBox4 = (col, row, m = 0.025) => [col / 4 + m, row / 4 + m, (col + 1) / 4 - m, (row + 1) / 4 - m];

const MATERIAL_SPECS = {
  // Row 0: Steels, Irons, Oxidized Titanium & Void Recess
  batteredSteel: { col: 0, row: 0, uvBox: cellBox4(0, 0) },
  darkIron: { col: 1, row: 0, uvBox: cellBox4(1, 0) },
  oxidizedTitanium: { col: 2, row: 0, uvBox: cellBox4(2, 0) },
  voidRecess: { col: 3, row: 0, uvBox: cellBox4(3, 0) },

  // Row 1: Matte Ceramic, Dark Visor, Tungsten & Copper
  matteCeramic: { col: 0, row: 1, uvBox: cellBox4(0, 1) },
  darkVisor: { col: 1, row: 1, uvBox: cellBox4(1, 1) },
  darkTungsten: { col: 2, row: 1, uvBox: cellBox4(2, 1) },
  copperCoil: { col: 3, row: 1, uvBox: cellBox4(3, 1) },

  // Row 2: Technical Coat Cloth, Straps, Brass & Stencil Plate
  obsidianCloth: { col: 0, row: 2, uvBox: cellBox4(0, 2) },
  rubberStrap: { col: 1, row: 2, uvBox: cellBox4(1, 2) },
  oxidizedBrass: { col: 2, row: 2, uvBox: cellBox4(2, 2) },
  stencilPlate: { col: 3, row: 2, uvBox: cellBox4(3, 2) },

  // Row 3: Chipped Crimson Armor, Crimson Coat Lining, Heavy Rust & Pinpoint Cyan LED
  crimsonArmor: { col: 0, row: 3, uvBox: cellBox4(0, 3) },
  crimsonLining: { col: 1, row: 3, uvBox: cellBox4(1, 3) },
  heavyRust: { col: 2, row: 3, uvBox: cellBox4(2, 3) },
  diodeCyan: { col: 3, row: 3, uvBox: cellBox4(3, 3) },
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

async function buildDropAtlasTextures() {
  const size = ATLAS_SIZE;
  const cell = size / 4;
  const baseBuf = Buffer.alloc(size * size * 4);
  const mrBuf = Buffer.alloc(size * size * 4);
  const emBuf = Buffer.alloc(size * size * 4);
  const heightMap = new Float32Array(size * size);

  const cBatteredSteel = hexBytes('#2B3038');
  const cDarkIron = hexBytes('#16181D');
  const cOxTitanium = hexBytes('#676F78');
  const cTitaniumPrimer = hexBytes('#4A5058');
  const cVoidRecess = hexBytes('#07080A');
  const cCeramic = hexBytes('#D5D8DD');
  const cCeramicChip = hexBytes('#3D424A');
  const cVisor = hexBytes('#0A0D12');
  const cTungsten = hexBytes('#22262E');
  const cCopper = hexBytes('#9E5B34');
  const cObsidianCloth = hexBytes('#111318');
  const cRubberStrap = hexBytes('#1A1C21');
  const cBrass = hexBytes('#8F7239');
  const cVerdigris = hexBytes('#3B5347');
  const cStencilBg = hexBytes('#1C1F25');
  const cStencilInk = hexBytes('#D8DBE0');
  const cCrimsonArmor = hexBytes('#821826');
  const cCrimsonLining = hexBytes('#66121F');
  const cHeavyRust = hexBytes('#602B18');
  const cCyan = hexBytes('#18E0D0');

  for (let y = 0; y < size; y++) {
    const row = Math.min(3, Math.floor(y / cell));
    const qy = y % cell;
    for (let x = 0; x < size; x++) {
      const qx = x % cell;
      const col = Math.min(3, Math.floor(x / cell));
      const idx = (y * size + x) * 4;

      const fine = hash2d(x, y) - 0.5;
      const grime = valueNoise2d(x, y, 8) - 0.5;
      const blotch = valueNoise2d(x + 31, y + 59, 14) - 0.5;
      const streak = (hash2d(Math.floor(x / 4), y) - 0.5) * 14;
      const scratchMask = hash2d(Math.floor(x / 6), y * 3) > 0.86 ? 1 : 0;
      const chipMask = grime < -0.19 || scratchMask > 0;

      let rgb = cBatteredSteel;
      let rough = 0.65;
      let metal = 0.7;
      let height = 0.5;
      let em = [0, 0, 0];

      if (row === 0 && col === 0) {
        // batteredSteel: scratched dark gunmetal tray steel with light rust specks
        const rustSpeck = blotch > 0.24 ? (blotch - 0.24) * 2.1 : 0;
        const d = streak * 0.8 + grime * 16 + scratchMask * 20;
        rgb = [
          cBatteredSteel[0] + d + rustSpeck * 18,
          cBatteredSteel[1] + d - rustSpeck * 6,
          cBatteredSteel[2] + d - rustSpeck * 12,
        ];
        rough = Math.max(0.42, Math.min(0.74, 0.55 - scratchMask * 0.1 + rustSpeck * 0.18));
        metal = Math.max(0.48, 0.8 - rustSpeck * 0.25);
        height = 0.5 + streak * 0.01 + scratchMask * 0.2;
      } else if (row === 0 && col === 1) {
        // darkIron: matte sand-cast structural iron & heavy buckles
        const pit = grime * 14 + fine * 10 + scratchMask * 12;
        rgb = [cDarkIron[0] + pit, cDarkIron[1] + pit, cDarkIron[2] + pit];
        rough = Math.max(0.58, Math.min(0.84, 0.72 - scratchMask * 0.08 + grime * 0.1));
        metal = 0.72;
        height = 0.5 + fine * 0.22 + scratchMask * 0.14;
      } else if (row === 0 && col === 2) {
        // oxidizedTitanium: brushed & weathered salvage titanium armor plate
        const ox = blotch > 0.2 ? (blotch - 0.2) * 1.8 : 0;
        const pit = blotch < -0.22 ? -18 : 0;
        const d = streak * 0.85 + grime * 14 + scratchMask * 16 + pit;
        rgb = [cOxTitanium[0] + d - ox * 8, cOxTitanium[1] + d - ox * 10, cOxTitanium[2] + d - ox * 14];
        rough = Math.max(0.34, Math.min(0.64, 0.44 - scratchMask * 0.08 + ox * 0.18 + (pit < 0 ? 0.16 : 0)));
        metal = Math.max(0.58, 0.85 - ox * 0.2);
        height = 0.5 + streak * 0.012 + (pit < 0 ? -0.2 : 0) + scratchMask * 0.16;
      } else if (row === 0 && col === 3) {
        // voidRecess: deep matte black shadow pocket
        rgb = [cVoidRecess[0] + fine * 3, cVoidRecess[1] + fine * 3, cVoidRecess[2] + fine * 3];
        rough = 0.94;
        metal = 0.05;
        height = 0.45 + fine * 0.06;
      } else if (row === 1 && col === 0) {
        // matteCeramic: scuffed matte chalk-white operative helmet ceramic with edge scuffs & grime
        const edgeScuff = qx < 7 || qx > cell - 7 || qy < 7 || qy > cell - 7;
        if ((edgeScuff && grime < 0.05) || (scratchMask > 0 && blotch < -0.05)) {
          const d = fine * 12;
          rgb = [cCeramicChip[0] + d, cCeramicChip[1] + d, cCeramicChip[2] + d];
          rough = 0.72;
          metal = 0.25;
          height = 0.44 + fine * 0.1;
        } else {
          const soot = grime * 18 + blotch * 10 + fine * 6;
          rgb = [cCeramic[0] + soot, cCeramic[1] + soot, cCeramic[2] + soot - 2];
          rough = Math.max(0.45, Math.min(0.68, 0.56 - grime * 0.08));
          metal = 0.08;
          height = 0.54 + fine * 0.08;
        }
      } else if (row === 1 && col === 1) {
        // darkVisor: low-roughness pitch-black reflective visor with hairline micro-scuffs
        const microScratch = scratchMask > 0 && blotch > 0.1;
        const d = fine * 4 + (microScratch ? 18 : 0);
        rgb = [cVisor[0] + d, cVisor[1] + d + 1, cVisor[2] + d + 2];
        rough = microScratch ? 0.34 : 0.12;
        metal = microScratch ? 0.4 : 0.65;
        height = microScratch ? 0.46 : 0.5;
      } else if (row === 1 && col === 2) {
        // darkTungsten: dense sintered dark-graphite armored tungsten housing
        const d = grime * 12 + fine * 8 + scratchMask * 14;
        rgb = [cTungsten[0] + d, cTungsten[1] + d + 1, cTungsten[2] + d + 3];
        rough = Math.max(0.38, Math.min(0.62, 0.48 - scratchMask * 0.08));
        metal = 0.88;
        height = 0.5 + fine * 0.16 + scratchMask * 0.15;
      } else if (row === 1 && col === 3) {
        // copperCoil: brushed & wound copper relay windings and contact busbars
        const coilRib = qy % 4 === 0 ? -14 : 6;
        const d = streak * 0.45 + grime * 12 + coilRib + scratchMask * 12;
        rgb = [cCopper[0] + d, cCopper[1] + d * 0.65, cCopper[2] + d * 0.45];
        rough = Math.max(0.3, Math.min(0.54, 0.38 - scratchMask * 0.08));
        metal = 0.86;
        height = 0.5 + (coilRib > 0 ? 0.16 : -0.16);
      } else if (row === 2 && col === 0) {
        // obsidianCloth: matte-obsidian ripstop technical field coat weave
        const ripstop = qx % 6 === 0 || qy % 6 === 0 ? 4 : -1;
        const twill = (qx + qy) % 3 === 0 ? 2 : -1;
        const dust = blotch > 0.22 ? (blotch - 0.22) * 18 : 0;
        const d = ripstop + twill + fine * 4 + dust;
        rgb = [cObsidianCloth[0] + d, cObsidianCloth[1] + d, cObsidianCloth[2] + d + 1];
        rough = Math.max(0.8, Math.min(0.92, 0.86 + grime * 0.06));
        metal = 0.04;
        height = 0.5 + ripstop * 0.04 + twill * 0.03;
      } else if (row === 2 && col === 1) {
        // rubberStrap: heavy woven webbing / knurled rubber bumper strap
        const weave = qx % 4 === 0 || qy % 3 === 0 ? -3 : 3;
        rgb = [
          cRubberStrap[0] + weave + fine * 4,
          cRubberStrap[1] + weave + fine * 4,
          cRubberStrap[2] + weave + fine * 4,
        ];
        rough = 0.86;
        metal = 0.05;
        height = 0.5 + (weave > 0 ? 0.14 : -0.14);
      } else if (row === 2 && col === 2) {
        // oxidizedBrass: tarnished brass fasteners & D-rings with verdigris crevices
        if (grime < -0.18) {
          rgb = [cVerdigris[0] + fine * 8, cVerdigris[1] + fine * 8, cVerdigris[2] + fine * 8];
          rough = 0.78;
          metal = 0.34;
          height = 0.53 + fine * 0.12;
        } else {
          const d = streak * 0.6 + grime * 16 + scratchMask * 14;
          rgb = [cBrass[0] + d, cBrass[1] + d * 0.85, cBrass[2] + d * 0.5];
          rough = Math.max(0.42, Math.min(0.66, 0.52 - scratchMask * 0.1));
          metal = 0.78;
          height = 0.5 + fine * 0.14;
        }
      } else if (row === 2 && col === 3) {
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
      } else if (row === 3 && col === 0) {
        // crimsonArmor: chipped arterial-crimson armor paint over bare titanium primer
        const edgeChip = qx < 6 || qx > cell - 6 || qy < 6 || qy > cell - 6;
        if (chipMask || (edgeChip && blotch < 0.1)) {
          const d = fine * 10 + streak * 0.35;
          rgb = [cTitaniumPrimer[0] + d, cTitaniumPrimer[1] + d, cTitaniumPrimer[2] + d];
          rough = 0.52;
          metal = 0.72;
          height = 0.44 + fine * 0.1;
        } else {
          const wear = grime * 16 + fine * 6;
          rgb = [cCrimsonArmor[0] + wear, cCrimsonArmor[1] + wear * 0.4, cCrimsonArmor[2] + wear * 0.4];
          rough = 0.64;
          metal = 0.2;
          height = 0.54 + fine * 0.08;
        }
      } else if (row === 3 && col === 1) {
        // crimsonLining: matte arterial-crimson inner technical coat lining
        const weave = (qx + qy) % 4 === 0 ? -3 : 2;
        const d = weave + grime * 10 + fine * 4;
        rgb = [cCrimsonLining[0] + d, cCrimsonLining[1] + d * 0.4, cCrimsonLining[2] + d * 0.45];
        rough = 0.82;
        metal = 0.05;
        height = 0.5 + weave * 0.03;
      } else if (row === 3 && col === 2) {
        // heavyRust: flaky dark rust scale & weld slag
        const scale = grime * 26 + fine * 14 + blotch * 12;
        rgb = [cHeavyRust[0] + scale, cHeavyRust[1] + scale * 0.52, cHeavyRust[2] + scale * 0.34];
        rough = 0.84;
        metal = 0.36;
        height = 0.48 + grime * 0.3 + fine * 0.2;
      } else {
        // diodeCyan: pinpoint telemetry cyan status LED
        rgb = cCyan;
        em = cCyan;
        rough = 0.28;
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

  sphere(
    part,
    mat,
    r,
    wSeg = 14,
    hSeg = 10,
    phiStart = 0,
    phiLen = Math.PI * 2,
    thetaStart = 0,
    thetaLen = Math.PI,
    xform,
  ) {
    return this.add(
      part,
      mat,
      new THREE.SphereGeometry(r, wSeg, hSeg, phiStart, phiLen, thetaStart, thetaLen),
      xform,
    );
  }

  torus(part, mat, r, tube, radialSeg = 5, tubularSeg = 14, xform) {
    return this.add(part, mat, new THREE.TorusGeometry(r, tube, radialSeg, tubularSeg), xform);
  }

  curvedPlate(part, mat, rInner, rOuter, depth, thetaStart, thetaLen, segs = 7, bevel = 0.004, xform) {
    const thetaEnd = thetaStart + thetaLen;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, rOuter, thetaStart, thetaEnd, false);
    shape.absarc(0, 0, rInner, thetaEnd, thetaStart, true);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: segs,
    });
    g.translate(0, 0, -depth / 2);
    return this.add(part, mat, g, xform);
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

// ---------------------------------------------------------------------------
// 1. grit_drop_helmet_shell.glb
// Scuffed matte-ceramic & dark-visor operative helmet shell resting on a steel transit tray
// ---------------------------------------------------------------------------
function buildHelmetShell() {
  const f = new PartForge('grit_drop_helmet_shell');
  const tw = 0.37;
  const td = 0.33;
  const footH = 0.012;
  const deckH = 0.018;
  const deckY = footH + deckH / 2;

  // Steel transit tray: 4 rubber corner shock feet (minY = 0)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      f.box('tray_feet', 'rubberStrap', 0.048, footH, 0.048, {
        p: [sx * (tw / 2 - 0.03), footH / 2, sz * (td / 2 - 0.03)],
      });
      // Corner titanium bumper brackets on tray rim
      f.box('tray_corners', 'oxidizedTitanium', 0.042, 0.034, 0.042, {
        p: [sx * (tw / 2 - 0.008), footH + 0.017, sz * (td / 2 - 0.008)],
      });
    }
  }

  // Main chamfered battered-steel transit tray bed + recessed rubber cradle mat
  f.chamferBox('tray_deck', 'batteredSteel', tw, deckH, td, 0.006, { p: [0, deckY, 0] });
  f.box('tray_liner', 'voidRecess', tw - 0.06, 0.006, td - 0.06, { p: [0, footH + deckH + 0.002, 0] });

  // Raised perimeter containment lip rails
  const railY = footH + deckH + 0.01;
  f.box('tray_rail_f', 'darkIron', tw - 0.06, 0.022, 0.018, { p: [0, railY, td / 2 - 0.01] });
  f.box('tray_rail_b', 'darkIron', tw - 0.06, 0.022, 0.018, { p: [0, railY, -td / 2 + 0.01] });
  f.box('tray_rail_l', 'darkIron', 0.018, 0.022, td - 0.06, { p: [-tw / 2 + 0.01, railY, 0] });
  f.box('tray_rail_r', 'darkIron', 0.018, 0.022, td - 0.06, { p: [tw / 2 - 0.01, railY, 0] });

  // Side steel carry handles on transit tray (-X / +X)
  for (const sx of [-1, 1]) {
    const hx = sx * (tw / 2 + 0.008);
    f.box('tray_handle_mount', 'darkIron', 0.014, 0.02, 0.09, { p: [hx, deckY + 0.004, 0] });
    f.strut(
      'tray_handle_bar',
      'batteredSteel',
      [hx + sx * 0.02, deckY + 0.008, -0.044],
      [hx + sx * 0.02, deckY + 0.008, 0.044],
      0.007,
      6,
    );
    f.strut(
      'tray_handle_arm1',
      'darkIron',
      [hx, deckY + 0.004, -0.042],
      [hx + sx * 0.02, deckY + 0.008, -0.042],
      0.005,
      5,
    );
    f.strut(
      'tray_handle_arm2',
      'darkIron',
      [hx, deckY + 0.004, 0.042],
      [hx + sx * 0.02, deckY + 0.008, 0.042],
      0.005,
      5,
    );
  }

  // Front (+Z) stamped asset tag & brass tie-down lugs on tray rim
  f.box('tray_stencil', 'stencilPlate', 0.11, 0.014, 0.026, { p: [-0.03, railY + 0.004, td / 2 - 0.005] });
  f.box('tray_crimson_tab', 'crimsonArmor', 0.036, 0.012, 0.024, {
    p: [0.06, railY + 0.004, td / 2 - 0.005],
  });
  for (const bx of [-0.11, 0.11]) {
    f.cyl('tray_rivets', 'oxidizedBrass', 0.006, 0.006, 0.008, 6, { p: [bx, railY + 0.011, td / 2 - 0.01] });
  }

  // Rubberized circular helmet cradle ring sitting in tray center
  const trayTopY = footH + deckH + 0.004;
  f.torus('cradle_ring', 'rubberStrap', 0.098, 0.014, 4, 10, {
    p: [0, trayTopY + 0.011, 0],
    r: [Math.PI / 2, 0, 0],
  });

  // Operative helmet shell (canted slightly for authentic salvaged/dropped poise)
  const hPos = [0, trayTopY + 0.108, -0.008];
  const hYaw = 0.14;
  const hPitch = 0.05;
  const cosY = Math.cos(hYaw);
  const sinY = Math.sin(hYaw);
  const helmPt = (lx, ly, lz) => [
    hPos[0] + lx * cosY + lz * sinY,
    hPos[1] + ly,
    hPos[2] - lx * sinY + lz * cosY,
  ];

  // Inner solid dark liner + neck seal ring (eliminates any open single-sided shell cavity)
  f.cyl('helmet_inner_core', 'voidRecess', 0.102, 0.096, 0.095, 10, {
    p: helmPt(0, -0.034, 0),
    r: [hPitch, hYaw, 0],
  });
  f.torus('helmet_neck_gasket', 'rubberStrap', 0.102, 0.015, 4, 10, {
    p: helmPt(0, -0.072, 0),
    r: [Math.PI / 2 + hPitch, 0, hYaw],
  });

  // Main scuffed matte-ceramic upper dome shell
  f.sphere('helmet_dome', 'matteCeramic', 0.122, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.62, {
    p: hPos,
    r: [hPitch, hYaw, 0],
  });

  // Stepped brow visor hood & occipital rear nape armor block
  f.curvedPlate('helmet_brow_hood', 'matteCeramic', 0.112, 0.13, 0.022, Math.PI * 0.2, Math.PI * 0.6, 5, 0, {
    p: helmPt(0, 0.06, 0.008),
    r: [Math.PI / 2 + hPitch, 0, -hYaw],
  });
  f.curvedPlate(
    'helmet_nape_skirt',
    'matteCeramic',
    0.106,
    0.125,
    0.064,
    -Math.PI * 0.85,
    Math.PI * 0.7,
    6,
    0,
    {
      p: helmPt(0, -0.044, -0.004),
      r: [Math.PI / 2 + hPitch, 0, -hYaw],
    },
  );

  // Sagittal crown vent spine (`darkIron` + `oxidizedTitanium` ridge)
  f.box('helmet_crown_spine', 'darkIron', 0.026, 0.024, 0.16, {
    p: helmPt(0, 0.118, -0.012),
    r: [hPitch, hYaw, 0],
  });
  f.box('helmet_crown_cap', 'oxidizedTitanium', 0.016, 0.014, 0.09, {
    p: helmPt(0, 0.128, -0.03),
    r: [hPitch, hYaw, 0],
  });

  // Pitch-black recessed curved bubble visor (+Z face)
  f.sphere(
    'helmet_visor',
    'darkVisor',
    0.124,
    10,
    6,
    Math.PI * 0.19,
    Math.PI * 0.62,
    Math.PI * 0.34,
    Math.PI * 0.32,
    {
      p: helmPt(0, 0.002, 0.004),
      r: [hPitch, hYaw, 0],
    },
  );

  // Dark iron chin bar & cheek armor flanges framing the bottom of the visor
  f.curvedPlate('helmet_chin_guard', 'darkIron', 0.108, 0.126, 0.034, Math.PI * 0.24, Math.PI * 0.52, 5, 0, {
    p: helmPt(0, -0.056, 0.006),
    r: [Math.PI / 2 + hPitch, 0, -hYaw],
  });

  // Twin side telemetry ear pods + swept Sputnik wire antenna stub on right side (+X)
  for (const sx of [-1, 1]) {
    f.cyl('ear_pod', 'darkIron', 0.028, 0.032, 0.022, 8, {
      p: helmPt(sx * 0.12, -0.008, -0.01),
      r: [0, hYaw, -Math.PI / 2],
    });
    f.cyl('ear_bolt', 'oxidizedBrass', 0.009, 0.009, 0.008, 6, {
      p: helmPt(sx * 0.133, -0.008, -0.01),
      r: [0, hYaw, -Math.PI / 2],
    });
  }
  f.box('helmet_crimson_mark', 'crimsonArmor', 0.012, 0.03, 0.048, {
    p: helmPt(0.114, 0.028, 0.024),
    r: [hPitch, hYaw, -0.22],
  });
  f.strut(
    'sputnik_antenna',
    'oxidizedTitanium',
    helmPt(0.126, 0.012, -0.014),
    helmPt(0.148, 0.088, -0.11),
    0.0035,
    5,
  );

  return f;
}

// ---------------------------------------------------------------------------
// 2. grit_drop_pauldron_plate.glb
// Chipped arterial-crimson & oxidized-titanium asymmetric shoulder plate with bolt tabs
// ---------------------------------------------------------------------------
function buildPauldronPlate() {
  const f = new PartForge('grit_drop_pauldron_plate');

  // Lower titanium structural mounting cuff & bottom rubberized liner skids (contacts floor cleanly)
  f.curvedPlate(
    'pauldron_base_titanium',
    'oxidizedTitanium',
    0.112,
    0.138,
    0.15,
    Math.PI * 0.06,
    Math.PI * 0.86,
    7,
    0.004,
    {
      p: [0, 0.015, 0],
      r: [0.12, 0.14, 0],
    },
  );
  for (const sx of [-1, 1]) {
    f.box('inner_pad_skids', 'rubberStrap', 0.042, 0.02, 0.155, {
      p: [sx * 0.122, 0.012, 0],
      r: [0, 0.14, sx * 0.16],
    });
  }

  // Primary asymmetric chipped arterial-crimson upper shoulder carapace (arch centered at +Y crown)
  f.curvedPlate(
    'pauldron_crimson_main',
    'crimsonArmor',
    0.124,
    0.158,
    0.18,
    Math.PI * 0.14,
    Math.PI * 0.74,
    7,
    0.005,
    {
      p: [0, 0.024, 0],
      r: [0.12, 0.14, -0.04],
    },
  );

  // Asymmetric high outer blast-deflector shoulder crest (+X side bias)
  f.curvedPlate(
    'pauldron_crest_fin',
    'crimsonArmor',
    0.152,
    0.184,
    0.068,
    Math.PI * 0.24,
    Math.PI * 0.4,
    5,
    0.004,
    {
      p: [0.008, 0.024, -0.015],
      r: [0.12, 0.14, -0.08],
    },
  );
  f.curvedPlate(
    'pauldron_crest_trim',
    'darkIron',
    0.178,
    0.192,
    0.032,
    Math.PI * 0.26,
    Math.PI * 0.36,
    5,
    0,
    {
      p: [0.008, 0.024, -0.015],
      r: [0.12, 0.14, -0.08],
    },
  );

  // Secondary overlapping lower articulated oxidized-titanium lames (cascading down +X outer deltoid)
  f.curvedPlate(
    'lame_titanium_upper',
    'oxidizedTitanium',
    0.132,
    0.16,
    0.11,
    Math.PI * 0.02,
    Math.PI * 0.34,
    5,
    0.004,
    {
      p: [0.016, 0.018, 0.01],
      r: [0.14, 0.14, 0],
    },
  );
  f.curvedPlate(
    'lame_titanium_lower',
    'batteredSteel',
    0.142,
    0.168,
    0.09,
    -Math.PI * 0.05,
    Math.PI * 0.28,
    5,
    0,
    {
      p: [0.024, 0.016, 0.02],
      r: [0.16, 0.14, 0],
    },
  );

  // Prominent protruding iron & titanium bolt tabs around perimeter with oxidized brass hex bolts
  const boltTabSpecs = [
    { p: [0.138, 0.094, 0.082], r: [0.12, 0.2, -0.92] },
    { p: [-0.124, 0.098, 0.088], r: [0.12, -0.2, 0.92] },
    { p: [0.142, 0.084, -0.072], r: [-0.12, 0.2, -0.92] },
    { p: [-0.128, 0.088, -0.076], r: [-0.12, -0.2, 0.92] },
  ];
  for (const tab of boltTabSpecs) {
    f.box('bolt_tab_lug', 'darkIron', 0.044, 0.018, 0.042, tab);
    f.cyl('bolt_tab_washer', 'heavyRust', 0.013, 0.013, 0.008, 6, {
      p: [tab.p[0] + Math.sign(tab.p[0]) * 0.006, tab.p[1] + 0.008, tab.p[2]],
      r: tab.r,
    });
    f.cyl('bolt_tab_hex', 'oxidizedBrass', 0.008, 0.008, 0.014, 6, {
      p: [tab.p[0] + Math.sign(tab.p[0]) * 0.01, tab.p[1] + 0.013, tab.p[2]],
      r: tab.r,
    });
  }

  // Spine reinforcement rib & stamped serial plate on upper collar slope
  f.box('ridge_spine', 'darkIron', 0.032, 0.022, 0.168, { p: [0, 0.186, 0.01], r: [0.12, 0.14, 0] });
  f.box('serial_plate', 'stencilPlate', 0.068, 0.01, 0.038, {
    p: [-0.088, 0.142, 0.046],
    r: [0.12, 0.14, 0.56],
  });

  // Heavy rubberized harness strap & iron cinch buckle protruding from rear lower edge
  f.box('harness_strap', 'rubberStrap', 0.044, 0.014, 0.12, { p: [0.02, 0.018, -0.115], r: [0.06, 0.18, 0] });
  f.box('harness_buckle', 'darkIron', 0.056, 0.022, 0.036, { p: [0.028, 0.024, -0.16], r: [0.06, 0.18, 0] });
  f.cyl('buckle_pin', 'oxidizedBrass', 0.005, 0.005, 0.062, 6, {
    p: [0.028, 0.026, -0.16],
    r: [0, 0.18, Math.PI / 2],
  });

  return f;
}

// ---------------------------------------------------------------------------
// 3. grit_drop_relay_core.glb
// Compact armored tungsten-and-copper telemetry relay module with pinpoint cyan status LED
// ---------------------------------------------------------------------------
function buildRelayCore() {
  const f = new PartForge('grit_drop_relay_core');
  const w = 0.24;
  const d = 0.24;
  const footH = 0.014;
  const bodyH = 0.135;
  const bodyY = footH + bodyH / 2 + 0.008;

  // 4 rubber bumper shock feet + heavy iron base skid plate (minY = 0)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      f.box('base_feet', 'rubberStrap', 0.048, footH, 0.048, {
        p: [sx * (w / 2 - 0.024), footH / 2, sz * (d / 2 - 0.024)],
      });
    }
  }
  f.chamferBox('base_skid', 'darkIron', w + 0.016, 0.02, d + 0.016, 0.006, { p: [0, footH + 0.01, 0] });

  // Central deep void recessed core housing
  f.box('inner_void_core', 'voidRecess', w - 0.036, bodyH - 0.016, d - 0.036, { p: [0, bodyY, 0] });

  // 4 heavy sintered dark-tungsten vertical corner armor pillars
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      f.chamferBox('corner_pillars', 'darkTungsten', 0.072, bodyH, 0.072, 0.008, {
        p: [sx * (w / 2 - 0.026), bodyY, sz * (d / 2 - 0.026)],
      });
      // Top corner hex anchor bolts
      f.cyl('corner_bolts', 'oxidizedBrass', 0.007, 0.007, 0.01, 6, {
        p: [sx * (w / 2 - 0.026), bodyY + bodyH / 2 + 0.018, sz * (d / 2 - 0.026)],
      });
    }
  }

  // Exposed copper telemetry coils & vertical busbars visible inside the 4 recessed bays
  // Central wound copper induction core ring stack
  for (let i = 0; i < 3; i++) {
    const ry = bodyY - 0.028 + i * 0.028;
    f.torus('copper_coils', 'copperCoil', 0.088, 0.011, 5, 14, {
      p: [0, ry, 0],
      r: [Math.PI / 2, 0, 0],
    });
  }
  // Exposed copper busbar blades on front/back/sides
  for (const sx of [-0.028, 0, 0.028]) {
    f.box('copper_bus_fb', 'copperCoil', 0.012, bodyH - 0.036, d - 0.012, { p: [sx, bodyY, 0] });
    f.box('copper_bus_lr', 'copperCoil', w - 0.012, bodyH - 0.036, 0.012, { p: [0, bodyY, sx] });
  }

  // Protective dark-iron cage guard bars spanning across the side copper coil bays
  for (const side of [-1, 1]) {
    f.box('cage_bar_z', 'darkIron', 0.11, 0.014, 0.014, { p: [0, bodyY, side * (d / 2 - 0.006)] });
    f.box('cage_bar_x', 'darkIron', 0.014, 0.014, 0.11, { p: [side * (w / 2 - 0.006), bodyY, 0] });
  }

  // Heavy chamfered dark-tungsten top armor cap + oxidized titanium heat-spreader plate
  const topY = bodyY + bodyH / 2 + 0.01;
  f.chamferBox('top_cap', 'darkTungsten', w + 0.012, 0.026, d + 0.012, 0.007, { p: [0, topY, 0] });
  f.box('top_titanium_deck', 'oxidizedTitanium', w - 0.09, 0.012, d - 0.09, { p: [0, topY + 0.016, 0] });

  // Armored coaxial telemetry mast stub & copper pin port on top-rear
  f.cyl('mast_collar', 'darkIron', 0.034, 0.04, 0.024, 8, { p: [-0.032, topY + 0.032, -0.028] });
  f.cyl('mast_sleeve', 'oxidizedTitanium', 0.02, 0.022, 0.034, 8, { p: [-0.032, topY + 0.056, -0.028] });
  f.cyl('mast_copper_pin', 'copperCoil', 0.009, 0.009, 0.022, 8, { p: [-0.032, topY + 0.078, -0.028] });

  // Stamped serial plate + pinpoint cyan telemetry status LED in raised dark-iron bezel
  f.box('serial_plate', 'stencilPlate', 0.088, 0.008, 0.034, { p: [0.024, topY + 0.024, 0.048] });
  f.cyl('diode_bezel', 'darkIron', 0.014, 0.017, 0.012, 8, { p: [0.052, topY + 0.025, -0.036] });
  f.cyl('diode_led', 'diodeCyan', 0.0075, 0.0075, 0.005, 8, { p: [0.052, topY + 0.031, -0.036] });

  // Side battered-steel locking bail clasps (-X / +X)
  for (const sx of [-1, 1]) {
    const cx = sx * (w / 2 + 0.012);
    f.box('side_clasp', 'batteredSteel', 0.016, 0.058, 0.052, { p: [cx, bodyY, 0] });
    f.cyl('clasp_rivet', 'heavyRust', 0.006, 0.006, 0.012, 6, { p: [cx + sx * 0.008, bodyY, 0], r: ALONG_X });
  }

  return f;
}

// ---------------------------------------------------------------------------
// 4. grit_drop_coat_bundle.glb
// Folded matte-obsidian technical field coat strapped with heavy iron buckles
// ---------------------------------------------------------------------------
function buildCoatBundle() {
  const f = new PartForge('grit_drop_coat_bundle');
  const w = 0.39;
  const d = 0.28;

  // Bottom strap segments resting cleanly on ground (minY = 0)
  const strapXs = [-0.105, 0.105];
  for (const sx of strapXs) {
    f.box('strap_bot', 'rubberStrap', 0.034, 0.009, d + 0.016, { p: [sx, 0.0045, 0] });
  }

  // Tier 1 (bottom fold): folded matte-obsidian technical lower coat hem
  f.chamferBox('coat_fold_bot', 'obsidianCloth', w, 0.048, d, 0.014, { p: [0, 0.032, 0] });

  // Tier 2 (middle fold): slightly inset upper body fold + subtle arterial-crimson inner lining edge peek
  f.chamferBox('coat_fold_mid', 'obsidianCloth', w - 0.022, 0.044, d - 0.018, 0.013, {
    p: [-0.004, 0.072, 0.004],
    r: [0, 0.02, 0],
  });
  f.chamferBox('coat_crimson_lining', 'crimsonLining', w - 0.05, 0.012, 0.032, 0.004, {
    p: [0.008, 0.054, d / 2 - 0.012],
    r: [0, 0.02, 0],
  });

  // Tier 3 (top fold): folded high storm-collar & asymmetric shoulder lapel flap
  f.chamferBox('coat_fold_top', 'obsidianCloth', w - 0.054, 0.038, d - 0.048, 0.012, {
    p: [0.006, 0.108, -0.008],
    r: [0, -0.025, 0],
  });
  // Angled folded storm-collar lapel across top-left
  f.chamferBox('coat_lapel', 'obsidianCloth', 0.175, 0.02, 0.145, 0.008, {
    p: [-0.068, 0.128, 0.012],
    r: [0.08, 0.18, -0.08],
  });
  // Matte titanium snap fasteners & stitched stencil garment spec tag
  f.cyl('collar_snap_1', 'oxidizedTitanium', 0.008, 0.008, 0.006, 8, { p: [-0.115, 0.139, 0.048] });
  f.cyl('collar_snap_2', 'oxidizedTitanium', 0.008, 0.008, 0.006, 8, { p: [-0.02, 0.136, 0.056] });
  f.box('garment_tag', 'stencilPlate', 0.072, 0.006, 0.034, {
    p: [0.048, 0.128, 0.052],
    r: [0, -0.03, 0],
  });

  // Twin heavy webbing compression straps & heavy iron cam-lock buckles
  for (const sx of strapXs) {
    // Front (+Z) & rear (-Z) vertical strap risers hugging the folded coat edges
    f.box('strap_front', 'rubberStrap', 0.034, 0.124, 0.01, { p: [sx, 0.066, d / 2 + 0.003] });
    f.box('strap_rear', 'rubberStrap', 0.034, 0.124, 0.01, { p: [sx, 0.066, -d / 2 - 0.003] });
    // Top tension strap bridge
    f.box('strap_top', 'rubberStrap', 0.034, 0.01, d + 0.016, { p: [sx, 0.131, 0] });

    // Heavy sand-cast iron buckle assembly on top center of each strap
    const bY = 0.141;
    f.box('buckle_frame', 'darkIron', 0.052, 0.018, 0.062, { p: [sx, bY, 0.01] });
    f.box('buckle_slot', 'voidRecess', 0.036, 0.012, 0.044, { p: [sx, bY + 0.004, 0.01] });
    f.box('buckle_tongue', 'batteredSteel', 0.042, 0.014, 0.028, {
      p: [sx, bY + 0.008, 0.022],
      r: [-0.12, 0, 0],
    });
    // Tarnished brass hinge pin & rust rivets on the heavy iron buckle
    f.cyl('buckle_pin', 'oxidizedBrass', 0.0055, 0.0055, 0.058, 6, {
      p: [sx, bY + 0.003, -0.005],
      r: ALONG_X,
    });
    f.cyl('buckle_rivet', 'heavyRust', 0.0055, 0.0055, 0.008, 6, {
      p: [sx, bY + 0.01, -0.018],
    });
  }

  // Heavy iron carry D-ring & strap tab protruding from the front-right strap
  f.box('dring_tab', 'rubberStrap', 0.028, 0.014, 0.024, { p: [0.105, 0.072, d / 2 + 0.014] });
  f.torus('carry_dring', 'darkIron', 0.022, 0.005, 5, 10, {
    p: [0.105, 0.062, d / 2 + 0.028],
    r: [0.35, 0, 0],
  });

  return f;
}

const CATALOG = [
  { id: 'grit_drop_helmet_shell', build: buildHelmetShell, emissive: false },
  { id: 'grit_drop_pauldron_plate', build: buildPauldronPlate, emissive: false },
  { id: 'grit_drop_relay_core', build: buildRelayCore, emissive: true },
  { id: 'grit_drop_coat_bundle', build: buildCoatBundle, emissive: false },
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
    .createMaterial('grit_drop_industrial_atlas')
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
    throw new Error(`${entry.id}: ${tris} tris exceeds drop budget (${TRI_BUDGET})`);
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

const atlas = await buildDropAtlasTextures();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-drops-grit-'));
process.on('exit', () => fs.rmSync(tmpDir, { recursive: true, force: true }));

const results = [];
for (const entry of CATALOG) {
  const res = await exportAndOptimize(entry, io, tmpDir, atlas);
  results.push(res);
  console.log(
    `[forge-drops-grit] ${res.file} | ${res.tris}/${TRI_BUDGET} tris | ${res.materials} mat | ${res.kb} KB | minY=${res.minY} | valid=${res.valid} | lint=OK`,
  );
}

console.log(`\n[forge-drops-grit] Forged and validated ${results.length} gritty drop GLBs.`);
