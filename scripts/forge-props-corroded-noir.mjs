#!/usr/bin/env node
/**
 * Deterministic `corroded_noir` (Tileset #1) Field-Encounter & Industrial Prop GLB Forge.
 *
 * Generates 4 validated, Meshopt + WebP compressed gritty brutalist props
 * in `public/assets/props/grit_noir_*.glb` (<= 2,200 tris each, 1 material, +Y up, minY = 0):
 *  1. grit_noir_callbox.glb          — wall/post-mounted armored Directorate intercom call-box with corroded iron hood, coiled handset & single pinpoint amber ring diode
 *  2. grit_noir_grate_hatch.glb      — heavy bolted cast-iron sump-drain floor hatch with hexagonal bar grating, lock hasp & soot-stained concrete rim
 *  3. grit_noir_sump_pump.glb        — battered industrial dewatering sump pump with oxidized steel housing, intake hose manifold & pressure gauge
 *  4. grit_noir_conduit_junction.glb — brutalist concrete-and-iron high-voltage floor conduit junction box with armored cable risers & rusted rivets
 *
 * Uses the single-material 256x256 distressed PBR atlas pattern (`scripts/forge-props-grit-b2.mjs`)
 * aligned with `MOOD.md`, `DESIGN.md`, `Collex-2hx`, and `act1-hub-and-corroded-noir`.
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
const TRI_BUDGET = 2200;

// ---------------------------------------------------------------------------
// Distressed 4x4 256x256 Corroded Noir PBR Atlas
// ---------------------------------------------------------------------------
const PROP_ATLAS_SIZE = 256;
const cellBox4 = (col, row, m = 0.025) => [col / 4 + m, row / 4 + m, (col + 1) / 4 - m, (row + 1) / 4 - m];

const MATERIAL_SPECS = {
  // Row 0: Concrete & Soot
  rawConcrete: { col: 0, row: 0, uvBox: cellBox4(0, 0) },
  fracturedConcrete: { col: 1, row: 0, uvBox: cellBox4(1, 0) },
  sootConcrete: { col: 2, row: 0, uvBox: cellBox4(2, 0) },
  voidSoot: { col: 3, row: 0, uvBox: cellBox4(3, 0) },

  // Row 1: Cast Iron, Steel & Corrosion
  castIron: { col: 0, row: 1, uvBox: cellBox4(0, 1) },
  oxidizedSteel: { col: 1, row: 1, uvBox: cellBox4(1, 1) },
  heavyRust: { col: 2, row: 1, uvBox: cellBox4(2, 1) },
  corrodedSheet: { col: 3, row: 1, uvBox: cellBox4(3, 1) },

  // Row 2: Oil Stain, Gauge Face, Hardware & Copper
  oilStainSteel: { col: 0, row: 2, uvBox: cellBox4(0, 2) },
  gaugeDial: { col: 1, row: 2, uvBox: cellBox4(1, 2) },
  boltSteel: { col: 2, row: 2, uvBox: cellBox4(2, 2) },
  copperConduit: { col: 3, row: 2, uvBox: cellBox4(3, 2) },

  // Row 3: Rubber, Chipped Industrial Stencils & Pinpoint Diode
  rubberGasket: { col: 0, row: 3, uvBox: cellBox4(0, 3) },
  hazardOchre: { col: 1, row: 3, uvBox: cellBox4(1, 3) },
  crimsonStencil: { col: 2, row: 3, uvBox: cellBox4(2, 3) },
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

async function buildNoirAtlasTextures() {
  const size = PROP_ATLAS_SIZE;
  const cell = size / 4;
  const baseBuf = Buffer.alloc(size * size * 4);
  const mrBuf = Buffer.alloc(size * size * 4);
  const emBuf = Buffer.alloc(size * size * 4);
  const heightMap = new Float32Array(size * size);

  const cRawConcrete = hexBytes('#363A40');
  const cFracConcrete = hexBytes('#545961');
  const cSootConcrete = hexBytes('#1B1D21');
  const cVoidSoot = hexBytes('#070709');
  const cCastIron = hexBytes('#1A1C21');
  const cOxSteel = hexBytes('#454A53');
  const cHeavyRust = hexBytes('#622B17');
  const cCorrodedSheet = hexBytes('#3A312E');
  const cOilSteel = hexBytes('#1D1F23');
  const cOilSlick = hexBytes('#0B0B0D');
  const cDialFace = hexBytes('#8C8B82');
  const cDialTick = hexBytes('#18191D');
  const cBoltSteel = hexBytes('#2E3138');
  const cCopper = hexBytes('#6E4229');
  const cVerdigris = hexBytes('#324A40');
  const cRubber = hexBytes('#101114');
  const cOchre = hexBytes('#946E32');
  const cBareSteel = hexBytes('#383B41');
  const cCrimson = hexBytes('#7D1826');
  const cDiodeAmber = hexBytes('#E09030');

  for (let y = 0; y < size; y++) {
    const row = Math.min(3, Math.floor(y / cell));
    const qy = y % cell;
    for (let x = 0; x < size; x++) {
      const qx = x % cell;
      const col = Math.min(3, Math.floor(x / cell));
      const idx = (y * size + x) * 4;

      const fine = hash2d(x, y) - 0.5;
      const grime = valueNoise2d(x, y, 8) - 0.5;
      const blotch = valueNoise2d(x + 37, y + 71, 14) - 0.5;
      const streak = (hash2d(Math.floor(x / 4), y) - 0.5) * 14;
      const drip = valueNoise2d(qx * 2, Math.floor(qy / 4), 6) - 0.5;
      const scratchMask = hash2d(Math.floor(x / 6), y * 3) > 0.87 ? 1 : 0;
      const chipMask = grime < -0.2 || scratchMask > 0;

      let rgb = cRawConcrete;
      let rough = 0.88;
      let metal = 0.04;
      let height = 0.5;
      let em = [0, 0, 0];

      if (row === 0 && col === 0) {
        const crack = Math.abs(((qx * 3 + qy * 5) % 31) - 15) === 0 && blotch > 0.05 ? -16 : 0;
        const pit = grime * 18 + fine * 12 + blotch * 10 + crack;
        rgb = [cRawConcrete[0] + pit, cRawConcrete[1] + pit, cRawConcrete[2] + pit];
        rough = Math.max(0.8, Math.min(0.95, 0.89 + grime * 0.08));
        metal = 0.04;
        height = 0.5 + fine * 0.25 + (crack < 0 ? -0.28 : grime * 0.18);
      } else if (row === 0 && col === 1) {
        const grit = fine * 24 + grime * 22 - (fine > 0.25 ? 10 : 0);
        rgb = [cFracConcrete[0] + grit, cFracConcrete[1] + grit, cFracConcrete[2] + grit];
        rough = 0.93;
        metal = 0.03;
        height = 0.5 + fine * 0.45 + grime * 0.3;
      } else if (row === 0 && col === 2) {
        const stain = grime * 14 + drip * 16 + fine * 8;
        rgb = [cSootConcrete[0] + stain, cSootConcrete[1] + stain, cSootConcrete[2] + stain];
        rough = Math.max(0.72, Math.min(0.94, 0.84 - Math.max(0, -drip) * 0.16));
        metal = 0.06;
        height = 0.5 + fine * 0.2 + grime * 0.14;
      } else if (row === 0 && col === 3) {
        rgb = [cVoidSoot[0] + fine * 3, cVoidSoot[1] + fine * 3, cVoidSoot[2] + fine * 3];
        rough = 0.95;
        metal = 0.03;
        height = 0.46 + fine * 0.08;
      } else if (row === 1 && col === 0) {
        const pit = grime * 14 + fine * 10 + scratchMask * 12;
        rgb = [cCastIron[0] + pit, cCastIron[1] + pit, cCastIron[2] + pit];
        rough = Math.max(0.56, Math.min(0.8, 0.67 - scratchMask * 0.1 + grime * 0.1));
        metal = 0.74;
        height = 0.5 + fine * 0.2 + scratchMask * 0.15;
      } else if (row === 1 && col === 1) {
        const rustPatch = blotch > 0.22 ? (blotch - 0.22) * 2.2 : 0;
        const d = streak * 0.8 + grime * 18 + scratchMask * 18;
        rgb = [
          cOxSteel[0] + d + rustPatch * 14,
          cOxSteel[1] + d - rustPatch * 8,
          cOxSteel[2] + d - rustPatch * 14,
        ];
        rough = Math.max(0.45, Math.min(0.76, 0.56 - scratchMask * 0.1 + rustPatch * 0.2));
        metal = Math.max(0.45, 0.76 - rustPatch * 0.25);
        height = 0.5 + streak * 0.012 + scratchMask * 0.2;
      } else if (row === 1 && col === 2) {
        const scale = grime * 28 + fine * 16 + blotch * 14;
        rgb = [cHeavyRust[0] + scale, cHeavyRust[1] + scale * 0.52, cHeavyRust[2] + scale * 0.34];
        rough = Math.max(0.74, Math.min(0.93, 0.84 + grime * 0.12));
        metal = 0.36;
        height = 0.48 + grime * 0.32 + fine * 0.22;
      } else if (row === 1 && col === 3) {
        // corrodedSheet: pitted riveted dark iron hood plating with rust drips
        const rustVein = blotch > 0.12 || drip > 0.15;
        const d = grime * 18 + fine * 10;
        if (rustVein) {
          rgb = [cHeavyRust[0] + d * 0.6, cHeavyRust[1] + d * 0.35, cHeavyRust[2] + d * 0.25];
          rough = 0.84;
          metal = 0.42;
          height = 0.45 + fine * 0.2;
        } else {
          rgb = [cCorrodedSheet[0] + d, cCorrodedSheet[1] + d * 0.85, cCorrodedSheet[2] + d * 0.8];
          rough = 0.68;
          metal = 0.66;
          height = 0.52 + scratchMask * 0.14 + fine * 0.15;
        }
      } else if (row === 2 && col === 0) {
        const oilStreak = drip > 0.06 || blotch > 0.16;
        if (oilStreak) {
          const d = fine * 6;
          rgb = [cOilSlick[0] + d, cOilSlick[1] + d, cOilSlick[2] + d];
          rough = 0.26;
          metal = 0.42;
          height = 0.52 + fine * 0.05;
        } else {
          const d = grime * 16 + fine * 10;
          rgb = [cOilSteel[0] + d, cOilSteel[1] + d, cOilSteel[2] + d];
          rough = 0.72;
          metal = 0.64;
          height = 0.49 + fine * 0.16;
        }
      } else if (row === 2 && col === 1) {
        // gaugeDial: weathered industrial analog gauge face with radial ticks & soot grime
        const dx = qx - cell * 0.5;
        const dy = qy - cell * 0.5;
        const dist = Math.hypot(dx, dy) / (cell * 0.5);
        const ang = Math.atan2(dy, dx);
        const isRim = dist > 0.82;
        const isTick = dist > 0.56 && dist < 0.76 && Math.abs(Math.sin(ang * 6)) > 0.94;
        const isNeedle = dist < 0.62 && Math.abs(ang + 0.7) < 0.07;
        if (isRim) {
          rgb = [cCastIron[0] + fine * 8, cCastIron[1] + fine * 8, cCastIron[2] + fine * 8];
          rough = 0.62;
          metal = 0.72;
          height = 0.58;
        } else if (isNeedle) {
          rgb = cCrimson;
          rough = 0.48;
          metal = 0.2;
          height = 0.52;
        } else if (isTick) {
          rgb = cDialTick;
          rough = 0.7;
          metal = 0.08;
          height = 0.5;
        } else {
          const dirt = grime * 22 + fine * 10 - dist * 16;
          rgb = [cDialFace[0] + dirt, cDialFace[1] + dirt, cDialFace[2] + dirt - 4];
          rough = 0.42 + Math.max(0, grime) * 0.25;
          metal = 0.05;
          height = 0.48 + fine * 0.05;
        }
      } else if (row === 2 && col === 2) {
        const sootEdge = qx < 10 || qy < 10 || qx > cell - 10 || qy > cell - 10 ? -12 : 0;
        const d = grime * 14 + fine * 8 + scratchMask * 14 + sootEdge;
        rgb = [cBoltSteel[0] + d, cBoltSteel[1] + d, cBoltSteel[2] + d];
        rough = sootEdge < 0 ? 0.78 : 0.52;
        metal = sootEdge < 0 ? 0.42 : 0.78;
        height = 0.5 + fine * 0.12 + scratchMask * 0.14;
      } else if (row === 2 && col === 3) {
        if (grime < -0.16) {
          rgb = [cVerdigris[0] + fine * 8, cVerdigris[1] + fine * 8, cVerdigris[2] + fine * 8];
          rough = 0.78;
          metal = 0.28;
          height = 0.54 + fine * 0.12;
        } else {
          const d = streak * 0.6 + grime * 16 + scratchMask * 12;
          rgb = [cCopper[0] + d, cCopper[1] + d * 0.65, cCopper[2] + d * 0.45];
          rough = 0.54;
          metal = 0.74;
          height = 0.5 + fine * 0.12;
        }
      } else if (row === 3 && col === 0) {
        const rib = (qx + qy) % 4 === 0 ? -3 : 2;
        rgb = [cRubber[0] + rib + fine * 3, cRubber[1] + rib + fine * 3, cRubber[2] + rib + fine * 3];
        rough = 0.89;
        metal = 0.03;
        height = 0.5 + (rib > 0 ? 0.14 : -0.14);
      } else if (row === 3 && col === 1) {
        if (chipMask) {
          const d = fine * 10 + streak * 0.4;
          rgb = [cBareSteel[0] + d, cBareSteel[1] + d, cBareSteel[2] + d];
          rough = 0.56;
          metal = 0.7;
          height = 0.44 + fine * 0.1;
        } else {
          const wear = grime * 20 + fine * 8;
          rgb = [cOchre[0] + wear, cOchre[1] + wear * 0.8, cOchre[2] + wear * 0.45];
          rough = 0.74;
          metal = 0.22;
          height = 0.54 + fine * 0.08;
        }
      } else if (row === 3 && col === 2) {
        if (chipMask) {
          const d = fine * 10;
          rgb = [cBareSteel[0] + d, cBareSteel[1] + d, cBareSteel[2] + d];
          rough = 0.56;
          metal = 0.68;
          height = 0.44 + fine * 0.1;
        } else {
          const wear = grime * 18 + fine * 6;
          rgb = [cCrimson[0] + wear, cCrimson[1] + wear * 0.4, cCrimson[2] + wear * 0.4];
          rough = 0.7;
          metal = 0.16;
          height = 0.54 + fine * 0.08;
        }
      } else {
        rgb = cDiodeAmber;
        em = cDiodeAmber;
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

  const norBuf = Buffer.alloc(size * size * 4);
  const strength = 1.6;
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
// Geometry Helpers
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

  cyl(part, mat, rTop, rBot, h, seg = 8, xform, openEnded = false) {
    return this.add(part, mat, new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, openEnded), xform);
  }

  torus(part, mat, r, tube, radialSeg = 4, tubularSeg = 12, xform) {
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

  strut(part, mat, a, b, r, seg = 5, openEnded = false) {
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
// 1. grit_noir_callbox.glb
// Wall/post-mounted armored Directorate intercom call-box with corroded iron
// hood, coiled handset & single pinpoint amber ring diode
// ---------------------------------------------------------------------------
function buildNoirCallbox() {
  const f = new PartForge('grit_noir_callbox');

  // Heavy cast-concrete floor footing & anchor plate (y = 0..0.14)
  f.chamferBox('plinth_base', 'sootConcrete', 0.42, 0.09, 0.42, 0.01, { p: [0, 0.045, 0] });
  f.chamferBox('plinth_cap', 'rawConcrete', 0.32, 0.05, 0.32, 0.008, { p: [0, 0.115, 0] });
  f.box('base_flange', 'heavyRust', 0.22, 0.024, 0.22, { p: [0, 0.152, 0] });
  for (const bx of [-0.08, 0.08]) {
    for (const bz of [-0.08, 0.08]) {
      f.cyl('base_bolts', 'boltSteel', 0.011, 0.011, 0.022, 6, { p: [bx, 0.17, bz] });
    }
  }

  // Armored box-section post stanchion + stiffening gussets (y = 0.16..0.98)
  f.box('post_column', 'castIron', 0.12, 0.84, 0.12, { p: [0, 0.58, -0.02] });
  for (const sx of [-0.072, 0.072]) {
    f.extrude(
      'post_gusset',
      'oxidizedSteel',
      [
        [0, 0],
        [0.08, 0],
        [0, 0.16],
      ],
      0.016,
      0,
      { p: [sx, 0.164, 0.04], r: [0, -Math.PI / 2, 0] },
    );
  }

  // Lower stanchion junction lug & side conduit armor feeding up into the call-box
  f.box('post_junction', 'castIron', 0.16, 0.14, 0.08, { p: [0, 0.46, 0.05] });
  f.tube(
    'post_conduit',
    'copperConduit',
    [
      [-0.08, 0.16, -0.02],
      [-0.1, 0.46, -0.02],
      [-0.1, 0.84, -0.01],
      [-0.09, 0.99, 0.0],
    ],
    0.015,
    10,
    5,
  );
  for (const cy of [0.34, 0.68, 0.88]) {
    f.box('conduit_clamps', 'boltSteel', 0.045, 0.022, 0.04, { p: [-0.095, cy, -0.01] });
  }

  // Rear wall-mount bracket rails (allows flush wall or post mounting)
  for (const by of [1.05, 1.38]) {
    f.box('wall_brackets', 'heavyRust', 0.42, 0.036, 0.03, { p: [0, by, -0.11] });
    for (const bx of [-0.18, 0.18]) {
      f.cyl('wall_bolts', 'boltSteel', 0.01, 0.01, 0.024, 6, { p: [bx, by, -0.125], r: ALONG_Z });
    }
  }

  // Main armored Directorate intercom chassis (y = 0.98..1.46)
  f.chamferBox('chassis_body', 'castIron', 0.36, 0.46, 0.22, 0.01, { p: [0, 1.21, 0.0] });
  f.box('faceplate', 'oxidizedSteel', 0.3, 0.39, 0.024, { p: [0, 1.21, 0.108] });

  // Corroded iron overhanging acoustic hood (sloped top roof + beveled side wings)
  f.extrude(
    'hood_roof',
    'corrodedSheet',
    [
      [-0.11, 0.0],
      [0.19, -0.045],
      [0.19, -0.02],
      [-0.11, 0.032],
    ],
    0.4,
    0.005,
    { p: [0, 1.465, 0.06], r: [0, Math.PI / 2, 0] },
  );
  for (const side of [-1, 1]) {
    f.extrude(
      'hood_wings',
      'heavyRust',
      [
        [-0.08, -0.22],
        [0.14, -0.22],
        [0.19, 0.2],
        [-0.08, 0.22],
      ],
      0.02,
      0.003,
      { p: [side * 0.19, 1.23, 0.11], r: [0, Math.PI / 2, 0] },
    );
  }
  // Hood rivets along brow edge
  for (const rx of [-0.16, -0.08, 0, 0.08, 0.16]) {
    f.cyl('hood_rivets', 'boltSteel', 0.008, 0.008, 0.014, 5, { p: [rx, 1.455, 0.24] });
  }

  // Speaker grille recess + 4 armored iron acoustic louvers
  f.box('speaker_void', 'voidSoot', 0.17, 0.12, 0.016, { p: [0.03, 1.31, 0.118] });
  for (let s = 0; s < 4; s++) {
    f.box('speaker_louvers', 'castIron', 0.16, 0.012, 0.018, {
      p: [0.03, 1.265 + s * 0.028, 0.125],
      r: [0.4, 0, 0],
    });
  }

  // Chipped Directorate ochre & crimson stencil plate + armored call button
  f.box('stencil_ochre', 'hazardOchre', 0.16, 0.055, 0.01, { p: [0.03, 1.19, 0.121] });
  f.box('stencil_crimson', 'crimsonStencil', 0.16, 0.018, 0.012, { p: [0.03, 1.225, 0.121] });
  f.cyl('call_collar', 'boltSteel', 0.026, 0.028, 0.02, 8, { p: [0.03, 1.1, 0.125], r: ALONG_Z });
  f.cyl('call_button', 'crimsonStencil', 0.016, 0.016, 0.016, 8, { p: [0.03, 1.1, 0.132], r: ALONG_Z });

  // Keypad / mechanical toggle latch below call button
  f.box('toggle_guard', 'castIron', 0.06, 0.04, 0.02, { p: [0.11, 1.1, 0.125] });
  f.cyl('toggle_switch', 'boltSteel', 0.007, 0.007, 0.028, 6, {
    p: [0.11, 1.1, 0.136],
    r: [Math.PI / 2 - 0.35, 0, 0],
  });

  // Single pinpoint amber ring diode inside a hooded iron guard bezel (sole emissive)
  f.box('diode_bezel', 'castIron', 0.046, 0.046, 0.022, { p: [0.115, 1.385, 0.124] });
  f.cyl('diode_socket', 'voidSoot', 0.016, 0.016, 0.012, 8, { p: [0.115, 1.385, 0.132], r: ALONG_Z });
  f.torus('diode_ring', 'diodeAmber', 0.012, 0.0038, 4, 10, { p: [0.115, 1.385, 0.136] });

  // Left-side heavy iron cradle hook + armored handset + coiled cord
  f.box('cradle_plate', 'heavyRust', 0.055, 0.12, 0.036, { p: [-0.115, 1.24, 0.126] });
  f.box('cradle_prong_l', 'boltSteel', 0.014, 0.022, 0.052, { p: [-0.132, 1.28, 0.145] });
  f.box('cradle_prong_r', 'boltSteel', 0.014, 0.022, 0.052, { p: [-0.098, 1.28, 0.145] });

  // Armored industrial handset (handle spine + top/bottom acoustic cups)
  f.chamferBox('handset_spine', 'oxidizedSteel', 0.034, 0.22, 0.028, 0.005, { p: [-0.115, 1.22, 0.168] });
  f.cyl('handset_earcup', 'rubberGasket', 0.034, 0.03, 0.036, 8, {
    p: [-0.115, 1.315, 0.145],
    r: ALONG_Z,
  });
  f.cyl('handset_mouthcup', 'rubberGasket', 0.032, 0.028, 0.036, 8, {
    p: [-0.115, 1.125, 0.145],
    r: ALONG_Z,
  });

  // Helical coiled rubber cord dropping from handset bottom to brass gland on chassis floor
  const coilPts = [];
  const turns = 4;
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * Math.PI * 2 * turns;
    const r = Math.sin(t * Math.PI) * 0.018 + 0.004;
    const cx = -0.115 + t * 0.04 + Math.cos(ang) * r;
    const cy = 1.105 - Math.sin(t * Math.PI) * 0.19 - t * 0.125;
    const cz = 0.14 - t * 0.09 + Math.sin(ang) * r;
    coilPts.push([cx, cy, cz]);
  }
  f.tube('coiled_cord', 'rubberGasket', coilPts, 0.0065, 22, 4);
  f.cyl('cord_gland', 'copperConduit', 0.016, 0.016, 0.026, 6, { p: [-0.075, 0.975, 0.05] });

  return f;
}

// ---------------------------------------------------------------------------
// 2. grit_noir_grate_hatch.glb
// Heavy bolted cast-iron sump-drain floor hatch with hexagonal bar grating,
// lock hasp & soot-stained concrete rim
// ---------------------------------------------------------------------------
function buildNoirGrateHatch() {
  const f = new PartForge('grit_noir_grate_hatch');
  const rimW = 1.24;
  const rimH = 0.085;
  const innerW = 0.88;

  // Deep pitch-black sump pit floor slab inside the collar (minY = 0)
  f.box('sump_pit_void', 'voidSoot', innerW + 0.04, 0.03, innerW + 0.04, { p: [0, 0.015, 0] });

  // Soot-stained concrete rim apron (4 beveled curb bars framing the open sump pit)
  const sideThick = (rimW - innerW) / 2;
  const offset = innerW / 2 + sideThick / 2;
  f.chamferBox('rim_north', 'sootConcrete', rimW, rimH, sideThick, 0.012, { p: [0, rimH / 2, -offset] });
  f.chamferBox('rim_south', 'sootConcrete', rimW, rimH, sideThick, 0.012, { p: [0, rimH / 2, offset] });
  f.chamferBox('rim_west', 'rawConcrete', sideThick, rimH, innerW, 0.012, { p: [-offset, rimH / 2, 0] });
  f.chamferBox('rim_east', 'rawConcrete', sideThick, rimH, innerW, 0.012, { p: [offset, rimH / 2, 0] });

  // Heavy cast-iron bolted outer curb frame sitting atop concrete rim
  const frameBar = 0.075;
  const frameY = rimH + 0.02;
  const fOff = innerW / 2 + frameBar / 2 - 0.01;
  f.box('frame_n', 'castIron', innerW + frameBar * 2 - 0.02, 0.04, frameBar, { p: [0, frameY, -fOff] });
  f.box('frame_s', 'castIron', innerW + frameBar * 2 - 0.02, 0.04, frameBar, { p: [0, frameY, fOff] });
  f.box('frame_w', 'castIron', frameBar, 0.04, innerW - 0.02, { p: [-fOff, frameY, 0] });
  f.box('frame_e', 'castIron', frameBar, 0.04, innerW - 0.02, { p: [fOff, frameY, 0] });

  // 4 rusted corner reinforcement gusset plates + 12 perimeter anchor bolts
  for (const cx of [-fOff, fOff]) {
    for (const cz of [-fOff, fOff]) {
      f.box('corner_plates', 'heavyRust', 0.14, 0.044, 0.14, { p: [cx, frameY + 0.002, cz] });
    }
  }
  const boltCoords = [-0.42, -0.14, 0.14, 0.42];
  for (const b of boltCoords) {
    f.cyl('frame_bolts', 'boltSteel', 0.013, 0.013, 0.02, 6, { p: [b, frameY + 0.024, -fOff] });
    f.cyl('frame_bolts', 'boltSteel', 0.013, 0.013, 0.02, 6, { p: [b, frameY + 0.024, fOff] });
  }
  for (const b of [-0.22, 0.22]) {
    f.cyl('frame_bolts', 'boltSteel', 0.013, 0.013, 0.02, 6, { p: [-fOff, frameY + 0.024, b] });
    f.cyl('frame_bolts', 'boltSteel', 0.013, 0.013, 0.02, 6, { p: [fOff, frameY + 0.024, b] });
  }

  // Inner hatch leaf perimeter collar
  const leafHalf = innerW / 2 - 0.02;
  const leafY = rimH + 0.012;
  f.box('leaf_rim_n', 'oxidizedSteel', leafHalf * 2, 0.032, 0.034, { p: [0, leafY, -leafHalf + 0.017] });
  f.box('leaf_rim_s', 'oxidizedSteel', leafHalf * 2, 0.032, 0.034, { p: [0, leafY, leafHalf - 0.017] });
  f.box('leaf_rim_w', 'oxidizedSteel', 0.034, 0.032, leafHalf * 2 - 0.068, {
    p: [-leafHalf + 0.017, leafY, 0],
  });
  f.box('leaf_rim_e', 'oxidizedSteel', 0.034, 0.032, leafHalf * 2 - 0.068, {
    p: [leafHalf - 0.017, leafY, 0],
  });

  // Hexagonal bar grating inside the hatch leaf (honeycomb of crisp iron bars)
  const hexR = 0.145;
  const hexDx = hexR * 1.5;
  const hexDz = hexR * Math.sqrt(3);
  const edgeMap = new Map();
  const addHexEdge = (ax, az, bx, bz) => {
    const q = (v) => Math.round(v * 1000);
    const k1 = `${q(ax)},${q(az)}|${q(bx)},${q(bz)}`;
    const k2 = `${q(bx)},${q(bz)}|${q(ax)},${q(az)}`;
    if (edgeMap.has(k1) || edgeMap.has(k2)) return;
    edgeMap.set(k1, [ax, az, bx, bz]);
  };

  for (let col = -2; col <= 2; col++) {
    for (let row = -2; row <= 2; row++) {
      const cx = col * hexDx;
      const cz = row * hexDz + (Math.abs(col) % 2 === 1 ? hexDz * 0.5 : 0);
      if (Math.abs(cx) > leafHalf - 0.06 || Math.abs(cz) > leafHalf - 0.06) continue;
      for (let i = 0; i < 6; i++) {
        const a0 = (i * Math.PI) / 3;
        const a1 = ((i + 1) * Math.PI) / 3;
        const p0x = Math.max(-leafHalf + 0.02, Math.min(leafHalf - 0.02, cx + Math.cos(a0) * hexR));
        const p0z = Math.max(-leafHalf + 0.02, Math.min(leafHalf - 0.02, cz + Math.sin(a0) * hexR));
        const p1x = Math.max(-leafHalf + 0.02, Math.min(leafHalf - 0.02, cx + Math.cos(a1) * hexR));
        const p1z = Math.max(-leafHalf + 0.02, Math.min(leafHalf - 0.02, cz + Math.sin(a1) * hexR));
        if (Math.hypot(p1x - p0x, p1z - p0z) > 0.03) {
          addHexEdge(p0x, p0z, p1x, p1z);
        }
      }
    }
  }

  let barIdx = 0;
  for (const [ax, az, bx, bz] of edgeMap.values()) {
    const mx = (ax + bx) * 0.5;
    const mz = (az + bz) * 0.5;
    const len = Math.hypot(bx - ax, bz - az);
    const yaw = -Math.atan2(bz - az, bx - ax);
    f.box('hex_grate_bars', barIdx % 3 === 0 ? 'heavyRust' : 'castIron', len + 0.014, 0.024, 0.018, {
      p: [mx, leafY + 0.002, mz],
      r: [0, yaw, 0],
    });
    barIdx++;
  }

  // Twin heavy barrel hinges along rear (-Z) edge
  for (const hx of [-0.26, 0.26]) {
    f.box('hinge_leaves', 'heavyRust', 0.09, 0.022, 0.09, { p: [hx, frameY + 0.022, -fOff + 0.01] });
    f.cyl('hinge_pins', 'boltSteel', 0.018, 0.018, 0.11, 8, {
      p: [hx, frameY + 0.034, -leafHalf],
      r: ALONG_X,
    });
  }

  // Front (+Z) heavy lock hasp, staple loop, padlock & chipped crimson lockout tag
  f.box('hasp_base', 'castIron', 0.12, 0.022, 0.09, { p: [0, frameY + 0.024, fOff + 0.005] });
  f.box('hasp_strap', 'oxidizedSteel', 0.06, 0.018, 0.14, { p: [0, frameY + 0.04, fOff - 0.035] });
  f.torus('hasp_staple', 'boltSteel', 0.022, 0.007, 4, 8, {
    p: [0, frameY + 0.044, fOff - 0.005],
    r: [0, Math.PI / 2, 0],
  });
  f.chamferBox('padlock_body', 'heavyRust', 0.056, 0.062, 0.026, 0.006, {
    p: [0.02, frameY + 0.042, fOff + 0.035],
    r: [1.15, 0, -0.2],
  });
  f.torus('padlock_shackle', 'boltSteel', 0.02, 0.006, 4, 8, {
    p: [0.015, frameY + 0.048, fOff + 0.01],
    r: [1.15, 0, -0.2],
  });
  f.box('lockout_tag', 'crimsonStencil', 0.14, 0.01, 0.05, { p: [-0.24, frameY + 0.025, fOff] });
  f.box('hazard_tag', 'hazardOchre', 0.14, 0.01, 0.05, { p: [0.24, frameY + 0.025, fOff] });

  // Recessed T-bar pull handle near front-left of grate leaf
  f.box('pull_plate', 'castIron', 0.12, 0.016, 0.055, { p: [-0.22, leafY + 0.016, leafHalf - 0.07] });
  f.box('pull_bar', 'boltSteel', 0.09, 0.016, 0.016, { p: [-0.22, leafY + 0.032, leafHalf - 0.07] });

  return f;
}

// ---------------------------------------------------------------------------
// 3. grit_noir_sump_pump.glb
// Battered industrial dewatering sump pump with oxidized steel housing,
// intake hose manifold & pressure gauge
// ---------------------------------------------------------------------------
function buildNoirSumpPump() {
  const f = new PartForge('grit_noir_sump_pump');

  // Heavy channel-iron sled skid frame + rubber vibration feet (minY = 0)
  const skidW = 0.88;
  const skidD = 0.62;
  for (const sx of [-skidW / 2 + 0.04, skidW / 2 - 0.04]) {
    for (const sz of [-skidD / 2 + 0.05, skidD / 2 - 0.05]) {
      f.cyl('rubber_feet', 'rubberGasket', 0.042, 0.046, 0.032, 8, { p: [sx, 0.016, sz] });
    }
  }
  for (const sz of [-skidD / 2 + 0.05, skidD / 2 - 0.05]) {
    f.box('skid_rails', 'castIron', skidW, 0.048, 0.064, { p: [0, 0.056, sz] });
  }
  for (const sx of [-0.32, 0, 0.28]) {
    f.box('skid_crossbars', 'heavyRust', 0.06, 0.036, skidD - 0.04, { p: [sx, 0.058, 0] });
  }
  f.box('oil_drip_tray', 'oilStainSteel', 0.56, 0.014, 0.44, { p: [-0.04, 0.082, 0] });

  // Oxidized steel horizontal motor drum with cooling fins & bolted endbells
  const motorY = 0.31;
  f.cyl('motor_housing', 'oxidizedSteel', 0.175, 0.175, 0.46, 12, { p: [-0.1, motorY, 0], r: ALONG_X });
  for (let i = 0; i < 6; i++) {
    f.cyl('motor_fins', 'corrodedSheet', 0.192, 0.192, 0.014, 12, {
      p: [-0.26 + i * 0.062, motorY, 0],
      r: ALONG_X,
    });
  }
  f.cyl('motor_endbell_rear', 'castIron', 0.185, 0.165, 0.05, 10, { p: [-0.355, motorY, 0], r: ALONG_X });
  f.cyl('motor_fan_grill', 'voidSoot', 0.125, 0.125, 0.014, 10, { p: [-0.382, motorY, 0], r: ALONG_X });

  // Motor mounting saddles + terminal junction box on flank
  for (const mx of [-0.24, 0.04]) {
    f.box('motor_saddles', 'heavyRust', 0.07, 0.12, 0.22, { p: [mx, 0.14, 0] });
  }
  f.chamferBox('terminal_box', 'castIron', 0.14, 0.14, 0.1, 0.008, { p: [-0.1, motorY + 0.04, -0.21] });
  f.box('motor_stencil', 'hazardOchre', 0.18, 0.065, 0.012, { p: [-0.1, motorY + 0.04, 0.182] });
  f.box('motor_stripe', 'crimsonStencil', 0.18, 0.02, 0.014, { p: [-0.1, motorY + 0.088, 0.182] });

  // Battered roll-cage guard arch over motor & pump
  f.tube(
    'roll_cage_left',
    'heavyRust',
    [
      [-0.36, 0.08, 0.24],
      [-0.36, 0.59, 0.22],
      [0.34, 0.59, 0.22],
      [0.34, 0.08, 0.24],
    ],
    0.018,
    10,
    5,
  );
  f.tube(
    'roll_cage_right',
    'heavyRust',
    [
      [-0.36, 0.08, -0.24],
      [-0.36, 0.59, -0.22],
      [0.34, 0.59, -0.22],
      [0.34, 0.08, -0.24],
    ],
    0.018,
    10,
    5,
  );
  f.strut('cage_top_brace', 'boltSteel', [-0.1, 0.59, -0.22], [-0.1, 0.59, 0.22], 0.016, 5);

  // Heavy spiral centrifugal volute casing on +X end of motor
  f.cyl('volute_drum', 'castIron', 0.205, 0.205, 0.15, 12, { p: [0.22, motorY + 0.01, 0], r: ALONG_X });
  f.cyl('volute_neck', 'heavyRust', 0.13, 0.13, 0.08, 10, { p: [0.14, motorY, 0], r: ALONG_X });
  for (let b = 0; b < 6; b++) {
    const a = (b * Math.PI) / 3;
    f.cyl('volute_bolts', 'boltSteel', 0.012, 0.012, 0.02, 6, {
      p: [0.3, motorY + 0.01 + Math.sin(a) * 0.175, Math.cos(a) * 0.175],
      r: ALONG_X,
    });
  }

  // Multi-port intake hose manifold projecting +X/+Z with brass camlocks & ribbed rubber hose
  f.cyl('intake_spool', 'oxidizedSteel', 0.09, 0.09, 0.15, 10, { p: [0.35, motorY - 0.02, 0.0], r: ALONG_X });
  f.box('manifold_tee', 'castIron', 0.13, 0.15, 0.24, { p: [0.43, motorY - 0.02, 0.02] });
  // Port A (primary suction hose curving down to floor strainer)
  f.cyl('camlock_a', 'copperConduit', 0.068, 0.068, 0.055, 8, { p: [0.43, motorY - 0.02, 0.16], r: ALONG_Z });
  f.tube(
    'suction_hose',
    'rubberGasket',
    [
      [0.43, motorY - 0.02, 0.18],
      [0.45, 0.22, 0.34],
      [0.28, 0.08, 0.42],
      [0.05, 0.055, 0.42],
    ],
    0.048,
    12,
    6,
  );
  f.cyl('hose_strainer', 'heavyRust', 0.062, 0.062, 0.09, 8, { p: [0.02, 0.055, 0.42], r: ALONG_X });
  // Port B (capped secondary suction port on -Z side of manifold)
  f.cyl('camlock_b', 'copperConduit', 0.062, 0.062, 0.05, 8, { p: [0.43, motorY - 0.02, -0.12], r: ALONG_Z });
  f.cyl('camlock_cap', 'boltSteel', 0.068, 0.068, 0.028, 8, { p: [0.43, motorY - 0.02, -0.155], r: ALONG_Z });

  // Vertical discharge riser, gate valve wheel & angled outlet elbow
  f.cyl('discharge_pipe', 'oxidizedSteel', 0.065, 0.065, 0.32, 10, { p: [0.22, 0.62, 0.06] });
  f.cyl('discharge_flange', 'heavyRust', 0.095, 0.095, 0.026, 8, { p: [0.22, 0.54, 0.06] });
  f.cyl('valve_stem', 'copperConduit', 0.02, 0.02, 0.08, 6, { p: [0.22, 0.66, 0.13], r: ALONG_Z });
  f.torus('valve_wheel', 'crimsonStencil', 0.075, 0.013, 4, 10, { p: [0.22, 0.66, 0.175] });
  f.box('valve_spoke_a', 'crimsonStencil', 0.14, 0.014, 0.014, { p: [0.22, 0.66, 0.175] });
  f.box('valve_spoke_b', 'crimsonStencil', 0.014, 0.14, 0.014, { p: [0.22, 0.66, 0.175] });
  f.cyl('discharge_elbow', 'castIron', 0.068, 0.068, 0.12, 8, { p: [0.26, 0.79, 0.06], r: [0, 0, -0.75] });
  f.cyl('discharge_bore', 'voidSoot', 0.048, 0.048, 0.02, 8, { p: [0.305, 0.83, 0.06], r: [0, 0, -0.75] });

  // Pressure gauge assembly mounted on brass riser above the volute, tilted forward
  f.cyl('gauge_stem', 'copperConduit', 0.016, 0.016, 0.12, 6, { p: [0.22, 0.56, -0.06] });
  f.cyl('gauge_nut', 'boltSteel', 0.024, 0.024, 0.024, 6, { p: [0.22, 0.62, -0.06] });
  f.cyl('gauge_bezel', 'castIron', 0.068, 0.068, 0.036, 10, {
    p: [0.22, 0.68, -0.05],
    r: [Math.PI / 2 - 0.35, 0, 0],
  });
  f.cyl('gauge_face', 'gaugeDial', 0.056, 0.056, 0.008, 10, {
    p: [0.22, 0.687, -0.032],
    r: [Math.PI / 2 - 0.35, 0, 0],
  });

  return f;
}

// ---------------------------------------------------------------------------
// 4. grit_noir_conduit_junction.glb
// Brutalist concrete-and-iron high-voltage floor conduit junction box with
// armored cable risers & rusted rivets
// ---------------------------------------------------------------------------
function buildNoirConduitJunction() {
  const f = new PartForge('grit_noir_conduit_junction');

  // Brutalist cast-concrete pedestal plinth with stepped shoulder & corner armor (minY = 0)
  f.chamferBox('pedestal_lower', 'sootConcrete', 0.96, 0.14, 0.72, 0.012, { p: [0, 0.07, 0] });
  f.chamferBox('pedestal_upper', 'rawConcrete', 0.82, 0.22, 0.56, 0.012, { p: [0, 0.25, 0] });
  // Spalled concrete corner patch & cable trench shadow recess
  f.box('pedestal_spall', 'fracturedConcrete', 0.18, 0.14, 0.14, {
    p: [0.35, 0.27, 0.22],
    r: [0.1, 0.2, -0.15],
  });
  f.box('trench_slot_l', 'voidSoot', 0.12, 0.1, 0.58, { p: [-0.42, 0.05, 0] });
  f.box('trench_slot_r', 'voidSoot', 0.12, 0.1, 0.58, { p: [0.42, 0.05, 0] });

  // Steel angle-iron corner guards & anchor bolts on concrete plinth
  for (const sx of [-0.4, 0.4]) {
    for (const sz of [-0.27, 0.27]) {
      f.box('plinth_armor', 'heavyRust', 0.042, 0.21, 0.042, { p: [sx, 0.25, sz] });
      f.cyl('plinth_anchors', 'boltSteel', 0.014, 0.014, 0.024, 6, { p: [sx * 1.1, 0.15, sz * 1.15] });
    }
  }

  // Heavy cast-iron high-voltage junction enclosure (y = 0.36..0.88)
  f.box('box_skirt', 'heavyRust', 0.68, 0.04, 0.46, { p: [0, 0.38, 0] });
  f.chamferBox('hv_housing', 'castIron', 0.62, 0.46, 0.4, 0.012, { p: [0, 0.63, 0] });
  // Sloped armored top lid
  f.extrude(
    'hv_lid',
    'oxidizedSteel',
    [
      [-0.22, 0],
      [0.22, 0],
      [0.22, 0.032],
      [-0.22, 0.068],
    ],
    0.66,
    0.006,
    { p: [0, 0.86, 0], r: [0, Math.PI / 2, 0] },
  );

  // Recessed front access hatch + gasket seam + rotary HV disconnect switch
  f.box('front_gasket', 'voidSoot', 0.48, 0.34, 0.016, { p: [0, 0.63, 0.198] });
  f.chamferBox('front_door', 'corrodedSheet', 0.45, 0.31, 0.024, 0.006, { p: [0, 0.63, 0.208] });

  // Rusted rivets marching along front door perimeter & top flange seam
  for (const rx of [-0.19, -0.095, 0, 0.095, 0.19]) {
    f.cyl('door_rivets_top', 'heavyRust', 0.009, 0.009, 0.014, 5, { p: [rx, 0.76, 0.222], r: ALONG_Z });
    f.cyl('door_rivets_bot', 'heavyRust', 0.009, 0.009, 0.014, 5, { p: [rx, 0.5, 0.222], r: ALONG_Z });
  }
  for (const ry of [0.56, 0.63, 0.7]) {
    f.cyl('door_rivets_l', 'boltSteel', 0.009, 0.009, 0.014, 5, { p: [-0.19, ry, 0.222], r: ALONG_Z });
    f.cyl('door_rivets_r', 'boltSteel', 0.009, 0.009, 0.014, 5, { p: [0.19, ry, 0.222], r: ALONG_Z });
  }
  for (const rx of [-0.26, -0.13, 0, 0.13, 0.26]) {
    f.cyl('skirt_rivets', 'heavyRust', 0.011, 0.011, 0.022, 5, { p: [rx, 0.38, 0.232], r: ALONG_Z });
  }

  // Front rotary HV handle & chipped warning placards (zero glow)
  f.cyl('hv_switch_plate', 'castIron', 0.044, 0.044, 0.018, 8, { p: [-0.1, 0.63, 0.226], r: ALONG_Z });
  f.box('hv_switch_lever', 'crimsonStencil', 0.02, 0.075, 0.028, {
    p: [-0.1, 0.645, 0.242],
    r: [0, 0, -0.45],
  });
  f.box('hv_warning_ochre', 'hazardOchre', 0.16, 0.09, 0.01, { p: [0.09, 0.65, 0.222] });
  f.box('hv_warning_crimson', 'crimsonStencil', 0.16, 0.022, 0.012, { p: [0.09, 0.705, 0.222] });

  // Armored cable risers emerging from concrete trench glands up into side & top ports
  const risers = [
    {
      name: 'riser_left_main',
      mat: 'oxidizedSteel',
      r: 0.032,
      pts: [
        [-0.42, 0.04, -0.06],
        [-0.42, 0.56, -0.06],
        [-0.38, 0.72, -0.06],
        [-0.3, 0.72, -0.06],
      ],
      gland: [-0.42, 0.14, -0.06],
      entry: [-0.31, 0.72, -0.06],
    },
    {
      name: 'riser_left_flex',
      mat: 'rubberGasket',
      r: 0.022,
      pts: [
        [-0.42, 0.04, 0.1],
        [-0.42, 0.44, 0.1],
        [-0.36, 0.56, 0.08],
        [-0.3, 0.56, 0.08],
      ],
      gland: [-0.42, 0.14, 0.1],
      entry: [-0.31, 0.56, 0.08],
    },
    {
      name: 'riser_right_main',
      mat: 'oxidizedSteel',
      r: 0.032,
      pts: [
        [0.42, 0.04, 0.06],
        [0.42, 0.62, 0.06],
        [0.37, 0.78, 0.05],
        [0.3, 0.78, 0.05],
      ],
      gland: [0.42, 0.14, 0.06],
      entry: [0.31, 0.78, 0.05],
    },
    {
      name: 'riser_right_copper',
      mat: 'copperConduit',
      r: 0.02,
      pts: [
        [0.42, 0.04, -0.1],
        [0.42, 0.46, -0.1],
        [0.36, 0.58, -0.08],
        [0.3, 0.58, -0.08],
      ],
      gland: [0.42, 0.14, -0.1],
      entry: [0.31, 0.58, -0.08],
    },
  ];
  for (const rs of risers) {
    f.tube(rs.name, rs.mat, rs.pts, rs.r, 10, 6);
    f.cyl('floor_glands', 'heavyRust', rs.r + 0.016, rs.r + 0.02, 0.042, 8, { p: rs.gland });
    f.cyl('side_entries', 'copperConduit', rs.r + 0.014, rs.r + 0.014, 0.036, 8, { p: rs.entry, r: ALONG_X });
  }

  // Twin side cable clamp straps holding risers against the plinth & box flank
  for (const sx of [-0.38, 0.38]) {
    f.box('riser_clamps', 'boltSteel', 0.1, 0.026, 0.28, { p: [sx, 0.42, 0] });
  }

  // Top HV bus-riser mast & ribbed ceramic/iron standoff insulators (y = 0.90..1.08)
  for (const ix of [-0.14, 0.14]) {
    f.cyl('bus_collar', 'heavyRust', 0.046, 0.05, 0.034, 8, { p: [ix, 0.915, -0.04] });
    f.cyl('bus_insulator', 'fracturedConcrete', 0.034, 0.034, 0.1, 8, { p: [ix, 0.98, -0.04] });
    f.cyl('bus_shed_a', 'rawConcrete', 0.048, 0.048, 0.014, 8, { p: [ix, 0.96, -0.04] });
    f.cyl('bus_shed_b', 'rawConcrete', 0.048, 0.048, 0.014, 8, { p: [ix, 1.0, -0.04] });
    f.cyl('bus_cap', 'copperConduit', 0.022, 0.022, 0.036, 6, { p: [ix, 1.045, -0.04] });
  }
  f.strut('bus_jumper', 'rubberGasket', [-0.14, 1.055, -0.04], [0.14, 1.055, -0.04], 0.014, 5);

  return f;
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'grit_noir_callbox', build: buildNoirCallbox, emissive: true },
  { id: 'grit_noir_grate_hatch', build: buildNoirGrateHatch, emissive: false },
  { id: 'grit_noir_sump_pump', build: buildNoirSumpPump, emissive: false },
  { id: 'grit_noir_conduit_junction', build: buildNoirConduitJunction, emissive: false },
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
    .createMaterial('grit_noir_industrial_atlas')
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
    const strength = emissiveExt.createEmissiveStrength().setEmissiveStrength(1.25);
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
    throw new Error(`${entry.id}: ${tris} tris exceeds prop budget (${TRI_BUDGET})`);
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

const atlas = await buildNoirAtlasTextures();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-props-corroded-noir-'));
process.on('exit', () => fs.rmSync(tmpDir, { recursive: true, force: true }));

const results = [];
for (const entry of CATALOG) {
  const res = await exportAndOptimize(entry, io, tmpDir, atlas);
  results.push(res);
  console.log(
    `[forge-props-corroded-noir] ${res.file} | ${res.tris}/${TRI_BUDGET} tris | ${res.materials} mat | ${res.kb} KB | minY=${res.minY} | valid=${res.valid} | lint=OK`,
  );
}

console.log(`\n[forge-props-corroded-noir] Forged and validated ${results.length} corroded_noir prop GLBs.`);
