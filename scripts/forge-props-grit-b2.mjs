#!/usr/bin/env node
/**
 * Deterministic Brutalist-Industrial Prop GLB Forge for Collex (`Collex-2hx`, batch 2).
 *
 * Generates 4 validated, Meshopt + WebP compressed gritty industrial props
 * in `public/assets/props/grit_b2_*.glb` (<= 2,500 tris each, 1 material, +Y up, minY = 0):
 *  1. grit_b2_rebar_barricade.glb  — cast-concrete jersey barrier with fractured edge & protruding twisted rebar rods
 *  2. grit_b2_oil_drum_cluster.glb — 3 dented, oil-stained steel industrial drums with rusted rims & strapped iron pallet base
 *  3. grit_b2_breaker_cabinet.glb  — heavy bolted cast-iron electrical breaker box on concrete feet with armored conduits & single pinpoint amber diode
 *  4. grit_b2_exhaust_manifold.glb — low industrial floor exhaust duct manifold with louvered iron vents & soot-darkened flange bolts
 *
 * Uses the single-material 256x256 distressed PBR atlas pattern (`scripts/forge-props-scifi.mjs`)
 * aligned with `MOOD.md` and `DESIGN.md` (zero glossy sci-fi panels or neon glow).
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
const TRI_BUDGET = 2500;

// ---------------------------------------------------------------------------
// Distressed 4x4 256x256 Brutalist PBR Atlas
// ---------------------------------------------------------------------------
const PROP_ATLAS_SIZE = 256;
const cellBox4 = (col, row, m = 0.025) => [col / 4 + m, row / 4 + m, (col + 1) / 4 - m, (row + 1) / 4 - m];

const MATERIAL_SPECS = {
  // Row 0: Concrete & Soot
  rawConcrete: { col: 0, row: 0, uvBox: cellBox4(0, 0) },
  fracturedConcrete: { col: 1, row: 0, uvBox: cellBox4(1, 0) },
  sootConcrete: { col: 2, row: 0, uvBox: cellBox4(2, 0) },
  voidSoot: { col: 3, row: 0, uvBox: cellBox4(3, 0) },

  // Row 1: Cast Iron, Steel & Rust
  castIron: { col: 0, row: 1, uvBox: cellBox4(0, 1) },
  oxidizedSteel: { col: 1, row: 1, uvBox: cellBox4(1, 1) },
  heavyRust: { col: 2, row: 1, uvBox: cellBox4(2, 1) },
  rebarRust: { col: 3, row: 1, uvBox: cellBox4(3, 1) },

  // Row 2: Oil Stain, Drum Paint, Bolts & Copper
  oilStainSteel: { col: 0, row: 2, uvBox: cellBox4(0, 2) },
  drumSlate: { col: 1, row: 2, uvBox: cellBox4(1, 2) },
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

async function buildGritAtlasTextures() {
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
  const cRebarRust = hexBytes('#4D2618');
  const cOilSteel = hexBytes('#1D1F23');
  const cOilSlick = hexBytes('#0B0B0D');
  const cDrumSlate = hexBytes('#2B333A');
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
        // rawConcrete: aggregate pitting, hairline cracks & formwork dampness
        const crack = Math.abs(((qx * 3 + qy * 5) % 31) - 15) === 0 && blotch > 0.05 ? -16 : 0;
        const pit = grime * 18 + fine * 12 + blotch * 10 + crack;
        rgb = [cRawConcrete[0] + pit, cRawConcrete[1] + pit, cRawConcrete[2] + pit];
        rough = Math.max(0.8, Math.min(0.95, 0.89 + grime * 0.08));
        metal = 0.04;
        height = 0.5 + fine * 0.25 + (crack < 0 ? -0.28 : grime * 0.18);
      } else if (row === 0 && col === 1) {
        // fracturedConcrete: coarse spalled aggregate
        const grit = fine * 24 + grime * 22 - (fine > 0.25 ? 10 : 0);
        rgb = [cFracConcrete[0] + grit, cFracConcrete[1] + grit, cFracConcrete[2] + grit];
        rough = 0.93;
        metal = 0.03;
        height = 0.5 + fine * 0.45 + grime * 0.3;
      } else if (row === 0 && col === 2) {
        // sootConcrete: dark oil/soot stained concrete
        const stain = grime * 14 + drip * 16 + fine * 8;
        rgb = [cSootConcrete[0] + stain, cSootConcrete[1] + stain, cSootConcrete[2] + stain];
        rough = Math.max(0.72, Math.min(0.94, 0.84 - Math.max(0, -drip) * 0.16));
        metal = 0.06;
        height = 0.5 + fine * 0.2 + grime * 0.14;
      } else if (row === 0 && col === 3) {
        // voidSoot: deep matte soot cavity
        rgb = [cVoidSoot[0] + fine * 3, cVoidSoot[1] + fine * 3, cVoidSoot[2] + fine * 3];
        rough = 0.95;
        metal = 0.03;
        height = 0.46 + fine * 0.08;
      } else if (row === 1 && col === 0) {
        // castIron: sand-cast dark iron with subtle metallic edge wear
        const pit = grime * 14 + fine * 10 + scratchMask * 12;
        rgb = [cCastIron[0] + pit, cCastIron[1] + pit, cCastIron[2] + pit];
        rough = Math.max(0.56, Math.min(0.8, 0.67 - scratchMask * 0.1 + grime * 0.1));
        metal = 0.74;
        height = 0.5 + fine * 0.2 + scratchMask * 0.15;
      } else if (row === 1 && col === 1) {
        // oxidizedSteel: scratched industrial plate steel with dark grime blotches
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
        // heavyRust: flaky dark rust scale
        const scale = grime * 28 + fine * 16 + blotch * 14;
        rgb = [cHeavyRust[0] + scale, cHeavyRust[1] + scale * 0.52, cHeavyRust[2] + scale * 0.34];
        rough = Math.max(0.74, Math.min(0.93, 0.84 + grime * 0.12));
        metal = 0.36;
        height = 0.48 + grime * 0.32 + fine * 0.22;
      } else if (row === 1 && col === 3) {
        // rebarRust: ribbed deformed rebar steel
        const rib = (qx + qy * 2) % 8 < 2 ? 10 : -4;
        const delta = grime * 18 + fine * 10 + rib;
        rgb = [cRebarRust[0] + delta, cRebarRust[1] + delta * 0.55, cRebarRust[2] + delta * 0.4];
        rough = 0.78;
        metal = 0.52;
        height = 0.5 + (rib > 0 ? 0.24 : -0.1) + fine * 0.12;
      } else if (row === 2 && col === 0) {
        // oilStainSteel: matte oxidized drum steel streaked with dark glossy oil drips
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
        // drumSlate: chipped slate-charcoal drum paint over rust/bare steel
        if (chipMask) {
          const d = fine * 12;
          rgb = [cHeavyRust[0] + d, cHeavyRust[1] + d * 0.55, cHeavyRust[2] + d * 0.35];
          rough = 0.8;
          metal = 0.42;
          height = 0.42 + fine * 0.12;
        } else {
          const wear = grime * 16 + drip * 12 + fine * 6;
          rgb = [cDrumSlate[0] + wear, cDrumSlate[1] + wear, cDrumSlate[2] + wear];
          rough = drip > 0.12 ? 0.38 : 0.66;
          metal = 0.34;
          height = 0.53 + fine * 0.08;
        }
      } else if (row === 2 && col === 2) {
        // boltSteel: soot-darkened flange bolts & hardware
        const sootEdge = qx < 10 || qy < 10 || qx > cell - 10 || qy > cell - 10 ? -12 : 0;
        const d = grime * 14 + fine * 8 + scratchMask * 14 + sootEdge;
        rgb = [cBoltSteel[0] + d, cBoltSteel[1] + d, cBoltSteel[2] + d];
        rough = sootEdge < 0 ? 0.78 : 0.52;
        metal = sootEdge < 0 ? 0.42 : 0.78;
        height = 0.5 + fine * 0.12 + scratchMask * 0.14;
      } else if (row === 2 && col === 3) {
        // copperConduit: tarnished copper with verdigris grime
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
        // rubberGasket: ribbed matte rubber flex conduit & gaskets
        const rib = (qx + qy) % 4 === 0 ? -3 : 2;
        rgb = [cRubber[0] + rib + fine * 3, cRubber[1] + rib + fine * 3, cRubber[2] + rib + fine * 3];
        rough = 0.89;
        metal = 0.03;
        height = 0.5 + (rib > 0 ? 0.14 : -0.14);
      } else if (row === 3 && col === 1) {
        // hazardOchre: heavily chipped industrial ochre paint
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
        // crimsonStencil: chipped dark arterial-crimson stencil / lever paint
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
        // diodeAmber: pinpoint recessed sodium-amber status diode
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

  // Tangent-space normal map derived from cell heightmap (flat at cell borders to avoid atlas bleed)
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
    this.usedMats = new Set();
  }

  add(part, mat, rawGeo, xform) {
    const cellInfo = MATERIAL_SPECS[mat];
    if (!cellInfo) throw new Error(`Unknown material key: ${mat}`);
    this.usedMats.add(mat);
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

  chamferBox(part, mat, w, h, d, bevel = 0.012, xform) {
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

  torus(part, mat, r, tube, radialSeg = 4, tubularSeg = 14, xform) {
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
      curveSegments: 4,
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

/**
 * Jersey barrier half-width along Z for a normalized height ny in [0, 1].
 */
function jerseyHalfWidth(ny) {
  if (ny < 0.14) return 0.31;
  if (ny < 0.34) {
    const t = (ny - 0.14) / 0.2;
    return 0.31 - t * 0.14;
  }
  const t = (ny - 0.34) / 0.66;
  return 0.17 - t * 0.06;
}

// ---------------------------------------------------------------------------
// 1. grit_b2_rebar_barricade.glb
// Cast-concrete jersey barrier with fractured edge & protruding twisted rebar rods
// ---------------------------------------------------------------------------
function buildRebarBarricade() {
  const f = new PartForge('grit_b2_rebar_barricade');
  const h = 0.9;

  // Main intact cast-concrete Jersey body (extruded along Z then rotated along X)
  // Jersey cross-section in XY (X = Z width, Y = height), extruded by intactLen along X
  const jerseyPts = [
    [-0.31, 0.0],
    [0.31, 0.0],
    [0.31, 0.12],
    [0.17, 0.3],
    [0.11, h],
    [-0.11, h],
    [-0.17, 0.3],
    [-0.31, 0.12],
  ];
  const intactLen = 1.12;
  f.extrude('barrier_main', 'rawConcrete', jerseyPts, intactLen, 0.012, {
    p: [-0.36, 0, 0],
    r: [0, Math.PI / 2, 0],
  });

  // Dark soot/oil-stained lower skirt wear band along the intact base
  for (const side of [-1, 1]) {
    f.box('base_soot_skirt', 'sootConcrete', intactLen - 0.04, 0.11, 0.024, {
      p: [-0.36, 0.055, side * 0.305],
    });
  }

  // Twin forklift / drainage slots cut visually at the base underside
  for (const sx of [-0.66, -0.06]) {
    f.box('drainage_slots', 'voidSoot', 0.22, 0.075, 0.64, { p: [sx, 0.038, 0] });
  }

  // Formwork tie-hole pockets & rusted steel tie washers
  for (const tx of [-0.72, -0.36, 0.0]) {
    for (const side of [-1, 1]) {
      f.cyl('tie_pockets', 'voidSoot', 0.024, 0.024, 0.02, 6, {
        p: [tx, 0.56, side * 0.135],
        r: ALONG_Z,
      });
      f.cyl('tie_washers', 'heavyRust', 0.032, 0.032, 0.01, 6, {
        p: [tx, 0.56, side * 0.132],
        r: ALONG_Z,
      });
    }
  }

  // Steel lifting bracket & bolted corner guard at the intact -X end
  f.chamferBox('end_guard', 'castIron', 0.045, 0.32, 0.24, 0.008, { p: [-0.93, 0.52, 0] });
  f.torus('lifting_eye', 'heavyRust', 0.048, 0.014, 4, 10, {
    p: [-0.96, 0.66, 0],
    r: [0, Math.PI / 2, 0],
  });
  for (const bz of [-0.07, 0.07]) {
    f.cyl('end_bolts', 'boltSteel', 0.014, 0.014, 0.024, 6, { p: [-0.955, 0.44, bz], r: ALONG_X });
  }

  // Weathered ochre stencil plate bolted onto upper shoulder (matte chipped paint, zero glow)
  f.box('stencil_plate', 'hazardOchre', 0.24, 0.1, 0.014, {
    p: [-0.66, 0.72, 0.125],
    r: [-0.1, 0, 0],
  });

  // Fractured concrete right-hand segment: jagged spalled wedge + stepped break geometry
  const fracGeo = new THREE.BoxGeometry(0.62, h, 1.0, 5, 4, 2);
  const pos = fracGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i); // -0.31..0.31
    const ly = pos.getY(i) + h / 2; // 0..h
    const lz = pos.getZ(i); // -0.5..0.5
    const nx = (lx + 0.31) / 0.62; // 0 at intact join, 1 at shattered end
    const ny = Math.max(0, Math.min(1, ly / h));

    // Top crumbles back further than bottom; jagged fracture offsets at nx > 0.35
    let wx = 0.2 + nx * 0.58;
    let wy = ly;
    if (nx > 0.3) {
      const n1 = hash2d(Math.round(ny * 10 + 3), Math.round((lz + 1) * 7));
      const n2 = hash2d(Math.round(nx * 10), Math.round(ny * 11 + 5));
      wx -= ny * 0.26 * (nx - 0.25);
      wx += (n1 - 0.5) * 0.12 * nx;
      if (ny > 0.78 && nx > 0.55) {
        wy -= (nx - 0.45) * 0.32 + n2 * 0.09;
      } else {
        wy += (n2 - 0.5) * 0.045 * nx;
      }
    }
    const hw = jerseyHalfWidth(Math.max(0, Math.min(1, wy / h)));
    const wz = lz * 2 * hw;
    pos.setXYZ(i, wx, Math.max(0, wy), wz);
  }
  const fracNonIdx = fracGeo.toNonIndexed();
  fracNonIdx.computeVertexNormals();
  fracGeo.dispose();
  f.add('fractured_core', 'fracturedConcrete', fracNonIdx);

  // Additional shattered concrete chunks at the break face & scattered rubble at base
  const rubbleSpecs = [
    { p: [0.46, 0.22, 0.16], r: [0.3, 0.6, -0.4], s: [0.18, 0.15, 0.14], mat: 'fracturedConcrete' },
    { p: [0.76, 0.075, 0.14], r: [0.15, 0.9, 0.25], s: [0.17, 0.12, 0.14], mat: 'rawConcrete' },
    { p: [0.85, 0.055, -0.12], r: [-0.2, 0.4, -0.3], s: [0.15, 0.1, 0.13], mat: 'fracturedConcrete' },
    { p: [0.64, 0.06, -0.26], r: [0.25, -0.5, 0.15], s: [0.14, 0.1, 0.12], mat: 'sootConcrete' },
    { p: [0.95, 0.04, 0.03], r: [0.1, 1.1, -0.2], s: [0.11, 0.08, 0.1], mat: 'fracturedConcrete' },
  ];
  for (const rb of rubbleSpecs) {
    f.box('concrete_rubble', rb.mat, rb.s[0], rb.s[1], rb.s[2], { p: rb.p, r: rb.r });
  }

  // Protruding twisted deformed rebar rods bursting out of the fractured concrete face
  const rebarCurves = [
    [
      [0.34, 0.72, 0.04],
      [0.54, 0.78, 0.07],
      [0.74, 0.74, 0.12],
      [0.9, 0.62, 0.17],
    ],
    [
      [0.36, 0.68, -0.05],
      [0.56, 0.7, -0.09],
      [0.72, 0.81, -0.04],
      [0.86, 0.86, 0.02],
    ],
    [
      [0.44, 0.52, 0.06],
      [0.64, 0.54, 0.09],
      [0.82, 0.46, 0.14],
      [0.97, 0.36, 0.11],
    ],
    [
      [0.46, 0.48, -0.06],
      [0.68, 0.47, -0.11],
      [0.88, 0.53, -0.16],
      [1.04, 0.49, -0.12],
    ],
    [
      [0.55, 0.24, 0.09],
      [0.76, 0.23, 0.12],
      [0.96, 0.27, 0.07],
      [1.1, 0.21, 0.02],
    ],
    [
      [0.56, 0.22, -0.1],
      [0.78, 0.2, -0.14],
      [0.94, 0.15, -0.18],
      [1.07, 0.11, -0.12],
    ],
  ];
  for (const pts of rebarCurves) {
    f.tube('twisted_rebar', 'rebarRust', pts, 0.015, 8, 5);
  }
  // Bent steel stirrup / cross-tie wire binding the exposed rebar cage
  f.strut('rebar_stirrup', 'heavyRust', [0.64, 0.73, 0.09], [0.64, 0.48, -0.1], 0.009, 5);
  f.strut('rebar_stirrup', 'heavyRust', [0.76, 0.49, 0.12], [0.78, 0.22, -0.13], 0.009, 5);

  return f;
}

// ---------------------------------------------------------------------------
// 2. grit_b2_oil_drum_cluster.glb
// 3 dented, oil-stained steel industrial drums with rusted rims & strapped iron pallet base
// ---------------------------------------------------------------------------
function createDentedDrumGeo(radius, height, radialSeg, heightSeg, dents) {
  const geo = new THREE.CylinderGeometry(radius, radius, height, radialSeg, heightSeg, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const rad = Math.hypot(x, z);
    if (rad < radius * 0.4) continue;

    const theta = Math.atan2(z, x);
    const ny = (y + height / 2) / height;

    // Rolled stiffening swage ribs near 1/3 and 2/3 height
    let disp = 0;
    if (ny > 0.06 && ny < 0.94) {
      disp += Math.exp(-(((ny - 0.34) / 0.032) ** 2)) * 0.011;
      disp += Math.exp(-(((ny - 0.66) / 0.032) ** 2)) * 0.011;
    }

    // Deterministic localized inward dents
    for (const d of dents) {
      const da = Math.atan2(Math.sin(theta - d.angle), Math.cos(theta - d.angle));
      const dy = ny - d.ny;
      const dist2 = (da / d.rAng) ** 2 + (dy / d.rY) ** 2;
      if (dist2 < 1) {
        disp -= d.depth * 0.5 * (1 + Math.cos(Math.PI * Math.sqrt(dist2)));
      }
    }

    const scale = (rad + disp) / rad;
    pos.setXYZ(i, x * scale, y, z * scale);
  }
  geo.computeVertexNormals();
  const nonIdx = geo.toNonIndexed();
  geo.dispose();
  return nonIdx;
}

function buildOilDrumCluster() {
  const f = new PartForge('grit_b2_oil_drum_cluster');
  const pw = 1.24;
  const pd = 1.12;
  const deckY = 0.115;

  // Strapped heavy iron pallet base (runners, forklift pockets, cross slats & corner gussets)
  for (const x of [-pw / 2 + 0.055, 0, pw / 2 - 0.055]) {
    f.box('pallet_runners', 'castIron', 0.095, 0.042, pd, { p: [x, 0.021, 0] });
    for (const z of [-pd / 2 + 0.065, 0, pd / 2 - 0.065]) {
      f.box('pallet_blocks', 'oxidizedSteel', 0.095, 0.055, 0.11, { p: [x, 0.068, z] });
    }
  }
  // Forklift slot void backing
  f.box('pallet_shadow_core', 'voidSoot', pw - 0.14, 0.046, pd - 0.18, { p: [0, 0.064, 0] });

  // 5 heavy iron deck planks + rusted tie brackets
  for (let i = 0; i < 5; i++) {
    const pz = -pd / 2 + 0.095 + i * ((pd - 0.19) / 4);
    f.box('pallet_deck', i % 2 === 0 ? 'oxidizedSteel' : 'castIron', pw, 0.026, 0.155, {
      p: [0, deckY - 0.013, pz],
    });
  }
  for (const sx of [-pw / 2 + 0.012, pw / 2 - 0.012]) {
    f.box('pallet_side_rails', 'heavyRust', 0.024, 0.036, pd + 0.01, { p: [sx, deckY - 0.01, 0] });
  }
  for (const bx of [-pw / 2 + 0.045, pw / 2 - 0.045]) {
    for (const bz of [-pd / 2 + 0.055, pd / 2 - 0.055]) {
      f.cyl('pallet_bolts', 'boltSteel', 0.013, 0.013, 0.02, 6, { p: [bx, deckY + 0.008, bz] });
    }
  }

  // Oil spill drip plate pooled across the pallet deck
  f.box('oil_spill_stain', 'oilStainSteel', 0.68, 0.008, 0.56, {
    p: [0.04, deckY + 0.003, 0.06],
    r: [0, 0.25, 0],
  });

  // 3 Dented 55-gallon steel industrial drums
  const drums = [
    {
      name: 'drum_front_left',
      mat: 'drumSlate',
      x: -0.29,
      z: 0.22,
      r: 0.265,
      h: 0.85,
      tilt: [0, 0.42, 0],
      dents: [
        { angle: 0.65, ny: 0.52, rAng: 0.72, rY: 0.24, depth: 0.058 },
        { angle: -2.1, ny: 0.26, rAng: 0.65, rY: 0.2, depth: 0.045 },
        { angle: 1.5, ny: 0.84, rAng: 0.55, rY: 0.14, depth: 0.036 },
      ],
    },
    {
      name: 'drum_front_right',
      mat: 'oilStainSteel',
      x: 0.3,
      z: 0.19,
      r: 0.265,
      h: 0.85,
      tilt: [0.015, -1.1, -0.02],
      dents: [
        { angle: -0.45, ny: 0.48, rAng: 0.78, rY: 0.26, depth: 0.064 },
        { angle: 2.35, ny: 0.72, rAng: 0.6, rY: 0.18, depth: 0.044 },
        { angle: 0.9, ny: 0.19, rAng: 0.55, rY: 0.16, depth: 0.038 },
      ],
    },
    {
      name: 'drum_rear',
      mat: 'heavyRust',
      x: -0.01,
      z: -0.27,
      r: 0.268,
      h: 0.87,
      tilt: [-0.025, 1.8, 0.015],
      dents: [
        { angle: 1.15, ny: 0.58, rAng: 0.74, rY: 0.25, depth: 0.06 },
        { angle: -1.65, ny: 0.3, rAng: 0.62, rY: 0.2, depth: 0.048 },
      ],
    },
  ];

  for (const dm of drums) {
    const cy = deckY + dm.h / 2;
    const drumGeo = createDentedDrumGeo(dm.r, dm.h, 14, 7, dm.dents);
    f.add(dm.name, dm.mat, drumGeo, { p: [dm.x, cy, dm.z], r: dm.tilt });

    const drumEuler = new THREE.Euler(...dm.tilt);
    const localPt = (lx, ly, lz) => {
      const v = new THREE.Vector3(lx, ly, lz).applyEuler(drumEuler);
      return [dm.x + v.x, cy + v.y, dm.z + v.z];
    };

    // Corroded rusted top & bottom chime rims (aligned horizontally with the drum axis)
    for (const ry of [dm.h / 2 - 0.01, -dm.h / 2 + 0.015]) {
      const rimGeo = new THREE.TorusGeometry(dm.r + 0.004, 0.014, 4, 14);
      rimGeo.rotateX(Math.PI / 2);
      f.add('drum_rims', 'heavyRust', rimGeo, { p: localPt(0, ry, 0), r: dm.tilt });
    }

    // Recessed lid lip & dual bung plugs
    f.cyl('drum_bung_large', 'boltSteel', 0.028, 0.028, 0.02, 6, {
      p: localPt(0.09, dm.h / 2 + 0.005, 0.06),
      r: dm.tilt,
    });
    f.cyl('drum_bung_small', 'copperConduit', 0.018, 0.018, 0.018, 6, {
      p: localPt(-0.08, dm.h / 2 + 0.004, -0.07),
      r: dm.tilt,
    });
  }

  // Worn ochre stencil band painted around front-left drum middle section
  f.cyl('drum_stencil_band', 'hazardOchre', 0.271, 0.271, 0.14, 14, {
    p: [-0.29, deckY + 0.43, 0.22],
  });

  // Heavy strapped flat-iron binding bands wrapping the 3-drum cluster & pallet tie-downs
  for (const sy of [deckY + 0.28, deckY + 0.62]) {
    f.box('cluster_strap_front', 'castIron', 0.88, 0.028, 0.014, { p: [0, sy, 0.49] });
    f.box('cluster_strap_left', 'castIron', 0.014, 0.028, 0.72, {
      p: [-0.45, sy, -0.04],
      r: [0, -0.45, 0],
    });
    f.box('cluster_strap_right', 'castIron', 0.014, 0.028, 0.72, {
      p: [0.45, sy, -0.04],
      r: [0, 0.45, 0],
    });
    f.box('cluster_strap_rear', 'castIron', 0.56, 0.028, 0.014, { p: [0, sy, -0.54] });
    // Tension buckle on front strap
    f.chamferBox('strap_buckle', 'boltSteel', 0.08, 0.046, 0.032, 0.006, { p: [0.02, sy, 0.5] });
  }

  // Vertical iron tie-down straps anchoring drums to the pallet rails
  f.strut('pallet_tie_strap', 'heavyRust', [-0.42, deckY + 0.62, 0.49], [-0.58, deckY, 0.48], 0.01, 4);
  f.strut('pallet_tie_strap', 'heavyRust', [0.42, deckY + 0.62, 0.49], [0.58, deckY, 0.48], 0.01, 4);
  f.strut('pallet_tie_strap', 'heavyRust', [-0.26, deckY + 0.62, -0.54], [-0.48, deckY, -0.52], 0.01, 4);
  f.strut('pallet_tie_strap', 'heavyRust', [0.26, deckY + 0.62, -0.54], [0.48, deckY, -0.52], 0.01, 4);

  return f;
}

// ---------------------------------------------------------------------------
// 3. grit_b2_breaker_cabinet.glb
// Heavy bolted cast-iron electrical breaker box on concrete feet with armored
// conduit pipes and a single pinpoint amber status diode
// ---------------------------------------------------------------------------
function buildBreakerCabinet() {
  const f = new PartForge('grit_b2_breaker_cabinet');
  const cabW = 0.86;
  const cabH = 1.18;
  const cabD = 0.44;
  const footH = 0.16;
  const cabBaseY = footH;

  // Twin cast-concrete plinth feet anchored at Y = 0
  for (const fx of [-0.31, 0.31]) {
    f.chamferBox('concrete_feet', 'rawConcrete', 0.2, footH, cabD + 0.14, 0.012, { p: [fx, footH / 2, 0] });
    f.box('feet_soot_base', 'sootConcrete', 0.21, 0.045, cabD + 0.15, { p: [fx, 0.0225, 0] });
    // Rusted anchor brackets + floor bolts
    for (const fz of [-cabD / 2 - 0.05, cabD / 2 + 0.05]) {
      f.box('anchor_lugs', 'heavyRust', 0.075, 0.032, 0.05, { p: [fx, 0.016, fz] });
      f.cyl('anchor_bolts', 'boltSteel', 0.013, 0.013, 0.035, 6, { p: [fx, 0.038, fz] });
    }
  }

  // Heavy cast-iron cabinet body & sloped armored drip hood
  const bodyY = cabBaseY + cabH / 2;
  f.chamferBox('cabinet_body', 'castIron', cabW, cabH, cabD, 0.012, { p: [0, bodyY, 0] });
  f.extrude(
    'drip_hood',
    'oxidizedSteel',
    [
      [-cabD / 2 - 0.02, 0],
      [cabD / 2 + 0.045, 0],
      [cabD / 2 + 0.045, 0.035],
      [-cabD / 2 - 0.02, 0.085],
    ],
    cabW + 0.04,
    0.008,
    { p: [0, cabBaseY + cabH + 0.02, 0], r: [0, Math.PI / 2, 0] },
  );

  // Corner structural reinforcement angle ribs & rear mounting spine
  for (const sx of [-cabW / 2, cabW / 2]) {
    f.box('corner_ribs', 'heavyRust', 0.038, cabH - 0.06, 0.042, { p: [sx, bodyY, cabD / 2 - 0.01] });
    f.box('corner_ribs', 'heavyRust', 0.038, cabH - 0.06, 0.042, { p: [sx, bodyY, -cabD / 2 + 0.01] });
  }

  // Twin heavy bolted access doors + recessed center gasket seam
  f.box('door_seam', 'voidSoot', 0.02, cabH - 0.14, 0.03, { p: [0, bodyY, cabD / 2 + 0.002] });
  for (const side of [-1, 1]) {
    const dx = side * (cabW / 4 - 0.015);
    f.chamferBox('cabinet_doors', 'oxidizedSteel', cabW / 2 - 0.06, cabH - 0.14, 0.034, 0.008, {
      p: [dx, bodyY, cabD / 2 + 0.012],
    });
    // Heavy exterior barrel hinges
    for (const hy of [cabBaseY + 0.24, cabBaseY + 0.62, cabBaseY + 0.98]) {
      f.cyl('door_hinges', 'heavyRust', 0.018, 0.018, 0.075, 8, {
        p: [side * (cabW / 2 - 0.04), hy, cabD / 2 + 0.026],
      });
    }
    // Lower door louvered vent cavity + 4 iron slats
    f.box('door_vent_recess', 'voidSoot', 0.24, 0.22, 0.018, {
      p: [dx, cabBaseY + 0.28, cabD / 2 + 0.024],
    });
    for (let s = 0; s < 4; s++) {
      f.box('door_louver_slats', 'castIron', 0.22, 0.018, 0.022, {
        p: [dx, cabBaseY + 0.205 + s * 0.048, cabD / 2 + 0.032],
        r: [0.42, 0, 0],
      });
    }
  }

  // Perimeter flange bolts on doors
  for (const bx of [-0.34, -0.06, 0.06, 0.34]) {
    for (const by of [cabBaseY + 0.12, cabBaseY + 1.06]) {
      f.cyl('door_bolts', 'boltSteel', 0.011, 0.011, 0.018, 6, {
        p: [bx, by, cabD / 2 + 0.032],
        r: ALONG_Z,
      });
    }
  }

  // Heavy T-bar cam latch handle & padlock hasp
  f.box('latch_plate', 'castIron', 0.07, 0.18, 0.024, { p: [0.05, bodyY + 0.02, cabD / 2 + 0.03] });
  f.box('latch_handle', 'boltSteel', 0.022, 0.12, 0.045, { p: [0.05, bodyY + 0.02, cabD / 2 + 0.052] });
  f.box('latch_crossbar', 'boltSteel', 0.085, 0.02, 0.02, { p: [0.05, bodyY + 0.07, cabD / 2 + 0.07] });

  // Chipped high-voltage warning tag & crimson stencil stripe (zero glow)
  f.box('hazard_plate', 'hazardOchre', 0.2, 0.11, 0.012, {
    p: [-0.21, cabBaseY + 0.86, cabD / 2 + 0.032],
  });
  f.box('hazard_bar', 'crimsonStencil', 0.2, 0.026, 0.014, {
    p: [-0.21, cabBaseY + 0.925, cabD / 2 + 0.032],
  });

  // Single pinpoint amber status diode inside a hooded dark iron guard bezel (sole emissive)
  f.box('diode_hood', 'castIron', 0.055, 0.045, 0.028, {
    p: [0.22, cabBaseY + 0.92, cabD / 2 + 0.034],
  });
  f.box('diode_recess', 'voidSoot', 0.036, 0.026, 0.012, {
    p: [0.22, cabBaseY + 0.916, cabD / 2 + 0.043],
  });
  f.box('status_diode', 'diodeAmber', 0.015, 0.015, 0.01, {
    p: [0.22, cabBaseY + 0.916, cabD / 2 + 0.047],
  });

  // Right-side manual disconnect switch housing & crimson-dipped breaker lever
  f.chamferBox('disconnect_box', 'castIron', 0.09, 0.26, 0.2, 0.008, {
    p: [cabW / 2 + 0.04, cabBaseY + 0.78, 0.02],
  });
  f.cyl('disconnect_pivot', 'boltSteel', 0.026, 0.026, 0.04, 8, {
    p: [cabW / 2 + 0.09, cabBaseY + 0.78, 0.02],
    r: ALONG_X,
  });
  f.box('disconnect_arm', 'oxidizedSteel', 0.022, 0.18, 0.028, {
    p: [cabW / 2 + 0.1, cabBaseY + 0.85, 0.05],
    r: [0.35, 0, -0.1],
  });
  f.box('disconnect_grip', 'crimsonStencil', 0.032, 0.075, 0.038, {
    p: [cabW / 2 + 0.11, cabBaseY + 0.93, 0.08],
    r: [0.35, 0, -0.1],
  });

  // Left-side floor junction manifold & armored conduit pipes
  f.chamferBox('floor_junction', 'castIron', 0.18, 0.14, 0.22, 0.01, {
    p: [-0.52, footH + 0.07, -0.02],
  });
  for (const cz of [-0.07, 0.03]) {
    f.cyl('junction_glands', 'heavyRust', 0.034, 0.034, 0.035, 8, {
      p: [-0.52, footH + 0.15, cz],
    });
  }

  // Rigid top-to-side armored steel conduit pipe + rusted union clamps
  f.tube(
    'conduit_rigid',
    'oxidizedSteel',
    [
      [-0.24, cabBaseY + cabH + 0.05, -0.06],
      [-0.24, cabBaseY + cabH + 0.18, -0.06],
      [-0.52, cabBaseY + cabH + 0.18, -0.06],
      [-0.52, footH + 0.15, -0.07],
    ],
    0.026,
    14,
    6,
  );
  // Secondary tarnished copper conduit line
  f.tube(
    'conduit_copper',
    'copperConduit',
    [
      [-cabW / 2 - 0.01, cabBaseY + 0.84, 0.03],
      [-0.54, cabBaseY + 0.84, 0.03],
      [-0.52, cabBaseY + 0.52, 0.03],
      [-0.52, footH + 0.15, 0.03],
    ],
    0.019,
    12,
    6,
  );
  // Ribbed flex conduit looping from bottom right into side knockout
  f.tube(
    'conduit_flex',
    'rubberGasket',
    [
      [0.24, cabBaseY + 0.01, -0.04],
      [0.24, 0.07, -0.18],
      [0.48, 0.07, -0.16],
      [0.48, cabBaseY + 0.24, -0.05],
      [cabW / 2, cabBaseY + 0.28, -0.04],
    ],
    0.022,
    12,
    6,
  );

  // Pipe wall clamp brackets holding conduits to cabinet flank
  for (const cy of [cabBaseY + 0.44, cabBaseY + 0.96]) {
    f.box('conduit_clamps', 'boltSteel', 0.14, 0.032, 0.15, { p: [-0.48, cy, -0.02] });
  }
  f.cyl('top_gland_nut', 'heavyRust', 0.04, 0.04, 0.035, 6, { p: [-0.24, cabBaseY + cabH + 0.06, -0.06] });

  return f;
}

// ---------------------------------------------------------------------------
// 4. grit_b2_exhaust_manifold.glb
// Low industrial floor exhaust duct manifold with louvered iron vents &
// soot-darkened flange bolts
// ---------------------------------------------------------------------------
function buildExhaustManifold() {
  const f = new PartForge('grit_b2_exhaust_manifold');
  const baseW = 1.48;
  const baseD = 1.02;

  // Cast-concrete & soot-stained floor curb + corner anchor pads
  f.chamferBox('floor_curb', 'sootConcrete', baseW, 0.085, baseD, 0.012, { p: [0, 0.0425, 0] });
  for (const ax of [-baseW / 2 + 0.07, baseW / 2 - 0.07]) {
    for (const az of [-baseD / 2 + 0.07, baseD / 2 - 0.07]) {
      f.box('anchor_pads', 'rawConcrete', 0.18, 0.095, 0.18, { p: [ax, 0.0475, az] });
      f.box('anchor_brackets', 'heavyRust', 0.1, 0.028, 0.1, { p: [ax, 0.105, az] });
      f.cyl('anchor_bolts', 'boltSteel', 0.016, 0.016, 0.032, 6, { p: [ax, 0.125, az] });
    }
  }

  // Heavy central cast-iron plenum housing (low-profile, y = 0.085..0.50)
  f.chamferBox('plenum_core', 'castIron', 1.24, 0.34, 0.62, 0.014, { p: [0, 0.255, -0.08] });

  // Bolted top inspection hatch & soot-darkened flange bolts
  f.chamferBox('top_hatch', 'oxidizedSteel', 0.68, 0.045, 0.38, 0.008, { p: [0, 0.445, -0.08] });
  f.box('hatch_rib', 'heavyRust', 0.62, 0.022, 0.04, { p: [0, 0.475, -0.08] });
  for (const bx of [-0.28, 0, 0.28]) {
    for (const bz of [-0.23, 0.07]) {
      f.cyl('hatch_flange_bolts', 'boltSteel', 0.015, 0.015, 0.024, 6, { p: [bx, 0.476, bz] });
    }
  }

  // Twin angled front exhaust cowls with deep soot cavities & louvered iron vents
  for (const sx of [-0.36, 0.36]) {
    // Angled cowl surround
    f.chamferBox('exhaust_cowls', 'oxidizedSteel', 0.54, 0.29, 0.36, 0.012, {
      p: [sx, 0.235, 0.29],
      r: [0.16, 0, 0],
    });
    // Bolted front flange frame
    f.box('cowl_flange_top', 'castIron', 0.56, 0.036, 0.04, {
      p: [sx, 0.365, 0.455],
      r: [0.16, 0, 0],
    });
    f.box('cowl_flange_bot', 'castIron', 0.56, 0.036, 0.04, {
      p: [sx, 0.115, 0.495],
      r: [0.16, 0, 0],
    });
    for (const side of [-1, 1]) {
      f.box('cowl_flange_sides', 'castIron', 0.038, 0.28, 0.04, {
        p: [sx + side * 0.26, 0.24, 0.475],
        r: [0.16, 0, 0],
      });
    }

    // Soot-blackened interior duct throat
    f.box('duct_throat', 'voidSoot', 0.45, 0.22, 0.05, {
      p: [sx, 0.24, 0.435],
      r: [0.16, 0, 0],
    });

    // 4 heavy angled louvered iron vent slats per cowl
    for (let v = 0; v < 4; v++) {
      f.box('louver_slats', v % 2 === 0 ? 'boltSteel' : 'oxidizedSteel', 0.45, 0.02, 0.044, {
        p: [sx, 0.165 + v * 0.05, 0.465 - v * 0.008],
        r: [0.58, 0, 0],
      });
    }

    // 4 soot-darkened flange bolts on each front cowl collar
    for (const bx of [sx - 0.22, sx + 0.22]) {
      for (const by of [0.125, 0.355]) {
        f.cyl('cowl_flange_bolts', 'boltSteel', 0.015, 0.015, 0.028, 6, {
          p: [bx, by, by > 0.2 ? 0.47 : 0.51],
          r: [Math.PI / 2 + 0.16, 0, 0],
        });
      }
    }
  }

  // Center stiffening gusset web between the two front exhaust cowls
  f.box('center_divider', 'heavyRust', 0.08, 0.28, 0.32, { p: [0, 0.24, 0.3] });

  // Heavy cylindrical flanged exhaust trunk stubbing out rear (-Z)
  f.cyl('rear_trunk_pipe', 'castIron', 0.165, 0.165, 0.22, 12, { p: [0, 0.27, -0.45], r: ALONG_Z });
  f.cyl('rear_flange_collar', 'heavyRust', 0.22, 0.22, 0.042, 12, { p: [0, 0.27, -0.54], r: ALONG_Z });
  f.cyl('rear_pipe_bore', 'voidSoot', 0.135, 0.135, 0.03, 12, { p: [0, 0.27, -0.555], r: ALONG_Z });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    f.cyl('rear_flange_bolts', 'boltSteel', 0.016, 0.016, 0.028, 6, {
      p: [Math.cos(a) * 0.195, 0.27 + Math.sin(a) * 0.195, -0.562],
      r: ALONG_Z,
    });
  }

  // Side pressure-relief louver housing & weighted damper counterweight lever
  f.box('side_louver_box', 'castIron', 0.06, 0.22, 0.32, { p: [-0.64, 0.26, -0.08] });
  f.box('side_louver_void', 'voidSoot', 0.02, 0.16, 0.26, { p: [-0.665, 0.26, -0.08] });
  for (let s = 0; s < 3; s++) {
    f.box('side_louver_slats', 'oxidizedSteel', 0.036, 0.018, 0.25, {
      p: [-0.675, 0.2 + s * 0.055, -0.08],
      r: [0, 0, -0.45],
    });
  }

  // Right-side damper axle & counterweight arm with chipped ochre warning tip
  f.cyl('damper_axle', 'oxidizedSteel', 0.026, 0.026, 0.09, 8, { p: [0.65, 0.3, -0.06], r: ALONG_X });
  f.box('damper_arm', 'heavyRust', 0.02, 0.032, 0.22, { p: [0.68, 0.34, 0.01], r: [-0.35, 0, 0] });
  f.cyl('damper_weight', 'boltSteel', 0.042, 0.042, 0.045, 8, { p: [0.68, 0.38, 0.11], r: ALONG_X });
  f.box('damper_stencil', 'hazardOchre', 0.12, 0.065, 0.014, { p: [0.44, 0.34, -0.395] });

  return f;
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'grit_b2_rebar_barricade', build: buildRebarBarricade, emissive: false },
  { id: 'grit_b2_oil_drum_cluster', build: buildOilDrumCluster, emissive: false },
  { id: 'grit_b2_breaker_cabinet', build: buildBreakerCabinet, emissive: true },
  { id: 'grit_b2_exhaust_manifold', build: buildExhaustManifold, emissive: false },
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
    .createMaterial('grit_b2_industrial_atlas')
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

const atlas = await buildGritAtlasTextures();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-props-grit-b2-'));
process.on('exit', () => fs.rmSync(tmpDir, { recursive: true, force: true }));

const results = [];
for (const entry of CATALOG) {
  const res = await exportAndOptimize(entry, io, tmpDir, atlas);
  results.push(res);
  console.log(
    `[forge-props-grit-b2] ${res.file} | ${res.tris}/${TRI_BUDGET} tris | ${res.materials} mat | ${res.kb} KB | minY=${res.minY} | valid=${res.valid} | lint=OK`,
  );
}

console.log(`\n[forge-props-grit-b2] Forged and validated ${results.length} gritty brutalist prop GLBs.`);
