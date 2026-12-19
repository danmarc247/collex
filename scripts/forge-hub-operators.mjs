#!/usr/bin/env node
/**
 * Deterministic Outpost-04 Hub Technician Operator GLB Forge (`ref-15`, `Collex-qrk.2`).
 *
 * Generates 3 validated, Meshopt-compressed operator GLBs under `public/assets/characters/`:
 *  1. `op_quartermaster.glb`        (Quartermaster-09: heavy industrial harness, twin cargo holo-clipboards, bronze collar)
 *  2. `op_optics_tech.glb`          (Optics Lab Technician: articulated magnifying optic visor goggles, dorsal cable harness, cyan calibration probe)
 *  3. `op_telemetry_archivist.glb`  (Telemetry Archivist: sleek high-collar matte-black coat, thin-frame glasses, hovering data tablet)
 *
 * Visual Language (`MOOD.md` + `style-refs/NOTES.md` `ref-15`):
 *  - Stark monochrome shaved-head technicians wearing dark-rimmed glasses/optics
 *  - Matte-black architectural smock/rig with pinpoint cyan (#18E0D0) & white (#F5F5F7) telemetry badges
 *  - <= 4,000 tris each, <= 2 PBR atlas materials, +Y up, +Z front, ground-centered `minY = 0`
 *  - Pipeline: Three.js GLTFExporter -> PBR/emissive atlas injection ->
 *      `npx gltf-transform optimize --compress meshopt --flatten false --join false --palette false --simplify false` ->
 *      `npx gltf-transform validate` (0 errors) -> `asset-lint.mjs` character check.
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

// Node FileReader polyfill for Three.js GLTFExporter binary export.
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
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'characters');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');
const ASSET_LINT = path.join(ROOT, 'scripts', 'asset-lint.mjs');
const MAX_TRIS = 4000;
const TEX_SIZE = 256;

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Q = (rx, ry, rz) => new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
const FWD = V(0, 0, 1);
const UPV = V(0, 1, 0);

// ---------------------------------------------------------------------------
// 2-Material PBR Atlas Palette (4x2 surface atlas + 2x2 telemetry/optics atlas)
// ---------------------------------------------------------------------------
const cellBox = (col, row, cols, rows, mx = 0.04, my = 0.06) => [
  col / cols + mx,
  row / rows + my,
  (col + 1) / cols - mx,
  (row + 1) / rows - my,
];

const SUB_MATERIALS = {
  // Material 1: op_surface_atlas (4 cols x 2 rows)
  smockBlack: { mat: 'op_surface_atlas', uvBox: cellBox(0, 0, 4, 2) },
  undersuit: { mat: 'op_surface_atlas', uvBox: cellBox(1, 0, 4, 2) },
  skinMono: { mat: 'op_surface_atlas', uvBox: cellBox(2, 0, 4, 2) },
  darkFrame: { mat: 'op_surface_atlas', uvBox: cellBox(3, 0, 4, 2) },
  titanium: { mat: 'op_surface_atlas', uvBox: cellBox(0, 1, 4, 2) },
  bronze: { mat: 'op_surface_atlas', uvBox: cellBox(1, 1, 4, 2) },
  gunmetal: { mat: 'op_surface_atlas', uvBox: cellBox(2, 1, 4, 2) },
  chalkTrim: { mat: 'op_surface_atlas', uvBox: cellBox(3, 1, 4, 2) },

  // Material 2: op_telemetry_atlas (2 cols x 2 rows)
  emCyan: { mat: 'op_telemetry_atlas', uvBox: cellBox(0, 0, 2, 2, 0.08, 0.08) },
  emWhite: { mat: 'op_telemetry_atlas', uvBox: cellBox(1, 0, 2, 2, 0.08, 0.08) },
  opticLens: { mat: 'op_telemetry_atlas', uvBox: cellBox(0, 1, 2, 2, 0.08, 0.08) },
  holoDisplay: { mat: 'op_telemetry_atlas', uvBox: cellBox(1, 1, 2, 2, 0.03, 0.03) },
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

const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));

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

async function buildAtlasTextures() {
  const size = TEX_SIZE;
  const half = size / 2;
  const colW = size / 4;

  // 1) op_surface_atlas (`Collex-2hx` grittified matte coats & oxidized hardware)
  const surfBase = Buffer.alloc(size * size * 4);
  const surfMr = Buffer.alloc(size * size * 4);

  const cSmock = hexBytes('#101216');
  const cUnder = hexBytes('#08090C');
  const cSkin = hexBytes('#A4AAB2');
  const cDarkFrame = hexBytes('#090A0D');
  const cTitanium = hexBytes('#8E96A2');
  const cBronze = hexBytes('#7F6342');
  const cGunmetal = hexBytes('#252932');
  const cChalk = hexBytes('#C8CCD3');

  for (let y = 0; y < size; y++) {
    const row = y >= half ? 1 : 0;
    for (let x = 0; x < size; x++) {
      const col = Math.min(3, Math.floor(x / colW));
      const idx = (y * size + x) * 4;
      const noise = (hash2d(x, y) - 0.5) * 3.5;
      const grime = valueNoise2d(x, y, 16) - 0.5;
      const streak = (hash2d(Math.floor(x / 6), y) - 0.5) * 14;
      const scratchMask = hash2d(Math.floor(x / 9), y * 3) > 0.89 ? 1 : 0;
      const scratchBright = scratchMask * 18;

      let rgb = cSmock;
      let rough = 0.84;
      let metal = 0.04;

      if (row === 0 && col === 0) {
        // smockBlack: weathered matte charcoal coat (roughness 0.80–0.90)
        const weave = ((x + y) % 2 === 0 ? 1.5 : -1.5) + noise * 0.7 + grime * 5;
        rgb = [cSmock[0] + weave, cSmock[1] + weave, cSmock[2] + weave];
        rough = Math.max(0.78, Math.min(0.9, 0.85 + grime * 0.07));
        metal = 0.04;
      } else if (row === 0 && col === 1) {
        // undersuit: deep matte obsidian ribbed weave (roughness 0.82–0.90)
        const rib = (y % 4 === 0 ? -1.8 : 1.0) + grime * 4 + noise * 0.4;
        rgb = [cUnder[0] + rib, cUnder[1] + rib, cUnder[2] + rib];
        rough = Math.max(0.78, Math.min(0.9, 0.86 + grime * 0.06));
        metal = 0.05;
      } else if (row === 0 && col === 2) {
        // skinMono: monochrome pale slate skin
        rgb = [
          cSkin[0] + noise * 0.9 + grime * 4,
          cSkin[1] + noise * 0.9 + grime * 4,
          cSkin[2] + noise * 0.9 + grime * 4,
        ];
        rough = 0.62;
        metal = 0.02;
      } else if (row === 0 && col === 3) {
        // darkFrame: weathered matte elastomer/anodized straps, cables, belts & boot chassis (0.78–0.86)
        const scuff = grime * 5 + noise * 0.6;
        rgb = [cDarkFrame[0] + scuff, cDarkFrame[1] + scuff, cDarkFrame[2] + scuff];
        rough = Math.max(0.78, Math.min(0.88, 0.82 + grime * 0.05));
        metal = 0.1;
      } else if (row === 1 && col === 0) {
        // titanium: scratched & oxidized titanium (metalness 0.78–0.86, roughness 0.36–0.50)
        const delta = streak + grime * 20 + scratchBright;
        rgb = [cTitanium[0] + delta, cTitanium[1] + delta, cTitanium[2] + delta];
        rough = Math.max(0.35, Math.min(0.52, 0.42 - scratchMask * 0.05 + grime * 0.1));
        metal = Math.max(0.75, Math.min(0.88, 0.82 - Math.max(0, -grime) * 0.07));
      } else if (row === 1 && col === 1) {
        // bronze: tarnished oxidized industrial bronze (metalness 0.76–0.84, roughness 0.38–0.51)
        const delta = streak * 0.8 + grime * 18 + scratchBright * 0.7;
        rgb = [cBronze[0] + delta, cBronze[1] + delta * 0.82, cBronze[2] + delta * 0.65];
        rough = Math.max(0.35, Math.min(0.52, 0.44 - scratchMask * 0.05 + grime * 0.09));
        metal = Math.max(0.75, Math.min(0.88, 0.79 - Math.max(0, -grime) * 0.06));
      } else if (row === 1 && col === 2) {
        // gunmetal: scratched/oxidized dark gunmetal (metalness 0.76–0.85, roughness 0.38–0.52)
        const delta = streak * 0.6 + grime * 14 + scratchBright * 0.6;
        rgb = [cGunmetal[0] + delta, cGunmetal[1] + delta, cGunmetal[2] + delta];
        rough = Math.max(0.35, Math.min(0.52, 0.45 - scratchMask * 0.05 + grime * 0.08));
        metal = Math.max(0.75, Math.min(0.88, 0.8 - Math.max(0, -grime) * 0.06));
      } else {
        // chalkTrim: weathered stenciled chalk seam (matte 0.78–0.84)
        const wear = grime * 10 + noise * 0.8;
        rgb = [cChalk[0] + wear, cChalk[1] + wear, cChalk[2] + wear];
        rough = 0.8;
        metal = 0.04;
      }

      surfBase[idx] = clampByte(rgb[0]);
      surfBase[idx + 1] = clampByte(rgb[1]);
      surfBase[idx + 2] = clampByte(rgb[2]);
      surfBase[idx + 3] = 255;

      surfMr[idx] = 255;
      surfMr[idx + 1] = clampByte(rough * 255);
      surfMr[idx + 2] = clampByte(metal * 255);
      surfMr[idx + 3] = 255;
    }
  }

  // 2) op_telemetry_atlas (restrained pinpoint Swiss telemetry + anti-glare ruggedized LCD)
  const telBase = Buffer.alloc(size * size * 4);
  const telMr = Buffer.alloc(size * size * 4);
  const telEm = Buffer.alloc(size * size * 4);

  const cCyan = hexBytes('#12A89C');
  const cCyanEm = hexBytes('#14C8BA');
  const cWhite = hexBytes('#D8DCE2');
  const cWhiteEm = hexBytes('#D4D8DF');
  const cLens = hexBytes('#050B0E');
  const cHoloSlate = hexBytes('#060B0E');

  for (let y = 0; y < size; y++) {
    const bottom = y >= half;
    const qy = y % half;
    for (let x = 0; x < size; x++) {
      const right = x >= half;
      const qx = x % half;
      const idx = (y * size + x) * 4;

      let base = cCyan;
      let em = [0, 0, 0];
      let rough = 0.32;
      let metal = 0.1;

      if (!right && !bottom) {
        // TL: Restrained pinpoint telemetry cyan diode
        base = cCyan;
        em = cCyanEm;
        rough = 0.32;
        metal = 0.12;
      } else if (right && !bottom) {
        // TR: Restrained pinpoint chalk white diode
        base = cWhite;
        em = cWhiteEm;
        rough = 0.3;
        metal = 0.08;
      } else if (!right && bottom) {
        // BL: Dark smoked-glass optic lens (no neon glow)
        base = cLens;
        const rim = qx < 14 || qy < 14 || qx > half - 14 || qy > half - 14;
        em = rim ? [6, 28, 28] : [2, 10, 12];
        rough = 0.1;
        metal = 0.34;
      } else {
        // BR: Ruggedized anti-glare telemetry LCD (dark slate, crisp dim hairlines, zero neon wash)
        base = cHoloSlate;
        rough = 0.38;
        metal = 0.18;
        const inPad = qx >= 10 && qx <= half - 10 && qy >= 10 && qy <= half - 10;
        const isBorder = inPad && (qx <= 12 || qx >= half - 12 || qy <= 12 || qy >= half - 12);
        const isHeaderBar = qy >= 18 && qy <= 24 && qx >= 18 && qx <= half - 26;
        const isHeaderDot = qy >= 18 && qy <= 24 && qx >= half - 22 && qx <= half - 18;
        const isGridLine = inPad && ((qx % 18 === 0 && qy > 30) || (qy % 16 === 0 && qy > 30));
        const isDataBar =
          (qy >= 38 && qy <= 43 && qx >= 20 && qx <= 86) ||
          (qy >= 54 && qy <= 59 && qx >= 20 && qx <= 104) ||
          (qy >= 70 && qy <= 75 && qx >= 20 && qx <= 68) ||
          (qy >= 86 && qy <= 91 && qx >= 20 && qx <= 94);

        if (isHeaderBar || isHeaderDot) {
          em = [130, 138, 144];
        } else if (isBorder || isDataBar) {
          em = [10, 88, 82];
        } else if (isGridLine) {
          em = [5, 34, 34];
        } else {
          em = [2, 8, 10];
        }
      }

      telBase[idx] = clampByte(base[0]);
      telBase[idx + 1] = clampByte(base[1]);
      telBase[idx + 2] = clampByte(base[2]);
      telBase[idx + 3] = 255;

      telMr[idx] = 255;
      telMr[idx + 1] = clampByte(rough * 255);
      telMr[idx + 2] = clampByte(metal * 255);
      telMr[idx + 3] = 255;

      telEm[idx] = clampByte(em[0]);
      telEm[idx + 1] = clampByte(em[1]);
      telEm[idx + 2] = clampByte(em[2]);
      telEm[idx + 3] = 255;
    }
  }

  const mkPng = (buf) =>
    sharp(buf, { raw: { width: size, height: size, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toBuffer();

  return {
    op_surface_atlas: {
      baseColorPng: await mkPng(surfBase),
      mrPng: await mkPng(surfMr),
    },
    op_telemetry_atlas: {
      baseColorPng: await mkPng(telBase),
      mrPng: await mkPng(telMr),
      emissivePng: await mkPng(telEm),
    },
  };
}

// ---------------------------------------------------------------------------
// Sculptural & Hard-Surface Geometry Helpers
// ---------------------------------------------------------------------------
function superPoint(c, s, a, b, n) {
  const e = 2 / n;
  return [a * Math.sign(c) * Math.abs(c) ** e, b * Math.sign(s) * Math.abs(s) ** e];
}

function mergeVerts(g, eps = 1e-6) {
  const P = g.attributes.position;
  const U = g.attributes.uv;
  const map = new Map();
  const remap = [];
  const pos = [];
  const uv = [];
  const k = 1 / eps;
  for (let i = 0; i < P.count; i++) {
    const key = `${Math.round(P.getX(i) * k)},${Math.round(P.getY(i) * k)},${Math.round(P.getZ(i) * k)}`;
    let id = map.get(key);
    if (id === undefined) {
      id = pos.length / 3;
      map.set(key, id);
      pos.push(P.getX(i), P.getY(i), P.getZ(i));
      uv.push(U ? U.getX(i) : 0.5, U ? U.getY(i) : 0.5);
    }
    remap.push(id);
  }
  const idx = [];
  const src = g.index;
  const n = src ? src.count : P.count;
  for (let i = 0; i < n; i += 3) {
    const a = remap[src ? src.getX(i) : i];
    const b = remap[src ? src.getX(i + 1) : i + 1];
    const c = remap[src ? src.getX(i + 2) : i + 2];
    if (a !== b && b !== c && a !== c) idx.push(a, b, c);
  }
  g.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx);
  return out;
}

function loft(from, to, rings, radial, front, caps = {}) {
  const axis = new THREE.Vector3().subVectors(to, from);
  const len = axis.length();
  axis.normalize();
  const fwd = front.clone().addScaledVector(axis, -front.dot(axis)).normalize();
  const side = new THREE.Vector3().crossVectors(axis, fwd).normalize();
  const pos = [];
  const uvs = [];
  const idx = [];
  const centre = new THREE.Vector3();
  const pt = new THREE.Vector3();

  for (const r of rings) {
    centre
      .copy(from)
      .addScaledVector(axis, r.t * len)
      .addScaledVector(fwd, r.front ?? 0)
      .addScaledVector(side, r.side ?? 0);
    for (let j = 0; j < radial; j++) {
      const ang = (j / radial) * Math.PI * 2;
      const [x, y] = superPoint(Math.cos(ang), Math.sin(ang), r.a, r.b, r.n ?? 2);
      pt.copy(centre).addScaledVector(side, x).addScaledVector(fwd, y);
      pos.push(pt.x, pt.y, pt.z);
      uvs.push(j / radial, r.t);
    }
  }
  const R = rings.length;
  for (let i = 0; i < R - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      const c = (i + 1) * radial + j;
      const d = (i + 1) * radial + ((j + 1) % radial);
      idx.push(a, c, b, b, c, d);
    }
  }
  const cap = (ringIdx, bulge, dirSign) => {
    const r = rings[ringIdx];
    centre
      .copy(from)
      .addScaledVector(axis, r.t * len + dirSign * bulge)
      .addScaledVector(fwd, r.front ?? 0)
      .addScaledVector(side, r.side ?? 0);
    const ci = pos.length / 3;
    pos.push(centre.x, centre.y, centre.z);
    uvs.push(0.5, r.t);
    for (let j = 0; j < radial; j++) {
      const a = ringIdx * radial + j;
      const b = ringIdx * radial + ((j + 1) % radial);
      if (dirSign > 0) idx.push(a, b, ci);
      else idx.push(b, a, ci);
    }
  };
  if (caps.start !== undefined) cap(0, caps.start, -1);
  if (caps.end !== undefined) cap(R - 1, caps.end, 1);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function roundBox(centre, half, roundness, seg = 4, q = new THREE.Quaternion()) {
  const g = new THREE.SphereGeometry(1, seg * 2, seg);
  const P = g.attributes.position;
  const e = 2 / Math.max(2, 2 + (1 - roundness) * 8);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i);
    const y = P.getY(i);
    const z = P.getZ(i);
    P.setXYZ(
      i,
      Math.sign(x) * Math.abs(x) ** e * half.x,
      Math.sign(y) * Math.abs(y) ** e * half.y,
      Math.sign(z) * Math.abs(z) ** e * half.z,
    );
  }
  g.deleteAttribute('normal');
  const merged = mergeVerts(g);
  merged.computeVertexNormals();
  merged.applyQuaternion(q);
  merged.translate(centre.x, centre.y, centre.z);
  return merged;
}

function boxGeo(centre, size, q = new THREE.Quaternion()) {
  const g = new THREE.BoxGeometry(size.x, size.y, size.z);
  g.applyQuaternion(q);
  g.translate(centre.x, centre.y, centre.z);
  return g;
}

function cylBetween(a, b, rTop, rBot, seg = 10) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(UPV, dir.normalize());
  const g = new THREE.CylinderGeometry(rTop, rBot, len, seg, 1);
  g.applyQuaternion(q);
  g.translate(mid.x, mid.y, mid.z);
  return g;
}

function wire(points, radius, radial = 5, tubularSegs = 10) {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, tubularSegs, radius, radial, false);
}

function ring(centre, axis, radius, tube, seg = 20, radial = 5) {
  const g = new THREE.TorusGeometry(radius, tube, radial, seg);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis.clone().normalize());
  g.applyQuaternion(q);
  g.translate(centre.x, centre.y, centre.z);
  return g;
}

function thickSheet(cols, rows, at, thick) {
  const P = [];
  const UV = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const v = r / rows;
      const pt = new THREE.Vector3();
      at(u, v, pt);
      P.push(pt);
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
      nrm.push(new THREE.Vector3().crossVectors(du, dv).normalize());
    }
  }
  const outerPos = [];
  const outerUv = [];
  const innerPos = [];
  const innerUv = [];
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    const n = nrm[i];
    const [u, v] = UV[i];
    outerPos.push(p.x, p.y, p.z);
    outerUv.push(u, v);
    innerPos.push(p.x - n.x * thick, p.y - n.y * thick, p.z - n.z * thick);
    innerUv.push(u, v);
  }
  const oIdx = [];
  const iIdx = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * W + c;
      const b = a + 1;
      const d = a + W;
      const e = d + 1;
      oIdx.push(a, b, d, b, e, d);
      iIdx.push(a, d, b, b, d, e);
    }
  }
  const loop = [];
  for (let c = 0; c <= cols; c++) loop.push(c);
  for (let r = 1; r <= rows; r++) loop.push(r * W + cols);
  for (let c = cols - 1; c >= 0; c--) loop.push(rows * W + c);
  for (let r = rows - 1; r >= 1; r--) loop.push(r * W);
  const base = outerPos.length / 3;
  for (const k of loop) {
    outerPos.push(innerPos[k * 3], innerPos[k * 3 + 1], innerPos[k * 3 + 2]);
    outerUv.push(innerUv[k * 2], innerUv[k * 2 + 1]);
  }
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i];
    const b = loop[(i + 1) % loop.length];
    const ai = base + i;
    const bi = base + ((i + 1) % loop.length);
    oIdx.push(a, ai, b, b, ai, bi);
  }

  const outer = new THREE.BufferGeometry();
  outer.setAttribute('position', new THREE.Float32BufferAttribute(outerPos, 3));
  outer.setAttribute('uv', new THREE.Float32BufferAttribute(outerUv, 2));
  outer.setIndex(oIdx);
  outer.computeVertexNormals();

  const inner = new THREE.BufferGeometry();
  inner.setAttribute('position', new THREE.Float32BufferAttribute(innerPos, 3));
  inner.setAttribute('uv', new THREE.Float32BufferAttribute(innerUv, 2));
  inner.setIndex(iIdx);
  inner.computeVertexNormals();

  return { outer, inner };
}

// ---------------------------------------------------------------------------
// Operator Collector & Scene Builder
// ---------------------------------------------------------------------------
class OperatorForge {
  constructor(id) {
    this.id = id;
    /** @type {Map<string, { part: string, mat: string, geos: THREE.BufferGeometry[] }>} */
    this.buckets = new Map();
  }

  add(part, subMatKey, rawGeo) {
    const spec = SUB_MATERIALS[subMatKey];
    if (!spec) throw new Error(`Unknown sub-material key: ${subMatKey}`);

    const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
    if (g !== rawGeo) rawGeo.dispose();
    if (!g.attributes.normal) g.computeVertexNormals();

    const posCount = g.attributes.position.count;
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posCount * 2).fill(0.5), 2));
    }

    const [u0, v0, u1, v1] = spec.uvBox;
    const uvAttr = g.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      const u = Math.min(1, Math.max(0, uvAttr.getX(i)));
      const v = Math.min(1, Math.max(0, uvAttr.getY(i)));
      uvAttr.setXY(i, u0 + u * (u1 - u0), v0 + v * (v1 - v0));
    }

    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') {
        g.deleteAttribute(name);
      }
    }

    const bucketKey = `${part}::${spec.mat}`;
    let bucket = this.buckets.get(bucketKey);
    if (!bucket) {
      bucket = { part, mat: spec.mat, geos: [] };
      this.buckets.set(bucketKey, bucket);
    }
    bucket.geos.push(g);
    return this;
  }

  groundZero() {
    const box = new THREE.Box3();
    for (const bucket of this.buckets.values()) {
      for (const g of bucket.geos) {
        g.computeBoundingBox();
        if (g.boundingBox) box.union(g.boundingBox);
      }
    }
    if (box.isEmpty()) return;
    const dy = -box.min.y;
    if (Math.abs(dy) > 1e-7) {
      for (const bucket of this.buckets.values()) {
        for (const g of bucket.geos) g.translate(0, dy, 0);
      }
    }
  }

  buildScene() {
    const scene = new THREE.Scene();
    scene.name = this.id;
    const root = new THREE.Group();
    root.name = this.id;
    scene.add(root);

    const matDefs = {
      op_surface_atlas: new THREE.MeshStandardMaterial({
        name: 'op_surface_atlas',
        color: 0xffffff,
        roughness: 1.0,
        metalness: 1.0,
      }),
      op_telemetry_atlas: new THREE.MeshStandardMaterial({
        name: 'op_telemetry_atlas',
        color: 0xffffff,
        roughness: 1.0,
        metalness: 1.0,
        emissive: 0xffffff,
        emissiveIntensity: 0.95,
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

    return { scene, totalTris, matCount: Object.keys(matDefs).length };
  }
}

// ---------------------------------------------------------------------------
// Shared Anatomical Shaved-Head Technician Base (~1.72m, +Y up, +Z front)
// ---------------------------------------------------------------------------
function addShavedHead(f, headCenter, pitch = 0) {
  const rotHead = (v) =>
    v
      .clone()
      .applyAxisAngle(V(1, 0, 0), pitch)
      .add(headCenter);
  const headQ = Q(pitch, 0, 0);
  const headFwd = V(0, -Math.sin(pitch), Math.cos(pitch)).normalize();

  // Neck rising cleanly into the cranial base
  f.add(
    'head_neck',
    'skinMono',
    loft(
      rotHead(V(0, -0.165, -0.008)),
      rotHead(V(0, -0.055, -0.002)),
      [
        { t: 0, a: 0.054, b: 0.054 },
        { t: 0.5, a: 0.049, b: 0.049 },
        { t: 1, a: 0.046, b: 0.05 },
      ],
      10,
      headFwd,
    ),
  );

  // Shaved skull + jawline sculpted via clean superellipse loft
  f.add(
    'head_skull',
    'skinMono',
    loft(
      rotHead(V(0, -0.092, 0.012)),
      rotHead(V(0, 0.128, -0.006)),
      [
        { t: 0.0, a: 0.024, b: 0.026, front: 0.032 },
        { t: 0.18, a: 0.056, b: 0.068, front: 0.018, n: 2.3 },
        { t: 0.42, a: 0.072, b: 0.088, front: 0.008, n: 2.2 },
        { t: 0.65, a: 0.078, b: 0.096, front: 0.002, n: 2.1 },
        { t: 0.85, a: 0.07, b: 0.088, front: -0.004, n: 2.0 },
        { t: 1.0, a: 0.04, b: 0.048, front: -0.006, n: 2.0 },
      ],
      14,
      headFwd,
      { start: 0.008, end: 0.016 },
    ),
  );

  // Subtle brow ridge & crisp nose bridge for monochrome chiaroscuro relief
  f.add(
    'head_features',
    'skinMono',
    roundBox(rotHead(V(0, 0.026, 0.09)), V(0.044, 0.01, 0.016), 0.6, 2, headQ),
  );
  f.add(
    'head_features',
    'skinMono',
    roundBox(rotHead(V(0, -0.002, 0.098)), V(0.011, 0.024, 0.016), 0.55, 2, Q(pitch - 0.25, 0, 0)),
  );

  // Ears + subtle cybernetic left-temple telemetry port (100% pure sci-fi)
  for (const s of [-1, 1]) {
    f.add(
      'head_ears',
      'skinMono',
      roundBox(rotHead(V(s * 0.078, 0.004, -0.006)), V(0.011, 0.026, 0.014), 0.7, 2, headQ),
    );
  }
  f.add(
    'head_cyber_port',
    'titanium',
    boxGeo(rotHead(V(-0.079, 0.036, 0.012)), V(0.008, 0.014, 0.024), headQ),
  );
  f.add('head_cyber_led', 'emCyan', boxGeo(rotHead(V(-0.083, 0.036, 0.016)), V(0.004, 0.005, 0.008), headQ));

  return { rotHead, headQ, headFwd, pitch };
}

function addGlasses(f, headCtx, style = 'thick') {
  const { rotHead, headQ, pitch } = headCtx;
  const frameThick = style === 'thick' ? 0.0055 : 0.0032;
  const lensW = style === 'thick' ? 0.026 : 0.024;
  const lensH = style === 'thick' ? 0.016 : 0.013;

  // Nose bridge
  f.add('glasses_frame', 'darkFrame', boxGeo(rotHead(V(0, 0.02, 0.106)), V(0.016, frameThick, 0.006), headQ));

  for (const s of [-1, 1]) {
    const cx = s * 0.028;
    // Top, bottom, inner, outer rim bars
    f.add(
      'glasses_frame',
      'darkFrame',
      boxGeo(rotHead(V(cx, 0.02 + lensH, 0.104)), V(lensW * 2 + frameThick, frameThick, 0.007), headQ),
    );
    f.add(
      'glasses_frame',
      'darkFrame',
      boxGeo(rotHead(V(cx, 0.02 - lensH, 0.104)), V(lensW * 2 + frameThick, frameThick, 0.007), headQ),
    );
    f.add(
      'glasses_frame',
      'darkFrame',
      boxGeo(rotHead(V(cx - s * lensW, 0.02, 0.104)), V(frameThick, lensH * 2, 0.007), headQ),
    );
    f.add(
      'glasses_frame',
      'darkFrame',
      boxGeo(rotHead(V(cx + s * lensW, 0.02, 0.104)), V(frameThick, lensH * 2, 0.007), headQ),
    );

    // Temple arm back to ear
    f.add(
      'glasses_frame',
      'darkFrame',
      boxGeo(rotHead(V(s * 0.068, 0.022, 0.048)), V(0.004, frameThick * 0.9, 0.115), Q(pitch, s * 0.08, 0)),
    );

    // Glossy dark optic lens
    f.add(
      'glasses_lens',
      'opticLens',
      boxGeo(rotHead(V(cx, 0.02, 0.102)), V(lensW * 1.85, lensH * 1.85, 0.003), headQ),
    );
  }
}

function addTelemetryBadge(f, part, pos, q = new THREE.Quaternion(), scale = 1.0) {
  const local = (dx, dy, dz) =>
    V(dx * scale, dy * scale, dz * scale)
      .applyQuaternion(q)
      .add(pos);
  f.add(`${part}_bezel`, 'gunmetal', boxGeo(pos, V(0.044 * scale, 0.022 * scale, 0.008 * scale), q));
  f.add(
    `${part}_cyan`,
    'emCyan',
    boxGeo(local(-0.011, 0, 0.004), V(0.014 * scale, 0.008 * scale, 0.004 * scale), q),
  );
  f.add(
    `${part}_white`,
    'emWhite',
    boxGeo(local(0.01, 0.003, 0.004), V(0.012 * scale, 0.004 * scale, 0.004 * scale), q),
  );
  f.add(
    `${part}_white`,
    'emWhite',
    boxGeo(local(0.01, -0.004, 0.004), V(0.008 * scale, 0.004 * scale, 0.004 * scale), q),
  );
}

function addTorsoAndLegs(f, opts) {
  const {
    shoulderW = 0.178,
    chestD = 0.116,
    waistW = 0.132,
    hipW = 0.148,
    smockLen = 0.68,
    stanceX = 0.102,
    coatMat = 'smockBlack',
    bootMetal = 'titanium',
  } = opts;

  // Architectural matte-black smock torso (y = 0.80 .. 1.47)
  f.add(
    'torso_smock',
    coatMat,
    loft(
      V(0, 0.81, 0),
      V(0, 1.465, 0),
      [
        { t: 0.0, a: hipW * 0.96, b: 0.102, n: 2.3 },
        { t: 0.18, a: hipW, b: 0.108, n: 2.4 },
        { t: 0.36, a: waistW, b: 0.096, n: 2.5, front: 0.004 },
        { t: 0.62, a: shoulderW * 0.88, b: chestD, n: 2.7, front: 0.014 },
        { t: 0.82, a: shoulderW, b: chestD * 0.96, n: 2.8, front: 0.01 },
        { t: 0.94, a: shoulderW * 0.72, b: 0.088, n: 2.4, front: 0.003 },
        { t: 1.0, a: 0.072, b: 0.068, n: 2.1 },
      ],
      14,
      FWD,
      { start: 0.016, end: 0.006 },
    ),
  );

  // Tailored smock lower skirt / tunic hem (if smockLen > 0)
  if (smockLen > 0) {
    f.add(
      'smock_hem',
      coatMat,
      loft(
        V(0, 0.98 - smockLen * 0.35, 0),
        V(0, 1.0, 0),
        [
          { t: 0.0, a: hipW + 0.036, b: 0.132, n: 2.5, front: -0.008 },
          { t: 0.55, a: hipW + 0.02, b: 0.122, n: 2.5 },
          { t: 1.0, a: hipW, b: 0.112, n: 2.5 },
        ],
        14,
        FWD,
      ),
    );
  }

  // Trousers & technical boots (minY = 0.000)
  for (const s of [-1, 1]) {
    const hip = V(s * stanceX * 0.88, 0.86, 0.0);
    const knee = V(s * stanceX, 0.48, 0.014);
    const ankle = V(s * (stanceX + 0.006), 0.105, -0.012);
    const footYaw = s * 0.08;
    const bootQ = Q(0, footYaw, 0);
    const rotFoot = (dx, y, dz) => {
      const p = V(dx, 0, dz).applyAxisAngle(UPV, footYaw);
      return V(ankle.x + p.x, y, ankle.z + p.z);
    };

    // Thighs & shins
    f.add(
      'legs_trousers',
      'undersuit',
      loft(
        hip,
        knee,
        [
          { t: 0, a: 0.08, b: 0.084, n: 2.2 },
          { t: 0.5, a: 0.068, b: 0.072, n: 2.2 },
          { t: 1.0, a: 0.054, b: 0.056, n: 2.2 },
        ],
        10,
        FWD,
        { start: 0.01 },
      ),
    );
    f.add(
      'legs_trousers',
      'undersuit',
      loft(
        knee.clone().add(V(0, 0.015, 0)),
        ankle.clone().add(V(0, 0.04, 0)),
        [
          { t: 0, a: 0.055, b: 0.058, n: 2.3 },
          { t: 0.45, a: 0.05, b: 0.054, n: 2.3 },
          { t: 1.0, a: 0.04, b: 0.043, n: 2.3 },
        ],
        10,
        FWD,
      ),
    );

    // Subtle knee reinforcement seam
    f.add(
      'legs_knee',
      'darkFrame',
      roundBox(knee.clone().add(V(0, 0, 0.044)), V(0.036, 0.028, 0.014), 0.5, 2),
    );

    // Technical boot shaft, toe cap & flat lugged sole
    f.add(
      'boots_chassis',
      'darkFrame',
      loft(
        V(ankle.x, 0.055, ankle.z),
        V(ankle.x, 0.19, ankle.z),
        [
          { t: 0, a: 0.048, b: 0.054, n: 2.5 },
          { t: 1, a: 0.043, b: 0.047, n: 2.5 },
        ],
        10,
        FWD,
      ),
    );
    f.add(
      'boots_chassis',
      'darkFrame',
      roundBox(rotFoot(0, 0.046, 0.048), V(0.044, 0.036, 0.106), 0.55, 3, bootQ),
    );
    f.add('boots_sole', 'gunmetal', boxGeo(rotFoot(0, 0.01, 0.048), V(0.094, 0.02, 0.232), bootQ));
    f.add('boots_clasp', bootMetal, boxGeo(rotFoot(0, 0.13, 0.046), V(0.048, 0.016, 0.016), bootQ));
  }
}

function addArticulatedArm(
  f,
  sideSign,
  shoulder,
  elbow,
  wrist,
  sleeveMat = 'smockBlack',
  cuffMat = 'gunmetal',
) {
  const upperAxis = elbow.clone().sub(shoulder).normalize();
  const foreAxis = wrist.clone().sub(elbow).normalize();

  f.add(
    'arms_upper',
    sleeveMat,
    loft(
      shoulder.clone().addScaledVector(upperAxis, -0.02),
      elbow.clone().addScaledVector(upperAxis, 0.015),
      [
        { t: 0, a: 0.05, b: 0.052, n: 2.2 },
        { t: 0.5, a: 0.046, b: 0.048, n: 2.2 },
        { t: 1.0, a: 0.04, b: 0.04, n: 2.2 },
      ],
      10,
      FWD,
      { start: 0.015, end: 0.01 },
    ),
  );

  f.add(
    'arms_fore',
    sleeveMat,
    loft(
      elbow.clone().addScaledVector(foreAxis, -0.01),
      wrist,
      [
        { t: 0, a: 0.04, b: 0.04, n: 2.2 },
        { t: 0.5, a: 0.036, b: 0.036, n: 2.2 },
        { t: 1.0, a: 0.029, b: 0.028, n: 2.2 },
      ],
      10,
      FWD,
      { start: 0.01, end: 0.008 },
    ),
  );

  // Wrist cuff + monochrome hand
  f.add(
    'arms_cuff',
    cuffMat,
    ring(wrist.clone().addScaledVector(foreAxis, -0.014), foreAxis, 0.031, 0.006, 12, 4),
  );
  const handPos = wrist.clone().addScaledVector(foreAxis, 0.042);
  const handQ = new THREE.Quaternion().setFromUnitVectors(UPV, foreAxis);
  f.add('hands_mono', 'skinMono', roundBox(handPos, V(0.022, 0.038, 0.03), 0.55, 2, handQ));
  f.add(
    'hands_mono',
    'skinMono',
    roundBox(handPos.clone().add(V(-sideSign * 0.012, 0.01, 0.02)), V(0.01, 0.018, 0.012), 0.6, 2, handQ),
  );

  return { handPos, handQ, foreAxis };
}

function addHoloSlate(f, part, centre, q, width, height, frameMat = 'gunmetal') {
  const local = (dx, dy, dz) => V(dx, dy, dz).applyQuaternion(q).add(centre);
  // Beveled slate chassis
  f.add(`${part}_frame`, frameMat, boxGeo(centre, V(width, height, 0.012), q));
  // Side grip rails
  f.add(`${part}_rails`, 'titanium', boxGeo(local(-width * 0.52, 0, 0), V(0.01, height * 0.86, 0.016), q));
  f.add(`${part}_rails`, 'titanium', boxGeo(local(width * 0.52, 0, 0), V(0.01, height * 0.86, 0.016), q));
  // Top-right pinpoint white status pip + cyan beacon diode
  f.add(
    `${part}_led_w`,
    'emWhite',
    boxGeo(local(-width * 0.25, height * 0.45, 0.007), V(0.014, 0.005, 0.004), q),
  );
  f.add(
    `${part}_led_c`,
    'emCyan',
    boxGeo(local(width * 0.36, height * 0.45, 0.007), V(0.008, 0.005, 0.004), q),
  );
  // Ruggedized anti-glare telemetry LCD screen
  f.add(
    `${part}_screen`,
    'holoDisplay',
    boxGeo(local(0, -0.008, 0.007), V(width * 0.84, height * 0.76, 0.003), q),
  );
}

// ---------------------------------------------------------------------------
// 1. Quartermaster-09 (`op_quartermaster.glb`)
//    Heavy industrial harness, twin cargo holo-clipboards, bronze collar
// ---------------------------------------------------------------------------
function buildQuartermaster() {
  const f = new OperatorForge('op_quartermaster');

  addTorsoAndLegs(f, {
    shoulderW: 0.194,
    chestD: 0.124,
    waistW: 0.142,
    hipW: 0.156,
    smockLen: 0.56,
    stanceX: 0.108,
    coatMat: 'smockBlack',
    bootMetal: 'bronze',
  });

  const headCtx = addShavedHead(f, V(0, 1.59, 0.012), 0.04);
  addGlasses(f, headCtx, 'thick');

  // Signature Bronze Collar (heavy architectural neck ring + sternum latch)
  f.add(
    'bronze_collar',
    'bronze',
    loft(
      V(0, 1.425, 0),
      V(0, 1.495, 0.004),
      [
        { t: 0, a: 0.118, b: 0.104, n: 2.6 },
        { t: 0.55, a: 0.108, b: 0.096, n: 2.6 },
        { t: 1.0, a: 0.094, b: 0.088, n: 2.5 },
      ],
      14,
      FWD,
      { start: 0.004, end: 0.005 },
    ),
  );
  f.add('bronze_collar_clasp', 'titanium', boxGeo(V(0, 1.456, 0.096), V(0.046, 0.026, 0.016)));
  f.add('bronze_collar_led', 'emCyan', boxGeo(V(0, 1.456, 0.105), V(0.008, 0.005, 0.004)));
  for (const s of [-1, 1]) {
    f.add(
      'bronze_collar_rivets',
      'titanium',
      boxGeo(V(s * 0.088, 1.462, 0.042), V(0.014, 0.018, 0.014), Q(0, s * 0.45, 0)),
    );
    f.add(
      'bronze_collar_rivets',
      'titanium',
      boxGeo(V(s * 0.072, 1.462, -0.068), V(0.014, 0.018, 0.014), Q(0, -s * 0.55, 0)),
    );
  }

  // Heavy Industrial Harness (crossed shoulder straps, utility belt, cargo pouches, dorsal pack)
  for (const s of [-1, 1]) {
    f.add(
      'harness_straps',
      'darkFrame',
      wire([V(s * 0.085, 1.43, 0.085), V(s * 0.092, 1.28, 0.128), V(s * 0.082, 1.03, 0.114)], 0.016, 4, 6),
    );
    f.add(
      'harness_straps',
      'darkFrame',
      wire([V(s * 0.085, 1.43, 0.085), V(s * 0.11, 1.42, -0.095), V(s * 0.092, 1.04, -0.108)], 0.016, 4, 6),
    );
    // Chest bronze D-rings + shoulder harness buckles
    f.add('harness_bronze', 'bronze', boxGeo(V(s * 0.092, 1.32, 0.132), V(0.036, 0.026, 0.014)));
    f.add(
      'harness_titanium',
      'titanium',
      boxGeo(V(s * 0.105, 1.41, 0.045), V(0.034, 0.016, 0.038), Q(0.2, 0, -s * 0.25)),
    );

    // Heavy hip cargo pouches
    f.add('cargo_pouches', 'smockBlack', roundBox(V(s * 0.165, 0.96, 0.02), V(0.034, 0.056, 0.054), 0.45, 3));
    f.add('cargo_pouches_latch', 'bronze', boxGeo(V(s * 0.194, 0.98, 0.025), V(0.012, 0.02, 0.034)));
  }

  // Heavy industrial waist belt + central chest cross-harness buckle
  f.add('harness_belt', 'darkFrame', boxGeo(V(0, 1.02, 0), V(0.31, 0.052, 0.228)));
  f.add('harness_bronze', 'bronze', boxGeo(V(0, 1.02, 0.116), V(0.068, 0.042, 0.018)));
  f.add('harness_chest_bar', 'gunmetal', boxGeo(V(0, 1.24, 0.128), V(0.18, 0.028, 0.016)));

  // Dorsal industrial inventory pack
  f.add('dorsal_pack', 'gunmetal', roundBox(V(0, 1.24, -0.165), V(0.115, 0.15, 0.062), 0.4, 3));
  f.add('dorsal_pack_ribs', 'titanium', boxGeo(V(-0.07, 1.24, -0.225), V(0.022, 0.24, 0.018)));
  f.add('dorsal_pack_ribs', 'titanium', boxGeo(V(0.07, 1.24, -0.225), V(0.022, 0.24, 0.018)));
  addTelemetryBadge(f, 'dorsal_badge', V(0, 1.32, -0.226), Q(0, Math.PI, 0), 1.15);

  // Chest pinpoint cyan/white telemetry badge
  addTelemetryBadge(f, 'chest_badge', V(0.092, 1.36, 0.132), Q(-0.14, 0.18, 0), 1.0);

  // Posed arms holding Twin Cargo Holo-Clipboards
  const armL = addArticulatedArm(
    f,
    1,
    V(0.194, 1.38, 0.0),
    V(0.285, 1.14, 0.05),
    V(0.23, 1.12, 0.25),
    'smockBlack',
    'bronze',
  );
  const armR = addArticulatedArm(
    f,
    -1,
    V(-0.194, 1.38, 0.0),
    V(-0.275, 1.14, 0.02),
    V(-0.24, 1.05, 0.21),
    'smockBlack',
    'bronze',
  );

  // Twin Cargo Holo-Clipboards (left: horizontal manifest slate; right: portrait requisition slate)
  addHoloSlate(
    f,
    'clipboard_left',
    armL.handPos.clone().add(V(-0.01, 0.045, 0.06)),
    Q(-0.78, -0.18, 0.1),
    0.21,
    0.15,
  );
  addHoloSlate(
    f,
    'clipboard_right',
    armR.handPos.clone().add(V(0.01, 0.035, 0.07)),
    Q(-0.62, 0.28, -0.12),
    0.15,
    0.21,
  );

  f.groundZero();
  return f;
}

// ---------------------------------------------------------------------------
// 2. Optics Lab Technician (`op_optics_tech.glb`)
//    Articulated magnifying optic visor goggles, dorsal cable harness, cyan calibration probe
// ---------------------------------------------------------------------------
function buildOpticsTech() {
  const f = new OperatorForge('op_optics_tech');

  addTorsoAndLegs(f, {
    shoulderW: 0.172,
    chestD: 0.112,
    waistW: 0.126,
    hipW: 0.142,
    smockLen: 0.65,
    stanceX: 0.098,
    coatMat: 'smockBlack',
    bootMetal: 'titanium',
  });

  // Focused slight forward head pitch (ref-15 hunched over work)
  const headCtx = addShavedHead(f, V(0, 1.585, 0.026), 0.13);
  const { rotHead, headQ, headFwd } = headCtx;

  // Tailored asymmetric lab smock placket + utility collar
  f.add(
    'lab_collar',
    'smockBlack',
    loft(
      V(0, 1.43, 0.005),
      V(0, 1.49, 0.014),
      [
        { t: 0, a: 0.096, b: 0.088, n: 2.4 },
        { t: 1, a: 0.082, b: 0.078, n: 2.3 },
      ],
      12,
      FWD,
    ),
  );
  f.add('smock_seam_chalk', 'chalkTrim', boxGeo(V(0.035, 1.24, 0.118), V(0.008, 0.36, 0.008), Q(0, 0, 0.12)));

  // Articulated Magnifying Optic Visor Goggles (cranial strap hugging elliptical skull + hinged brow bar + twin stepped magnifying loupes)
  f.add(
    'visor_strap',
    'darkFrame',
    loft(
      rotHead(V(0, 0.016, 0.002)),
      rotHead(V(0, 0.042, 0.002)),
      [
        { t: 0, a: 0.083, b: 0.101, n: 2.1 },
        { t: 1, a: 0.082, b: 0.1, n: 2.1 },
      ],
      16,
      headFwd,
    ),
  );
  // Brow visor bridge bar
  f.add('visor_brow', 'darkFrame', boxGeo(rotHead(V(0, 0.028, 0.104)), V(0.146, 0.03, 0.024), headQ));
  f.add('visor_brow_top', 'titanium', boxGeo(rotHead(V(0, 0.044, 0.102)), V(0.138, 0.008, 0.022), headQ));

  // Side articulated hinge arms connecting strap to visor brow
  for (const s of [-1, 1]) {
    f.add(
      'visor_hinges',
      'titanium',
      boxGeo(rotHead(V(s * 0.086, 0.028, 0.056)), V(0.012, 0.02, 0.092), headQ),
    );
    f.add(
      'visor_pivots',
      'bronze',
      boxGeo(rotHead(V(s * 0.093, 0.028, 0.014)), V(0.008, 0.018, 0.018), headQ),
    );
    f.add(
      'visor_pivots',
      'bronze',
      boxGeo(rotHead(V(s * 0.084, 0.028, 0.102)), V(0.01, 0.016, 0.016), headQ),
    );

    // Twin protruding stepped magnifying optic barrels
    const eyeA = rotHead(V(s * 0.029, 0.022, 0.098));
    const eyeB = rotHead(V(s * 0.029, 0.016, 0.138));
    const eyeC = rotHead(V(s * 0.029, 0.014, 0.146));
    f.add('visor_loupes', 'gunmetal', cylBetween(eyeA, eyeB, 0.019, 0.022, 10));
    f.add('visor_rings', 'titanium', cylBetween(eyeB.clone().lerp(eyeA, 0.35), eyeB, 0.021, 0.021, 10));
    f.add('visor_lenses', 'opticLens', cylBetween(eyeB, eyeC, 0.016, 0.017, 10));
  }
  // Right-temple pinpoint optical alignment diode + white telemetry pip
  f.add('visor_led_c', 'emCyan', boxGeo(rotHead(V(-0.076, 0.036, 0.112)), V(0.005, 0.005, 0.008), headQ));
  f.add('visor_led_w', 'emWhite', boxGeo(rotHead(V(0.076, 0.036, 0.112)), V(0.005, 0.005, 0.008), headQ));

  // Dorsal Cable Harness (telemetry manifold pack + 4 looping patch cables)
  f.add('dorsal_manifold', 'gunmetal', roundBox(V(0, 1.25, -0.155), V(0.096, 0.135, 0.048), 0.45, 3));
  f.add('dorsal_manifold_cap', 'titanium', boxGeo(V(0, 1.37, -0.16), V(0.16, 0.024, 0.042)));
  addTelemetryBadge(f, 'dorsal_badge', V(0, 1.26, -0.205), Q(0, Math.PI, 0), 1.0);

  // 4 looping modular patch cables (ref-15)
  const cableRoutes = [
    [V(-0.06, 1.38, -0.16), V(-0.11, 1.46, -0.04), V(-0.09, 1.36, 0.11), V(-0.05, 1.24, 0.125)],
    [V(0.06, 1.38, -0.16), V(0.11, 1.45, -0.03), V(0.09, 1.34, 0.11), V(0.05, 1.24, 0.125)],
    [V(-0.07, 1.15, -0.16), V(-0.16, 1.06, -0.08), V(-0.15, 1.04, 0.06), V(-0.08, 1.12, 0.115)],
    [V(-0.04, 1.2, -0.17), V(-0.22, 1.12, -0.1), V(-0.29, 1.12, 0.05), V(-0.25, 1.18, 0.22)],
  ];
  for (const pts of cableRoutes) {
    f.add('dorsal_cables', 'darkFrame', wire(pts, 0.0085, 4, 12));
  }

  // Chest optical junction box & pinpoint telemetry badge
  f.add('chest_junction', 'gunmetal', boxGeo(V(0, 1.22, 0.122), V(0.13, 0.062, 0.024)));
  addTelemetryBadge(f, 'chest_badge', V(-0.025, 1.22, 0.136), new THREE.Quaternion(), 1.0);

  // Arms: Left hand braced near chest rig; Right hand extended holding Cyan Calibration Probe
  addArticulatedArm(
    f,
    1,
    V(0.172, 1.38, 0.0),
    V(0.245, 1.14, 0.02),
    V(0.15, 1.12, 0.16),
    'smockBlack',
    'titanium',
  );
  const armR = addArticulatedArm(
    f,
    -1,
    V(-0.172, 1.38, 0.0),
    V(-0.245, 1.14, 0.05),
    V(-0.22, 1.21, 0.26),
    'smockBlack',
    'titanium',
  );

  // Calibration Probe (machined gunmetal handle + titanium shroud + restrained pinpoint cyan emitter tip)
  const probeBase = armR.handPos.clone().add(V(0, -0.015, -0.04));
  const probeMid = armR.handPos.clone().add(V(0.02, 0.08, 0.12));
  const probeCollar = armR.handPos.clone().add(V(0.03, 0.13, 0.19));
  const probeShroud = armR.handPos.clone().add(V(0.04, 0.18, 0.265));
  const probeTip = armR.handPos.clone().add(V(0.042, 0.19, 0.28));
  f.add('probe_body', 'gunmetal', cylBetween(probeBase, probeMid, 0.016, 0.018, 8));
  f.add('probe_collar', 'titanium', cylBetween(probeMid, probeCollar, 0.024, 0.018, 8));
  f.add('probe_shroud', 'gunmetal', cylBetween(probeCollar, probeShroud, 0.007, 0.014, 8));
  f.add('probe_emitter_c', 'emCyan', cylBetween(probeShroud, probeTip, 0.004, 0.006, 8));
  // Pinpoint white telemetry diode seated cleanly along top of probe housing
  const probeDir = probeTip.clone().sub(probeBase).normalize();
  const probeQ = new THREE.Quaternion().setFromUnitVectors(UPV, probeDir);
  const probeNormal = V(0, 1, -0.5).normalize().applyQuaternion(probeQ).multiplyScalar(0.017);
  f.add(
    'probe_led_w',
    'emWhite',
    boxGeo(probeBase.clone().lerp(probeMid, 0.55).add(probeNormal), V(0.005, 0.012, 0.005), probeQ),
  );

  f.groundZero();
  return f;
}

// ---------------------------------------------------------------------------
// 3. Telemetry Archivist (`op_telemetry_archivist.glb`)
//    Sleek high-collar matte-black coat, thin-frame glasses, hovering data tablet
// ---------------------------------------------------------------------------
function buildTelemetryArchivist() {
  const f = new OperatorForge('op_telemetry_archivist');

  addTorsoAndLegs(f, {
    shoulderW: 0.176,
    chestD: 0.11,
    waistW: 0.122,
    hipW: 0.142,
    smockLen: 0,
    stanceX: 0.094,
    coatMat: 'smockBlack',
    bootMetal: 'titanium',
  });

  const headCtx = addShavedHead(f, V(0, 1.605, 0.01), -0.02);
  addGlasses(f, headCtx, 'thin');

  // Sleek High-Collar Matte-Black Architectural Coat (tall standing collar + slim waist belt + split mid-calf coat-tails)
  f.add(
    'high_collar_outer',
    'smockBlack',
    loft(
      V(0, 1.43, -0.006),
      V(0, 1.565, -0.004),
      [
        { t: 0.0, a: 0.114, b: 0.104, n: 2.5 },
        { t: 0.55, a: 0.106, b: 0.098, n: 2.5 },
        { t: 1.0, a: 0.102, b: 0.094, n: 2.5 },
      ],
      14,
      FWD,
      { end: 0.004 },
    ),
  );
  // Crisp front lapel opening & slim waist belt
  for (const s of [-1, 1]) {
    f.add(
      'coat_lapels',
      'smockBlack',
      boxGeo(V(s * 0.056, 1.32, 0.116), V(0.048, 0.28, 0.016), Q(-0.08, s * 0.22, -s * 0.14)),
    );
    f.add('coat_trim', 'titanium', boxGeo(V(s * 0.095, 1.49, 0.045), V(0.008, 0.036, 0.008)));
  }
  f.add('coat_belt', 'darkFrame', boxGeo(V(0, 1.02, 0), V(0.278, 0.036, 0.205)));
  f.add('coat_belt_clasp', 'titanium', boxGeo(V(0, 1.02, 0.106), V(0.038, 0.024, 0.01)));

  // Tailored split matte-black coat-tails down to mid-calf (y = 1.02 -> 0.34, tucked cleanly at belt seam)
  const coatPoint = (side, u, v, out) => {
    const x = side === 'l' ? 1 : -1;
    const th = 0.18 + (1.36 - 0.18) * u;
    const rx = 0.136 + 0.072 * v;
    const rz = 0.102 + 0.068 * v;
    const hemLen = 0.7 - 0.14 * u;
    const y = 1.02 - hemLen * v;
    const zBack = -0.048 * v * v;
    return out.set(x * rx * Math.sin(th), y, -rz * Math.cos(th) + zBack);
  };
  for (const side of ['l', 'r']) {
    const sheet = thickSheet(6, 8, (u, v, out) => coatPoint(side, side === 'l' ? u : 1 - u, v, out), 0.01);
    f.add('coat_tails_outer', 'smockBlack', sheet.outer);
    f.add('coat_tails_inner', 'undersuit', sheet.inner);
    const s = side === 'l' ? 1 : -1;
    f.add(
      'coat_seam_piping',
      'titanium',
      boxGeo(V(s * 0.158, 0.78, 0.005), V(0.006, 0.38, 0.008), Q(0, 0, s * -0.08)),
    );
  }

  // Pinpoint telemetry badges (chest archive bar + rear dorsal telemetry spine)
  addTelemetryBadge(f, 'chest_badge', V(0.075, 1.32, 0.118), Q(-0.1, 0.18, 0), 0.95);
  f.add('dorsal_spine_bar', 'gunmetal', boxGeo(V(0, 1.28, -0.122), V(0.028, 0.22, 0.014)));
  f.add('dorsal_spine_c', 'emCyan', boxGeo(V(0, 1.34, -0.13), V(0.007, 0.01, 0.004)));
  f.add('dorsal_spine_w', 'emWhite', boxGeo(V(0, 1.26, -0.13), V(0.007, 0.008, 0.004)));

  // Poised archival arms: left forearm raised beneath Hovering Data Tablet; right arm poised at side
  const armL = addArticulatedArm(
    f,
    1,
    V(0.176, 1.38, 0.0),
    V(0.245, 1.13, 0.04),
    V(0.14, 1.16, 0.23),
    'smockBlack',
    'titanium',
  );
  addArticulatedArm(
    f,
    -1,
    V(-0.176, 1.38, 0.0),
    V(-0.235, 1.12, -0.02),
    V(-0.225, 0.88, 0.02),
    'smockBlack',
    'titanium',
  );

  // Left wrist stabilizer housing + pinpoint emitter diode
  f.add(
    'wrist_emitter_housing',
    'gunmetal',
    boxGeo(armL.handPos.clone().add(V(0, 0.032, 0.01)), V(0.022, 0.008, 0.022)),
  );
  f.add(
    'wrist_emitter',
    'emCyan',
    boxGeo(armL.handPos.clone().add(V(0, 0.036, 0.01)), V(0.007, 0.004, 0.007)),
  );

  // Hovering Data Tablet floating cleanly forward-left at chest height (angled for top-down read)
  const tabletPos = V(0.11, 1.29, 0.34);
  const tabletQ = Q(-0.82, -0.22, 0.08);
  addHoloSlate(f, 'hover_tablet', tabletPos, tabletQ, 0.23, 0.165);
  // Underside projector puck + pinpoint telemetry lens (strictly aligned in tablet's local frame)
  const hoverNodePos = V(0, 0, -0.01).applyQuaternion(tabletQ).add(tabletPos);
  const hoverLedPos = V(0, 0, -0.014).applyQuaternion(tabletQ).add(tabletPos);
  f.add('hover_tablet_puck', 'gunmetal', boxGeo(hoverNodePos, V(0.036, 0.036, 0.008), tabletQ));
  f.add('hover_tablet_emitter', 'emCyan', boxGeo(hoverLedPos, V(0.01, 0.01, 0.004), tabletQ));

  f.groundZero();
  return f;
}

// ---------------------------------------------------------------------------
// Export -> Texture Inject -> Meshopt Optimize -> Validate -> Asset Lint
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'op_quartermaster', build: buildQuartermaster },
  { id: 'op_optics_tech', build: buildOpticsTech },
  { id: 'op_telemetry_archivist', build: buildTelemetryArchivist },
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

  const atlases = await buildAtlasTextures();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-hub-operators-'));

  try {
    const results = [];
    for (const entry of CATALOG) {
      const forge = entry.build();
      const { scene, totalTris, matCount } = forge.buildScene();
      if (totalTris > MAX_TRIS) {
        throw new Error(`${entry.id} raw triangles (${totalTris}) exceed budget (${MAX_TRIS})`);
      }
      if (matCount !== 2) {
        throw new Error(`${entry.id} expected 2 materials, got ${matCount}`);
      }

      const rawBytes = await exportWithGLTFExporter(scene);
      disposeScene(scene);

      const rawPath = path.join(tmpDir, `${entry.id}.raw.glb`);
      const texPath = path.join(tmpDir, `${entry.id}.tex.glb`);
      const outPath = path.join(OUT_DIR, `${entry.id}.glb`);
      fs.writeFileSync(rawPath, rawBytes);

      // Inject crisp PBR + emissive atlas textures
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

        if (texSpec.emissivePng) {
          const emTex = doc
            .createTexture(`${name}_emissive`)
            .setImage(texSpec.emissivePng)
            .setMimeType('image/png');
          mat.setEmissiveFactor([1, 1, 1]).setEmissiveTexture(emTex);
          const strength = emissiveExt.createEmissiveStrength().setEmissiveStrength(0.95);
          mat.setExtension('KHR_materials_emissive_strength', strength);
        }
      }
      await io.write(texPath, doc);

      // Meshopt compress while preserving named nodes, topology, and 2 PBR atlas materials
      execFileSync(
        CLI,
        [
          'optimize',
          texPath,
          outPath,
          '--compress',
          'meshopt',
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

      // Validate (0 errors)
      const valOut = execFileSync(CLI, ['validate', outPath], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      if (!/No errors found/.test(valOut)) {
        throw new Error(`Validation failed for ${outPath}:\n${valOut}`);
      }

      // Run character class asset-lint
      execFileSync(process.execPath, [ASSET_LINT, outPath, 'character'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      const finalDoc = await io.read(outPath);
      const report = inspect(finalDoc);
      const tris = Math.round(report.scenes.properties.reduce((sum, s) => sum + s.renderVertexCount / 3, 0));
      const materials = report.materials.properties.length;
      const bytes = fs.statSync(outPath).size;
      const kb = Number((bytes / 1024).toFixed(2));
      const bboxMin = report.scenes.properties[0]?.bboxMin ?? [0, 0, 0];
      const bboxMax = report.scenes.properties[0]?.bboxMax ?? [0, 0, 0];

      if (tris > MAX_TRIS) {
        throw new Error(`${entry.id} final tris (${tris}) exceed ${MAX_TRIS}`);
      }
      if (Math.abs(bboxMin[1]) > 0.005) {
        throw new Error(`${entry.id} minY not ground-centered (${bboxMin[1]})`);
      }

      results.push({
        file: path.relative(ROOT, outPath),
        tris,
        materials,
        kb,
        minY: Number(bboxMin[1].toFixed(4)),
        maxY: Number(bboxMax[1].toFixed(4)),
        valid: 'PASS (0 errors)',
      });
    }

    console.table(results);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

await main();
