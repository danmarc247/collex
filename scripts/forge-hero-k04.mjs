#!/usr/bin/env node
/**
 * Deterministic Couture-Sci-Fi Hero Unit K-04 GLB Forge for Collex (`Collex-ri8`).
 *
 * Generates `public/assets/characters/hero_k04_couture.glb` matching `MOOD.md`,
 * `DESIGN.md`, and `style-refs/NOTES.md` (`ref-48`..`ref-54`):
 *  - Lean 7.5-head realistic athletic proportions (~1.73m helmet top, +Y up, +Z front, minY = 0)
 *  - <= 12,000 triangles
 *  - Strictly 3 distinct PBR materials with crisp weathered atlas textures (`Collex-2hx`):
 *    1) `k04_ceramic_visor`: Glossy porcelain-white ceramic (#F2F2F4, roughness 0.11–0.15) for
 *       spherical helmet dome & sleek armored lower legs + mirror pitch-black bubble visor
 *       (#040507, roughness 0.06, metalness 0.36)
 *    2) `k04_carapace_coat`: Weathered matte charcoal architectural carapace (#111317, roughness 0.80–0.89)
 *       for sculpted torso, upper arms, and split coat-tails with arterial-crimson (#DC1834)
 *       weathered quilted inner lining
 *    3) `k04_alloy_pauldron`: Scratched/oxidized titanium & tarnished bronze alloy
 *       (#969DA9 / #786248, metalness 0.76–0.86, roughness 0.36–0.51) for Sputnik wire antennae,
 *       bracers, articulated combat boots, and scuffed arterial-crimson right shoulder pauldron (#E81C38)
 *
 * Pipeline: Three.js GLTFExporter -> @gltf-transform/core PBR texture injection ->
 *   `npx gltf-transform optimize --compress meshopt --flatten false --join false --palette false --simplify false` ->
 *   `npx gltf-transform validate` (0 errors).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { inspect } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Minimal Node FileReader polyfill for Three.js GLTFExporter binary export.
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
const OUT_PATH = path.join(OUT_DIR, 'hero_k04_couture.glb');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');
const MAX_TRIS = 12000;
const TEX_SIZE = 256;

// ---------------------------------------------------------------------------
// 3-Material PBR Palette & UV Quadrant Atlas Mapping
// ---------------------------------------------------------------------------
// Each material uses a 2x2 UV quadrant layout; geometry UVs are mapped inside
// [0.10..0.40] or [0.60..0.90] per quadrant so mipmapping never bleeds.
const SUB_MATERIALS = {
  // Material 1: Glossy ceramic + mirror bubble visor
  ceramic: { mat: 'k04_ceramic_visor', uvBox: [0.1, 0.1, 0.4, 0.4] },
  visor: { mat: 'k04_ceramic_visor', uvBox: [0.6, 0.1, 0.9, 0.4] },
  ceramicSeam: { mat: 'k04_ceramic_visor', uvBox: [0.1, 0.6, 0.4, 0.9] },

  // Material 2: Matte charcoal architectural carapace + crimson coat lining
  carapace: { mat: 'k04_carapace_coat', uvBox: [0.1, 0.1, 0.4, 0.4] },
  crimsonLining: { mat: 'k04_carapace_coat', uvBox: [0.6, 0.1, 0.9, 0.4] },
  undersuit: { mat: 'k04_carapace_coat', uvBox: [0.1, 0.6, 0.4, 0.9] },

  // Material 3: Brushed titanium / bronze alloy + asymmetric crimson right pauldron
  titanium: { mat: 'k04_alloy_pauldron', uvBox: [0.1, 0.1, 0.4, 0.4] },
  bronze: { mat: 'k04_alloy_pauldron', uvBox: [0.6, 0.1, 0.9, 0.4] },
  crimsonPauldron: { mat: 'k04_alloy_pauldron', uvBox: [0.1, 0.6, 0.4, 0.9] },
  darkAlloy: { mat: 'k04_alloy_pauldron', uvBox: [0.6, 0.6, 0.9, 0.9] },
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

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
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

/**
 * Generates crisp 256x256 sRGB baseColor + linear metallicRoughness PNG buffers
 * for one of the 3 PBR materials (`Collex-2hx` grittified brutality).
 */
async function buildMaterialTextures(matName) {
  const size = TEX_SIZE;
  const half = size / 2;
  const baseBuf = Buffer.alloc(size * size * 4);
  const mrBuf = Buffer.alloc(size * size * 4);

  const cPorcelain = hexBytes('#F2F2F4');
  const cCeramicSeam = hexBytes('#B9BEC7');
  const cVisor = hexBytes('#040507');
  const cCarapace = hexBytes('#111317');
  const cUndersuit = hexBytes('#0A0B0E');
  const cCrimson = hexBytes('#E21A36');
  const cCrimsonStitch = hexBytes('#8E0E22');
  const cTitanium = hexBytes('#969DA9');
  const cBronze = hexBytes('#786248');
  const cDarkAlloy = hexBytes('#1E222A');

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const right = x >= half;
      const bottom = y >= half;
      const qx = x % half;
      const qy = y % half;

      let rgb = [255, 255, 255];
      let rough = 0.5;
      let metal = 0.0;

      const grime = valueNoise2d(x, y, 16) - 0.5;
      const fine = hash2d(x, y) - 0.5;
      const scratchMask = hash2d(Math.floor(x / 10), y * 3) > 0.88 ? 1 : 0;

      if (matName === 'k04_ceramic_visor') {
        if (!right && !bottom) {
          // Top-left: Iconic glossy porcelain-white ceramic (#F2F2F4, roughness 0.11–0.15)
          const micro = fine * 3 + grime * 4;
          rgb = [cPorcelain[0] + micro, cPorcelain[1] + micro, cPorcelain[2] + micro];
          rough = 0.11 + Math.max(0, grime) * 0.06;
          metal = 0.04;
        } else if (right && !bottom) {
          // Top-right: Mirror pitch-black bubble visor (#040507, roughness 0.06, metalness 0.36)
          rgb = cVisor;
          rough = 0.06;
          metal = 0.36;
        } else {
          // Bottom-left: Recessed brutalist ceramic panel seam (#B9BEC7)
          rgb = [cCeramicSeam[0] + fine * 4, cCeramicSeam[1] + fine * 4, cCeramicSeam[2] + fine * 4];
          rough = 0.36;
          metal = 0.08;
        }
      } else if (matName === 'k04_carapace_coat') {
        if (!right && !bottom) {
          // Top-left: Weathered matte charcoal coat/carapace (#111317, roughness 0.80–0.89)
          const weave = ((x + y) % 2 === 0 ? 1.5 : -1.5) + fine * 3 + grime * 6;
          rgb = [cCarapace[0] + weave, cCarapace[1] + weave, cCarapace[2] + weave];
          rough = Math.max(0.78, Math.min(0.9, 0.84 + grime * 0.08 + fine * 0.03));
          metal = 0.04;
        } else if (right && !bottom) {
          // Top-right: Weathered arterial-crimson (#E21A36) coat inner lining with recessed quilting
          const d1 = (qx + qy) % 16;
          const d2 = (qx - qy + 256) % 16;
          const isStitch = d1 === 0 || d2 === 0;
          const wear = grime * 14 + fine * 5;
          rgb = isStitch
            ? [cCrimsonStitch[0] + wear * 0.4, cCrimsonStitch[1], cCrimsonStitch[2]]
            : [cCrimson[0] + wear, cCrimson[1] + wear * 0.25, cCrimson[2] + wear * 0.3];
          rough = isStitch ? 0.86 : Math.max(0.78, Math.min(0.88, 0.81 + grime * 0.06));
          metal = 0.03;
        } else {
          // Bottom-left: Deep matte weathered technical undersuit (#0A0B0E, roughness 0.82–0.90)
          const rib = (y % 4 === 0 ? -2.0 : 1.0) + grime * 4 + fine * 2;
          rgb = [cUndersuit[0] + rib, cUndersuit[1] + rib, cUndersuit[2] + rib];
          rough = Math.max(0.78, Math.min(0.9, 0.85 + grime * 0.06));
          metal = 0.04;
        }
      } else if (matName === 'k04_alloy_pauldron') {
        // Directional scratched & oxidized metal grain
        const streak = (hash2d(Math.floor(x / 7), y) - 0.5) * 16;
        const oxide = grime * 22;
        const scratchBright = scratchMask * 20;
        if (!right && !bottom) {
          // Top-left: Scratched/oxidized titanium alloy (metalness 0.78–0.86, roughness 0.36–0.49)
          const delta = streak + oxide + scratchBright;
          rgb = [cTitanium[0] + delta, cTitanium[1] + delta, cTitanium[2] + delta];
          rough = Math.max(0.35, Math.min(0.52, 0.42 - scratchMask * 0.05 + grime * 0.1));
          metal = Math.max(0.75, Math.min(0.88, 0.82 - Math.max(0, -grime) * 0.08 + scratchMask * 0.04));
        } else if (right && !bottom) {
          // Top-right: Tarnished oxidized bronze alloy (metalness 0.76–0.84, roughness 0.38–0.51)
          const delta = streak * 0.8 + oxide * 0.9 + scratchBright * 0.7;
          rgb = [cBronze[0] + delta, cBronze[1] + delta * 0.82, cBronze[2] + delta * 0.65];
          rough = Math.max(0.35, Math.min(0.52, 0.44 - scratchMask * 0.05 + grime * 0.1));
          metal = Math.max(0.75, Math.min(0.88, 0.79 - Math.max(0, -grime) * 0.06));
        } else if (!right && bottom) {
          // Bottom-left: Scuffed arterial-crimson right pauldron (harsh brutalist lacquer contrast)
          const chip = scratchMask * -28 + grime * 16 + fine * 4;
          rgb = [cCrimson[0] + chip, cCrimson[1] + chip * 0.2, cCrimson[2] + chip * 0.25];
          rough = Math.max(0.22, Math.min(0.38, 0.26 + scratchMask * 0.1 + Math.max(0, grime) * 0.06));
          metal = scratchMask ? 0.52 : 0.36;
        } else {
          // Bottom-right: Scratched/oxidized dark gunmetal boot chassis (metalness 0.76–0.85, roughness 0.38–0.52)
          const delta = streak * 0.6 + oxide * 0.5 + scratchBright * 0.6;
          rgb = [cDarkAlloy[0] + delta, cDarkAlloy[1] + delta, cDarkAlloy[2] + delta];
          rough = Math.max(0.35, Math.min(0.52, 0.45 - scratchMask * 0.06 + grime * 0.08));
          metal = Math.max(0.75, Math.min(0.88, 0.8 - Math.max(0, -grime) * 0.06));
        }
      }

      baseBuf[idx] = clampByte(rgb[0]);
      baseBuf[idx + 1] = clampByte(rgb[1]);
      baseBuf[idx + 2] = clampByte(rgb[2]);
      baseBuf[idx + 3] = 255;

      // glTF metallicRoughnessTexture: G = roughness, B = metalness
      mrBuf[idx] = 255;
      mrBuf[idx + 1] = clampByte(rough * 255);
      mrBuf[idx + 2] = clampByte(metal * 255);
      mrBuf[idx + 3] = 255;
    }
  }

  const baseColorPng = await sharp(baseBuf, { raw: { width: size, height: size, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
  const mrPng = await sharp(mrBuf, { raw: { width: size, height: size, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toBuffer();

  return { baseColorPng, mrPng };
}

// ---------------------------------------------------------------------------
// Sculptural Geometry Primitives (adapted cleanly from hero-geo.ts)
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

function sphereCap(centre, radius, dir, angle, radial, rings, lip = 0, scale = new THREE.Vector3(1, 1, 1)) {
  const z = dir.clone().normalize();
  const x = new THREE.Vector3(0, 1, 0).cross(z);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  x.normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  const basis = new THREE.Matrix4().makeBasis(x, y, z);
  const pos = [0, 0, radius];
  const uvs = [0.5, 0.5];
  const idx = [];
  for (let i = 1; i <= rings; i++) {
    const th = (i / rings) * angle;
    for (let j = 0; j < radial; j++) {
      const ph = (j / radial) * Math.PI * 2;
      pos.push(
        radius * Math.sin(th) * Math.cos(ph),
        radius * Math.sin(th) * Math.sin(ph),
        radius * Math.cos(th),
      );
      uvs.push(0.5 + 0.5 * (i / rings) * Math.cos(ph), 0.5 + 0.5 * (i / rings) * Math.sin(ph));
    }
  }
  for (let j = 0; j < radial; j++) idx.push(0, 1 + j, 1 + ((j + 1) % radial));
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = 1 + i * radial + j;
      const b = 1 + i * radial + ((j + 1) % radial);
      const c = a + radial;
      const d = b + radial;
      idx.push(a, c, b, b, c, d);
    }
  }
  if (lip > 0) {
    const r2 = radius - lip;
    const first = pos.length / 3;
    for (let j = 0; j < radial; j++) {
      const ph = (j / radial) * Math.PI * 2;
      pos.push(
        r2 * Math.sin(angle) * Math.cos(ph),
        r2 * Math.sin(angle) * Math.sin(ph),
        r2 * Math.cos(angle),
      );
      uvs.push(0.5 + 0.5 * Math.cos(ph), 0.5 + 0.5 * Math.sin(ph));
    }
    const outer = 1 + (rings - 1) * radial;
    for (let j = 0; j < radial; j++) {
      const a = outer + j;
      const b = outer + ((j + 1) % radial);
      const c = first + j;
      const d = first + ((j + 1) % radial);
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.applyMatrix4(new THREE.Matrix4().makeScale(scale.x, scale.y, scale.z));
  g.applyMatrix4(basis);
  g.translate(centre.x, centre.y, centre.z);
  return g;
}

function roundBox(centre, half, roundness, seg = 10, q = new THREE.Quaternion()) {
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

function wire(points, radius, radial = 6, tubularSegs) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = tubularSegs ?? Math.max(4, points.length * 4);
  return new THREE.TubeGeometry(curve, segs, radius, radial, false);
}

function ring(centre, axis, radius, tube, seg = 32, radial = 6) {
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
// Hero Part Collector (merges by part + material, maps UVs into atlas quadrants)
// ---------------------------------------------------------------------------
class HeroForge {
  constructor() {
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

    // Remap [0..1] UVs strictly inside the target material's atlas quadrant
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

  /** Shift Y so minY === 0 exactly while keeping stance centered on X=0, Z=0. */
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
    scene.name = 'hero_k04_couture';
    const root = new THREE.Group();
    root.name = 'hero_k04_couture';
    scene.add(root);

    const matDefs = {
      k04_ceramic_visor: new THREE.MeshStandardMaterial({
        name: 'k04_ceramic_visor',
        color: 0xffffff,
        roughness: 1.0,
        metalness: 1.0,
      }),
      k04_carapace_coat: new THREE.MeshStandardMaterial({
        name: 'k04_carapace_coat',
        color: 0xffffff,
        roughness: 1.0,
        metalness: 1.0,
      }),
      k04_alloy_pauldron: new THREE.MeshStandardMaterial({
        name: 'k04_alloy_pauldron',
        color: 0xffffff,
        roughness: 1.0,
        metalness: 1.0,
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
// Build Unit K-04 Couture-Sci-Fi Sculpture (7.5-head realistic athletic, ~1.73m)
// ---------------------------------------------------------------------------
function buildHeroK04() {
  const f = new HeroForge();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const Q = (rx, ry, rz) => new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  const FWD = V(0, 0, 1);
  const UPV = V(0, 1, 0);

  // -------------------------------------------------------------------------
  // 1. Torso, Neck Seal & Sculpted Architectural Carapace (ref-51, ref-52, ref-54)
  // -------------------------------------------------------------------------
  const torsoRings = [
    { t: 0.0, a: 0.068, b: 0.072, n: 2.1 },
    { t: 0.09, a: 0.132, b: 0.096, n: 2.3 },
    { t: 0.2, a: 0.148, b: 0.108, n: 2.4 },
    { t: 0.34, a: 0.122, b: 0.092, n: 2.4, front: 0.003 },
    { t: 0.48, a: 0.132, b: 0.1, n: 2.5, front: 0.007 },
    { t: 0.64, a: 0.16, b: 0.118, n: 2.7, front: 0.016 },
    { t: 0.77, a: 0.178, b: 0.122, n: 2.8, front: 0.019 },
    { t: 0.86, a: 0.18, b: 0.112, n: 2.9, front: 0.011 },
    { t: 0.93, a: 0.156, b: 0.094, n: 2.6, front: 0.004 },
    { t: 0.98, a: 0.102, b: 0.076, n: 2.2 },
    { t: 1.0, a: 0.066, b: 0.062, n: 2.0 },
  ];
  f.add(
    'torso_undersuit',
    'undersuit',
    loft(V(0, 0.805, 0), V(0, 1.48, 0), torsoRings, 22, FWD, { start: 0.025 }),
  );

  // Ribbed tactical neck seal rising cleanly into the helmet collar
  f.add(
    'neck_seal',
    'undersuit',
    loft(
      V(0, 1.43, -0.002),
      V(0, 1.545, 0.008),
      [
        { t: 0, a: 0.086, b: 0.082 },
        { t: 0.28, a: 0.062, b: 0.06 },
        { t: 0.44, a: 0.067, b: 0.065 },
        { t: 0.6, a: 0.059, b: 0.057 },
        { t: 0.76, a: 0.064, b: 0.062 },
        { t: 1.0, a: 0.058, b: 0.056 },
      ],
      14,
      FWD,
    ),
  );

  // Sculpted pectoral carapace plates + architectural collarbone cowl (#14161B)
  for (const s of [-1, 1]) {
    f.add(
      'torso_carapace',
      'carapace',
      roundBox(V(s * 0.072, 1.325, 0.114), V(0.076, 0.064, 0.024), 0.52, 6, Q(-0.18, s * 0.28, s * 0.05)),
    );
    // Tailored architectural clavicle shoulder-yoke panel
    f.add(
      'torso_carapace',
      'carapace',
      roundBox(V(s * 0.106, 1.404, 0.028), V(0.068, 0.026, 0.074), 0.55, 5, Q(0.14, s * 0.18, -s * 0.24)),
    );
  }
  // Segmented abdominal architectural plates
  for (const [k, y] of [1.195, 1.138, 1.082].entries()) {
    f.add(
      'torso_carapace',
      'carapace',
      roundBox(V(0, y, 0.102 - k * 0.004), V(0.084 - k * 0.007, 0.021, 0.018), 0.5, 5),
    );
  }
  // Sculpted dorsal spine carapace plate & shoulder-blade ribs
  f.add('torso_carapace', 'carapace', roundBox(V(0, 1.295, -0.114), V(0.098, 0.135, 0.03), 0.55, 6));
  // Architectural high-collar cowl at the base of the neck (ref-52)
  f.add(
    'torso_carapace',
    'carapace',
    loft(
      V(0, 1.425, -0.008),
      V(0, 1.49, -0.005),
      [
        { t: 0, a: 0.106, b: 0.098, n: 2.5 },
        { t: 0.55, a: 0.098, b: 0.09, n: 2.5 },
        { t: 1.0, a: 0.092, b: 0.084, n: 2.5 },
      ],
      18,
      FWD,
      { end: 0.005 },
    ),
  );

  // Tailored waist belt & pelvis armor fascia
  f.add(
    'waist_belt',
    'carapace',
    loft(
      V(0, 0.985, 0),
      V(0, 1.032, 0),
      [
        { t: 0, a: 0.148, b: 0.112, n: 2.5 },
        { t: 1, a: 0.142, b: 0.108, n: 2.5 },
      ],
      20,
      FWD,
    ),
  );
  // Brushed bronze pectoral V-seams (flush along lower pectoral bevel), sternum line, dorsal ribs & belt buckle
  f.add(
    'torso_seams_bronze',
    'bronze',
    wire(
      [
        V(-0.156, 1.318, 0.082),
        V(-0.078, 1.272, 0.128),
        V(0, 1.258, 0.138),
        V(0.078, 1.272, 0.128),
        V(0.156, 1.318, 0.082),
      ],
      0.0046,
      5,
      12,
    ),
  );
  f.add(
    'torso_seams_bronze',
    'bronze',
    wire([V(0, 1.258, 0.138), V(0, 1.355, 0.136), V(0, 1.428, 0.104)], 0.0042, 5, 8),
  );
  f.add(
    'torso_seams_bronze',
    'bronze',
    wire([V(0, 1.41, -0.136), V(0, 1.29, -0.144), V(0, 1.16, -0.136)], 0.0042, 5, 8),
  );
  f.add('belt_buckle_bronze', 'bronze', roundBox(V(0, 1.008, 0.114), V(0.028, 0.02, 0.008), 0.4, 4));
  f.add('belt_clasp_titanium', 'titanium', roundBox(V(0, 1.008, 0.118), V(0.013, 0.013, 0.007), 0.4, 4));

  // -------------------------------------------------------------------------
  // 2. Spherical Ceramic Helmet, Pitch-Black Bubble Visor & Sputnik Antennae (ref-48, ref-54)
  // -------------------------------------------------------------------------
  const hc = V(0, 1.602, 0.015);
  const R = 0.131;
  // Glossy porcelain-white spherical ceramic dome (#F5F5F7, roughness 0.10)
  f.add('helmet_ceramic', 'ceramic', roundBox(hc, V(R * 0.98, R, R * 1.03), 1.0, 12));

  // Mirror pitch-black bubble visor (#050608, roughness 0.06, metalness 0.35)
  const vDir = V(0, -0.11, 1).normalize();
  const vR = R + 0.005;
  const vA = THREE.MathUtils.degToRad(55);
  f.add('helmet_visor', 'visor', sphereCap(hc, vR, vDir, vA, 28, 7, 0.014));

  // Brushed titanium visor perimeter bezel ring seated flush at the dome-visor seam
  f.add(
    'helmet_hardware',
    'titanium',
    ring(
      hc.clone().addScaledVector(vDir, vR * Math.cos(vA) - 0.002),
      vDir,
      vR * Math.sin(vA) * 0.995,
      0.0048,
      28,
      5,
    ),
  );

  // Side circular ear pods (titanium outer housing + dark alloy inner core + bronze dial)
  for (const s of [-1, 1]) {
    const podCenter = hc.clone().add(V(s * (R - 0.008), -0.008, -0.012));
    const outerPod = new THREE.CylinderGeometry(0.044, 0.046, 0.028, 18, 1);
    outerPod.rotateZ(Math.PI / 2);
    outerPod.translate(podCenter.x, podCenter.y, podCenter.z);
    f.add('helmet_hardware', 'titanium', outerPod);

    const innerPod = new THREE.CylinderGeometry(0.028, 0.03, 0.012, 14, 1);
    innerPod.rotateZ(Math.PI / 2);
    innerPod.translate(podCenter.x + s * 0.016, podCenter.y, podCenter.z);
    f.add('helmet_hardware_dark', 'darkAlloy', innerPod);

    const dial = new THREE.CylinderGeometry(0.012, 0.012, 0.008, 12, 1);
    dial.rotateZ(Math.PI / 2);
    dial.translate(podCenter.x + s * 0.022, podCenter.y, podCenter.z);
    f.add('helmet_hardware_bronze', 'bronze', dial);
  }

  // Dorsal crown hardware spine strip over helmet top
  const ridgePts = [];
  for (let k = 0; k <= 8; k++) {
    const a = THREE.MathUtils.degToRad(42 + k * 16);
    ridgePts.push(hc.clone().add(V(0, Math.sin(a) * (R + 0.003), Math.cos(a) * (R * 1.03 + 0.003))));
  }
  f.add('helmet_hardware', 'titanium', wire(ridgePts, 0.007, 5, 12));

  // Swept-back Sputnik wire antennae (#B8BEC8 brushed titanium, metalness 0.82)
  const addAntenna = (xOff, yRatio, zRatio, len, dx, dy, radius) => {
    const base = hc.clone().add(V(xOff, R * yRatio, -R * zRatio));
    const mid = base.clone().add(V(dx * 0.45, dy * 0.48, -len * 0.5));
    const tip = base.clone().add(V(dx, dy, -len));
    f.add('sputnik_antennae', 'titanium', wire([base, mid, tip], radius, 5, 8));
    f.add('sputnik_antennae', 'titanium', roundBox(base, V(0.011, 0.011, 0.014), 0.7, 4));
    f.add('sputnik_antennae_tips', 'bronze', roundBox(tip, V(0.007, 0.007, 0.007), 1.0, 4));
  };
  // Right & left long swept Sputnik masts + high dorsal whip + right lateral whisker (ref-48, ref-54)
  addAntenna(-0.056, 0.62, 0.72, 0.36, -0.055, 0.17, 0.0036);
  addAntenna(0.056, 0.62, 0.72, 0.33, 0.05, 0.185, 0.0036);
  addAntenna(0.018, 0.78, 0.55, 0.21, 0.012, 0.16, 0.003);
  addAntenna(-0.088, 0.22, 0.76, 0.24, -0.095, 0.04, 0.003);

  // -------------------------------------------------------------------------
  // 3. Asymmetric Arterial-Crimson Right Shoulder Pauldron (-X) & Left Deltoid (+X)
  // -------------------------------------------------------------------------
  const shR = V(-0.174, 1.375, 0.008);
  const shL = V(0.174, 1.375, 0.008);

  // Right shoulder (-X): Asymmetric 2-lame arterial-crimson pauldron (#FF2442) hugging the shoulder
  const pDir1 = V(-0.62, 0.85, 0.05).normalize();
  f.add(
    'pauldron_right_crimson',
    'crimsonPauldron',
    sphereCap(shR.clone().add(V(-0.004, 0.008, 0)), 0.088, pDir1, 1.12, 24, 6, 0.011, V(1.16, 1, 0.88)),
  );
  f.add(
    'pauldron_right_crimson',
    'crimsonPauldron',
    sphereCap(
      shR.clone().add(V(-0.026, -0.028, 0)),
      0.076,
      V(-0.92, 0.42, 0.03),
      0.92,
      20,
      5,
      0.01,
      V(1.12, 1, 0.84),
    ),
  );
  // Bronze trim rim & titanium clavicle hinge seated cleanly on the right pauldron
  f.add(
    'pauldron_trim_bronze',
    'bronze',
    ring(
      shR
        .clone()
        .add(V(-0.004, 0.008, 0))
        .addScaledVector(pDir1, 0.088 * Math.cos(1.12) * 0.88),
      pDir1,
      0.088 * Math.sin(1.12) * 0.96,
      0.0042,
      24,
      5,
    ),
  );
  f.add(
    'pauldron_hinge_titanium',
    'titanium',
    roundBox(shR.clone().add(V(0.014, 0.036, 0.01)), V(0.026, 0.011, 0.03), 0.45, 4, Q(0, 0, -0.38)),
  );

  // Left shoulder (+X): Sleek matte charcoal deltoid cap (#14161B) so asymmetry reads sharply
  f.add(
    'deltoid_left_carapace',
    'carapace',
    sphereCap(shL.clone().add(V(0.006, 0.012, 0)), 0.07, V(0.65, 0.9, 0), 1.0, 18, 5, 0.01, V(1.1, 1, 0.84)),
  );

  // -------------------------------------------------------------------------
  // 4. Arms, Brushed Titanium Bracers & Articulated Gloves (poised A-pose)
  // -------------------------------------------------------------------------
  for (const s of [-1, 1]) {
    const sh = s === -1 ? shR : shL;
    const elbow = V(s * 0.295, 1.122, -0.01);
    const wrist = V(s * 0.362, 0.888, 0.065);
    const hand = V(s * 0.376, 0.835, 0.085);

    const upperAxis = elbow.clone().sub(sh).normalize();
    const foreAxis = wrist.clone().sub(elbow).normalize();
    const handAxis = hand.clone().sub(wrist).normalize();

    // Upper arm sleeve (#14161B matte charcoal carapace)
    f.add(
      'upper_arms_carapace',
      'carapace',
      loft(
        sh.clone().addScaledVector(upperAxis, -0.035),
        elbow.clone().addScaledVector(upperAxis, 0.018),
        [
          { t: 0, a: 0.052, b: 0.054 },
          { t: 0.24, a: 0.059, b: 0.057 },
          { t: 0.62, a: 0.048, b: 0.048 },
          { t: 1.0, a: 0.041, b: 0.041 },
        ],
        14,
        FWD,
        { start: 0.018, end: 0.014 },
      ),
    );

    // Forearm undersuit + elbow hinge
    f.add(
      'forearms_undersuit',
      'undersuit',
      loft(
        elbow.clone().addScaledVector(foreAxis, -0.01),
        wrist.clone().addScaledVector(foreAxis, 0.01),
        [
          { t: 0, a: 0.04, b: 0.04 },
          { t: 0.32, a: 0.042, b: 0.039 },
          { t: 1.0, a: 0.03, b: 0.029 },
        ],
        14,
        FWD,
        { start: 0.012 },
      ),
    );

    // Brushed titanium forearm bracer (#B8BEC8, metalness 0.82) + bronze cuff ring (#8C7456)
    f.add(
      'bracers_titanium',
      'titanium',
      loft(
        elbow.clone().addScaledVector(foreAxis, 0.055),
        wrist.clone().addScaledVector(foreAxis, -0.018),
        [
          { t: 0, a: 0.044, b: 0.043, n: 2.6 },
          { t: 0.45, a: 0.047, b: 0.042, n: 2.7 },
          { t: 1.0, a: 0.037, b: 0.034, n: 2.6 },
        ],
        14,
        FWD,
        { start: 0.008, end: 0.006 },
      ),
    );
    f.add(
      'bracer_cuffs_bronze',
      'bronze',
      ring(wrist.clone().addScaledVector(foreAxis, -0.015), foreAxis, 0.036, 0.005, 16, 5),
    );

    // Articulated gloved hand (#14161B palm + #B8BEC8 knuckle plate)
    const handQ = new THREE.Quaternion().setFromUnitVectors(UPV, handAxis.clone().negate());
    f.add(
      'gloves_carapace',
      'carapace',
      roundBox(hand.clone().addScaledVector(handAxis, 0.01), V(0.022, 0.048, 0.036), 0.55, 5, handQ),
    );
    f.add(
      'gloves_knuckle_titanium',
      'titanium',
      roundBox(hand.clone().add(V(s * 0.018, 0.008, 0.004)), V(0.008, 0.022, 0.03), 0.5, 4, handQ),
    );
    // Thumb
    f.add(
      'gloves_carapace',
      'carapace',
      roundBox(hand.clone().add(V(-s * 0.012, 0.014, 0.034)), V(0.012, 0.026, 0.012), 0.7, 4, handQ),
    );
  }

  // -------------------------------------------------------------------------
  // 5. Split Charcoal Coat-Tails with Arterial-Crimson Inner Lining (ref-52, ref-54)
  // -------------------------------------------------------------------------
  const coatPoint = (side, u, v, out) => {
    const x = side === 'l' ? 1 : -1;
    // Open front gap + crisp back spine split; diagonal hemline longer in back, shorter at front hip
    const th = 0.16 + (1.38 - 0.16) * u;
    const rx = 0.172 + 0.068 * v;
    const rz = 0.136 + 0.072 * v;
    const hemLen = 0.68 - 0.15 * u;
    const y = 1.032 - hemLen * v;
    const zBack = -0.055 * v * v;
    return out.set(x * rx * Math.sin(th), y, -rz * Math.cos(th) + zBack);
  };

  for (const side of ['l', 'r']) {
    const sheet = thickSheet(
      9,
      12,
      (u, v, out) => {
        coatPoint(side, side === 'l' ? u : 1 - u, v, out);
      },
      0.011,
    );
    f.add('coat_tails_outer', 'carapace', sheet.outer);
    f.add('coat_tails_lining', 'crimsonLining', sheet.inner);

    // Tailored hip-flap fin at belt seam with bronze rivet
    const s = side === 'l' ? 1 : -1;
    f.add(
      'coat_hip_flap',
      'carapace',
      roundBox(V(s * 0.168, 0.96, 0.018), V(0.012, 0.055, 0.044), 0.45, 4, Q(0.08, 0, s * -0.18)),
    );
    f.add('coat_rivet_bronze', 'bronze', roundBox(V(s * 0.178, 0.99, 0.025), V(0.008, 0.01, 0.01), 0.8, 3));
  }

  // -------------------------------------------------------------------------
  // 6. Thighs, Knee Guards, Sleek Porcelain-White Lower Legs & Articulated Boots
  // -------------------------------------------------------------------------
  for (const s of [-1, 1]) {
    const hip = V(s * 0.092, 0.9, 0.0);
    const knee = V(s * 0.102, 0.485, 0.015);
    const ankle = V(s * 0.108, 0.095, -0.015);
    const footYaw = s * 0.09; // subtle 5 deg outward athletic stance

    // Matte charcoal thighs (#14161B)
    f.add(
      'thighs_carapace',
      'carapace',
      loft(
        hip.clone().add(V(0, 0.075, 0)),
        knee.clone().add(V(0, -0.015, 0)),
        [
          { t: 0, a: 0.082, b: 0.086 },
          { t: 0.2, a: 0.087, b: 0.09 },
          { t: 0.56, a: 0.072, b: 0.076 },
          { t: 0.9, a: 0.057, b: 0.059 },
          { t: 1.0, a: 0.053, b: 0.056 },
        ],
        16,
        FWD,
        { start: 0.02 },
      ),
    );

    // Brushed bronze outer thigh architectural seam bar (ref-52)
    f.add(
      'thigh_seam_bronze',
      'bronze',
      wire([V(s * 0.174, 0.85, 0.005), V(s * 0.168, 0.68, 0.012), V(s * 0.155, 0.54, 0.015)], 0.0045, 5, 6),
    );

    // Sculpted knee cowl (sleek porcelain-white upper shin cap + recessed titanium patella trim)
    f.add(
      'knee_guards',
      'carapace',
      roundBox(knee.clone().add(V(0, 0.002, 0.012)), V(0.056, 0.044, 0.052), 0.8, 5),
    );
    f.add(
      'knee_guards_titanium',
      'titanium',
      roundBox(knee.clone().add(V(0, 0.015, 0.056)), V(0.028, 0.03, 0.014), 0.65, 5, Q(-0.18, 0, 0)),
    );

    // Sleek armored lower legs — Glossy porcelain-white ceramic (#F5F5F7, roughness 0.10)
    f.add(
      'lower_legs_ceramic',
      'ceramic',
      loft(
        knee.clone().add(V(0, 0.028, 0)),
        ankle.clone().add(V(0, 0.025, 0)),
        [
          { t: 0, a: 0.054, b: 0.056, n: 2.2 },
          { t: 0.25, a: 0.062, b: 0.068, n: 2.3, front: -0.006 },
          { t: 0.58, a: 0.051, b: 0.055, n: 2.4 },
          { t: 0.85, a: 0.041, b: 0.044, n: 2.4 },
          { t: 1.0, a: 0.038, b: 0.041, n: 2.3 },
        ],
        18,
        FWD,
        { start: 0.012, end: 0.008 },
      ),
    );

    // Articulated combat boots (#B8BEC8 / #8C7456 / #232730, metalness 0.82)
    const bootQ = Q(0, footYaw, 0);
    const rotFoot = (dx, y, dz) => {
      const p = V(dx, 0, dz).applyAxisAngle(UPV, footYaw);
      return V(ankle.x + p.x, y, ankle.z + p.z);
    };

    // Ankle armored collar cuff
    f.add(
      'boots_dark_alloy',
      'darkAlloy',
      loft(
        V(ankle.x, 0.065, ankle.z),
        V(ankle.x, 0.175, ankle.z),
        [
          { t: 0, a: 0.048, b: 0.055, n: 2.6 },
          { t: 0.5, a: 0.045, b: 0.051, n: 2.5 },
          { t: 1.0, a: 0.042, b: 0.046, n: 2.4 },
        ],
        14,
        FWD,
      ),
    );

    // Brushed titanium upper shin clasp & tapered instep armor plate
    f.add(
      'boots_titanium',
      'titanium',
      roundBox(rotFoot(0, 0.155, 0.041), V(0.032, 0.02, 0.014), 0.55, 4, bootQ),
    );
    f.add(
      'boots_titanium',
      'titanium',
      roundBox(rotFoot(0, 0.095, 0.06), V(0.034, 0.022, 0.03), 0.55, 4, Q(-0.45, footYaw, 0)),
    );

    // Streamlined dark alloy boot chassis & sculpted low-profile toe cap
    f.add(
      'boots_dark_alloy',
      'darkAlloy',
      roundBox(rotFoot(0, 0.05, 0.052), V(0.045, 0.042, 0.114), 0.68, 5, bootQ),
    );
    f.add(
      'boots_titanium',
      'titanium',
      roundBox(rotFoot(0, 0.04, 0.138), V(0.034, 0.022, 0.036), 0.78, 5, Q(0.12, footYaw, 0)),
    );

    // Bronze ankle hinge discs & instep buckle straps (#8C7456, metalness 0.82)
    for (const sideSign of [-1, 1]) {
      f.add(
        'boots_bronze',
        'bronze',
        roundBox(rotFoot(sideSign * 0.046, 0.105, 0.0), V(0.008, 0.015, 0.015), 0.7, 4, bootQ),
      );
    }
    f.add(
      'boots_bronze',
      'bronze',
      roundBox(rotFoot(0, 0.124, 0.045), V(0.038, 0.008, 0.013), 0.45, 4, bootQ),
    );

    // Grounded tactical lugged sole (flat bottom at y = 0.000)
    f.add(
      'boots_dark_alloy',
      'darkAlloy',
      roundBox(rotFoot(0, 0.011, 0.052), V(0.048, 0.011, 0.124), 0.4, 5, bootQ),
    );
  }

  f.groundZero();
  return f;
}

// ---------------------------------------------------------------------------
// Export -> Texture Inject -> Meshopt Optimize -> Validate
// ---------------------------------------------------------------------------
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

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-hero-k04-'));

  try {
    const forge = buildHeroK04();
    const { scene, totalTris, matCount } = forge.buildScene();
    if (totalTris > MAX_TRIS) {
      throw new Error(`Hero K-04 raw triangles (${totalTris}) exceed budget (${MAX_TRIS})`);
    }
    if (matCount !== 3) {
      throw new Error(`Expected exactly 3 materials, got ${matCount}`);
    }

    const rawBytes = await exportWithGLTFExporter(scene);
    disposeScene(scene);

    const rawPath = path.join(tmpDir, 'hero_k04_raw.glb');
    const texPath = path.join(tmpDir, 'hero_k04_tex.glb');
    fs.writeFileSync(rawPath, rawBytes);

    // Attach crisp procedural PBR textures to each of the 3 distinct materials
    const doc = await io.read(rawPath);
    for (const mat of doc.getRoot().listMaterials()) {
      const name = mat.getName();
      const { baseColorPng, mrPng } = await buildMaterialTextures(name);
      const baseTex = doc.createTexture(`${name}_baseColor`).setImage(baseColorPng).setMimeType('image/png');
      const mrTex = doc.createTexture(`${name}_metallicRoughness`).setImage(mrPng).setMimeType('image/png');

      mat
        .setBaseColorFactor([1, 1, 1, 1])
        .setRoughnessFactor(1.0)
        .setMetallicFactor(1.0)
        .setBaseColorTexture(baseTex)
        .setMetallicRoughnessTexture(mrTex);
    }
    await io.write(texPath, doc);

    // Meshopt compress while preserving named nodes, 3 distinct PBR materials, and topology
    execFileSync(
      CLI,
      [
        'optimize',
        texPath,
        OUT_PATH,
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

    const valOut = execFileSync(CLI, ['validate', OUT_PATH], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    if (!/No errors found/.test(valOut)) {
      throw new Error(`glTF validation failed for ${OUT_PATH}:\n${valOut}`);
    }

    const finalDoc = await io.read(OUT_PATH);
    const report = inspect(finalDoc);
    const tris = Math.round(report.scenes.properties.reduce((sum, s) => sum + s.renderVertexCount / 3, 0));
    const materials = report.materials.properties.length;
    const bytes = fs.statSync(OUT_PATH).size;
    const kb = (bytes / 1024).toFixed(2);
    const bboxMin = report.scenes.properties[0]?.bboxMin ?? [0, 0, 0];
    const bboxMax = report.scenes.properties[0]?.bboxMax ?? [0, 0, 0];

    if (tris > MAX_TRIS) {
      throw new Error(`Final triangles (${tris}) exceed budget (${MAX_TRIS})`);
    }
    if (materials !== 3) {
      throw new Error(`Final material count (${materials}) !== 3`);
    }
    if (Math.abs(bboxMin[1]) > 0.005) {
      throw new Error(`minY not ground-centered (bboxMin[1] = ${bboxMin[1]})`);
    }

    console.log(
      `[forge-hero-k04] ${path.relative(ROOT, OUT_PATH)} | ${tris}/${MAX_TRIS} tris | ${materials} mats | ${kb} KB | bboxY=${bboxMin[1].toFixed(4)}..${bboxMax[1].toFixed(4)} | valid=true`,
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

await main();
