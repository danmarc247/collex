#!/usr/bin/env node
/**
 * Deterministic Hard-Surface Sci-Fi Prop GLB Forge for Collex (`Collex-4hv`, `Collex-qrk`).
 *
 * Generates 8 multi-part, PBR-authored, meshopt-compressed modular industrial props
 * in `public/assets/props/scifi_*.glb` (<= 2,000 tris each, ground-centered pivot minY = 0):
 *  1. scifi_cable_spool.glb          (heavy steel industrial cable drum with coiled matte-black cable)
 *  2. scifi_floor_monitor.glb        (angled brutalist stage/telemetry floor monitor wedge, ref-09)
 *  3. scifi_conduit_pipe_bundle.glb  (modular triple industrial conduit pipes with brass/steel clamps, ref-31)
 *  4. scifi_holo_beacon.glb          (compact tripod telemetry emitter with cyan optic lens)
 *  5. scifi_cryo_canister.glb        (pressurized vertical cryo cylinder with pressure collar & frosted rim)
 *  6. scifi_warning_bollard.glb      (chamfered dark-concrete bollard with crimson/amber hazard strip)
 *  7. scifi_patch_cable_rack.glb     (compact technician patch-cable side rack with pinpoint white LEDs, ref-15)
 *  8. scifi_vent_grate_box.glb       (heavy hexagonal-perforated industrial exhaust housing, ref-18)
 *
 * Every asset binds strictly to DESIGN.md color tokens and MOOD.md art direction.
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
const TRI_BUDGET = 2000;

// ---------------------------------------------------------------------------
// Distressed 4x4 PBR + Pinpoint Diode Atlas (`Collex-2hx` single-material prop budget)
// ---------------------------------------------------------------------------
const PROP_ATLAS_SIZE = 256;
const cellBox4 = (col, row, m = 0.025) => [col / 4 + m, row / 4 + m, (col + 1) / 4 - m, (row + 1) / 4 - m];

const MATERIAL_SPECS = {
  obsidian: { col: 0, row: 0, uvBox: cellBox4(0, 0) },
  rubber: { col: 1, row: 0, uvBox: cellBox4(1, 0) },
  gunmetal: { col: 2, row: 0, uvBox: cellBox4(2, 0) },
  oxidizedSteel: { col: 3, row: 0, uvBox: cellBox4(3, 0) },
  darkIron: { col: 0, row: 1, uvBox: cellBox4(0, 1) },
  ochre: { col: 1, row: 1, uvBox: cellBox4(1, 1) },
  copper: { col: 2, row: 1, uvBox: cellBox4(2, 1) },
  rust: { col: 3, row: 1, uvBox: cellBox4(3, 1) },
  concreteLight: { col: 0, row: 2, uvBox: cellBox4(0, 2) },
  voidBlack: { col: 1, row: 2, uvBox: cellBox4(1, 2) },
  glassLens: { col: 2, row: 2, uvBox: cellBox4(2, 2) },
  concrete: { col: 3, row: 2, uvBox: cellBox4(3, 2) },
  crimsonPaint: { col: 0, row: 3, uvBox: cellBox4(0, 3) },
  emAmber: { col: 1, row: 3, uvBox: cellBox4(1, 3) },
  emCrimson: { col: 2, row: 3, uvBox: cellBox4(2, 3) },
  emIce: { col: 3, row: 3, uvBox: cellBox4(3, 3) },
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

async function buildPropAtlasTextures() {
  const size = PROP_ATLAS_SIZE;
  const cell = size / 4;
  const baseBuf = Buffer.alloc(size * size * 4);
  const mrBuf = Buffer.alloc(size * size * 4);
  const emBuf = Buffer.alloc(size * size * 4);

  const cObsidian = hexBytes('#0C0D10');
  const cRubber = hexBytes('#101115');
  const cGunmetal = hexBytes('#2C3037');
  const cOxSteel = hexBytes('#555B64');
  const cDarkIron = hexBytes('#17191E');
  const cOchre = hexBytes('#A47B3B');
  const cOchreBare = hexBytes('#3B3D42');
  const cCopper = hexBytes('#8A4D2D');
  const cVerdigris = hexBytes('#3A5247');
  const cRust = hexBytes('#682E18');
  const cConcreteLight = hexBytes('#575C64');
  const cVoid = hexBytes('#050507');
  const cLens = hexBytes('#0B1216');
  const cConcrete = hexBytes('#24282D');
  const cCrimsonPaint = hexBytes('#8A1B2A');
  const cAmber = hexBytes('#C87E28');
  const cCrimson = hexBytes('#C41830');
  const cIce = hexBytes('#9EB6C2');

  for (let y = 0; y < size; y++) {
    const row = Math.min(3, Math.floor(y / cell));
    const qy = y % cell;
    for (let x = 0; x < size; x++) {
      const qx = x % cell;
      const col = Math.min(3, Math.floor(x / cell));
      const idx = (y * size + x) * 4;

      const fine = hash2d(x, y) - 0.5;
      const grime = valueNoise2d(x, y, 9) - 0.5;
      const streak = (hash2d(Math.floor(x / 5), y) - 0.5) * 14;
      const scratchMask = hash2d(Math.floor(x / 7), y * 3) > 0.87 ? 1 : 0;
      const chipMask = grime < -0.21 || scratchMask > 0;

      let rgb = cObsidian;
      let rough = 0.86;
      let metal = 0.08;
      let em = [0, 0, 0];

      if (row === 0 && col === 0) {
        const scuff = grime * 8 + fine * 4 + scratchMask * 7;
        rgb = [cObsidian[0] + scuff, cObsidian[1] + scuff, cObsidian[2] + scuff];
        rough = Math.max(0.78, Math.min(0.92, 0.85 - scratchMask * 0.05 + grime * 0.08));
        metal = 0.1;
      } else if (row === 0 && col === 1) {
        const knurl = (qx + qy) % 4 === 0 ? -3 : 2;
        rgb = [cRubber[0] + knurl + fine * 3, cRubber[1] + knurl + fine * 3, cRubber[2] + knurl + fine * 3];
        rough = 0.88;
        metal = 0.03;
      } else if (row === 0 && col === 2) {
        const delta = streak * 0.7 + grime * 18 + scratchMask * 20;
        rgb = [cGunmetal[0] + delta, cGunmetal[1] + delta, cGunmetal[2] + delta];
        rough = Math.max(0.45, Math.min(0.64, 0.55 - scratchMask * 0.08 + grime * 0.1));
        metal = Math.max(0.7, Math.min(0.84, 0.78 - Math.max(0, -grime) * 0.08));
      } else if (row === 0 && col === 3) {
        const delta = streak + grime * 22 + scratchMask * 18;
        rgb = [cOxSteel[0] + delta, cOxSteel[1] + delta, cOxSteel[2] + delta];
        rough = Math.max(0.48, Math.min(0.68, 0.58 - scratchMask * 0.08 + grime * 0.1));
        metal = Math.max(0.68, Math.min(0.82, 0.76 - Math.max(0, -grime) * 0.08));
      } else if (row === 1 && col === 0) {
        const delta = grime * 14 + fine * 6 + scratchMask * 14;
        rgb = [cDarkIron[0] + delta, cDarkIron[1] + delta, cDarkIron[2] + delta];
        rough = Math.max(0.62, Math.min(0.8, 0.72 + grime * 0.1));
        metal = 0.72;
      } else if (row === 1 && col === 1) {
        if (chipMask) {
          const d = fine * 10 + streak * 0.5;
          rgb = [cOchreBare[0] + d, cOchreBare[1] + d, cOchreBare[2] + d];
          rough = 0.52;
          metal = 0.72;
        } else {
          const wear = grime * 22 + fine * 6;
          rgb = [cOchre[0] + wear, cOchre[1] + wear * 0.8, cOchre[2] + wear * 0.45];
          rough = 0.72;
          metal = 0.22;
        }
      } else if (row === 1 && col === 2) {
        if (grime < -0.18) {
          rgb = [cVerdigris[0] + fine * 8, cVerdigris[1] + fine * 8, cVerdigris[2] + fine * 8];
          rough = 0.76;
          metal = 0.28;
        } else {
          const delta = streak * 0.6 + grime * 18 + scratchMask * 14;
          rgb = [cCopper[0] + delta, cCopper[1] + delta * 0.65, cCopper[2] + delta * 0.45];
          rough = 0.52;
          metal = 0.76;
        }
      } else if (row === 1 && col === 3) {
        const delta = grime * 26 + fine * 12;
        rgb = [cRust[0] + delta, cRust[1] + delta * 0.55, cRust[2] + delta * 0.35];
        rough = 0.8;
        metal = 0.4;
      } else if (row === 2 && col === 0) {
        const pit = grime * 20 + fine * 9 - scratchMask * 14;
        rgb = [cConcreteLight[0] + pit, cConcreteLight[1] + pit, cConcreteLight[2] + pit];
        rough = 0.88;
        metal = 0.04;
      } else if (row === 2 && col === 1) {
        rgb = [cVoid[0] + fine * 2, cVoid[1] + fine * 2, cVoid[2] + fine * 2];
        rough = 0.94;
        metal = 0.05;
      } else if (row === 2 && col === 2) {
        rgb = cLens;
        rough = 0.14;
        metal = 0.24;
        const rim = qx < 6 || qy < 6 || qx > cell - 6 || qy > cell - 6;
        em = rim ? [14, 10, 4] : [4, 4, 5];
      } else if (row === 2 && col === 3) {
        const pit = grime * 18 + fine * 8 - scratchMask * 10;
        rgb = [cConcrete[0] + pit, cConcrete[1] + pit, cConcrete[2] + pit];
        rough = 0.91;
        metal = 0.04;
      } else if (row === 3 && col === 0) {
        if (chipMask) {
          const d = fine * 8 + streak * 0.4;
          rgb = [cOchreBare[0] + d, cOchreBare[1] + d, cOchreBare[2] + d];
          rough = 0.54;
          metal = 0.68;
        } else {
          const wear = grime * 20 + fine * 6;
          rgb = [cCrimsonPaint[0] + wear, cCrimsonPaint[1] + wear * 0.4, cCrimsonPaint[2] + wear * 0.4];
          rough = 0.7;
          metal = 0.14;
        }
      } else if (row === 3 && col === 1) {
        rgb = cAmber;
        em = cAmber;
        rough = 0.36;
        metal = 0.1;
      } else if (row === 3 && col === 2) {
        rgb = cCrimson;
        em = cCrimson;
        rough = 0.36;
        metal = 0.1;
      } else {
        rgb = cIce;
        em = cIce;
        rough = 0.34;
        metal = 0.08;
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
    }
  }

  const mkPng = (buf) =>
    sharp(buf, { raw: { width: size, height: size, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toBuffer();

  return {
    baseColorPng: await mkPng(baseBuf),
    mrPng: await mkPng(mrBuf),
    emissivePng: await mkPng(emBuf),
  };
}

// ---------------------------------------------------------------------------
// Procedural Hard-Surface Geometry Builder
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

class PartForge {
  constructor(id) {
    this.id = id;
    /** @type {Map<string, { part: string, mat: string, geos: THREE.BufferGeometry[] }>} */
    this.buckets = new Map();
  }

  add(part, mat, rawGeo, xform) {
    if (!MATERIAL_SPECS[mat]) throw new Error(`Unknown material key: ${mat}`);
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

  cyl(part, mat, rTop, rBot, h, seg = 12, xform, openEnded = false) {
    return this.add(part, mat, new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, openEnded), xform);
  }

  cone(part, mat, r, h, seg = 10, xform) {
    return this.add(part, mat, new THREE.ConeGeometry(r, h, seg, 1), xform);
  }

  sphere(part, mat, r, wSeg = 10, hSeg = 6, xform) {
    return this.add(part, mat, new THREE.SphereGeometry(r, wSeg, hSeg), xform);
  }

  torus(part, mat, r, tube, radialSeg = 5, tubularSeg = 14, xform) {
    return this.add(part, mat, new THREE.TorusGeometry(r, tube, radialSeg, tubularSeg), xform);
  }

  lathe(part, mat, pts, seg = 14, xform) {
    const vecs = pts.map(([x, y]) => new THREE.Vector2(x, y));
    return this.add(part, mat, new THREE.LatheGeometry(vecs, seg), xform);
  }

  extrude(part, mat, pts, depth, bevel = 0, holes = [], xform) {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const hPts of holes) {
      if (typeof hPts === 'function') {
        const p = new THREE.Path();
        hPts(p);
        shape.holes.push(p);
      } else {
        shape.holes.push(new THREE.Path(hPts.map(([x, y]) => new THREE.Vector2(x, y))));
      }
    }
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 12,
    });
    g.translate(0, 0, -depth / 2);
    return this.add(part, mat, g, xform);
  }

  tube(part, mat, pts, radius, tubularSeg = 12, radialSeg = 5, closed = false, xform) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return this.add(part, mat, new THREE.TubeGeometry(curve, tubularSeg, radius, radialSeg, closed), xform);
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
// 1. scifi_cable_spool.glb
// Heavy weathered-steel industrial cable drum with coiled matte-black cable
// ---------------------------------------------------------------------------
function buildCableSpool() {
  const f = new PartForge('scifi_cable_spool');
  const drumY = 0.48;
  const flangeR = 0.46;
  const halfW = 0.4;

  // Ground cradle / chock frame preventing roll
  for (const x of [-halfW, halfW]) {
    f.box('chock_skids', 'darkIron', 0.08, 0.055, 0.68, { p: [x, 0.0275, 0] });
    for (const z of [-0.26, 0.26]) {
      f.box('chock_wedges', 'rust', 0.09, 0.08, 0.12, {
        p: [x, 0.07, z],
        r: [z > 0 ? -0.35 : 0.35, 0, 0],
      });
    }
  }
  for (const z of [-0.3, 0.3]) {
    f.box('skid_tie_bars', 'gunmetal', halfW * 2 + 0.06, 0.032, 0.05, { p: [0, 0.016, z] });
  }

  // Twin heavy circular oxidized-steel flanges + rusted rim rings + 6 radial stiffening ribs
  for (const side of [-1, 1]) {
    const fx = side * halfW;
    f.cyl('spool_flanges', 'gunmetal', flangeR, flangeR, 0.042, 16, { p: [fx, drumY, 0], r: ALONG_X });
    f.torus('flange_rims', 'oxidizedSteel', flangeR, 0.02, 4, 16, {
      p: [fx, drumY, 0],
      r: [0, Math.PI / 2, 0],
    });
    f.cyl('axle_hubs', 'rust', 0.1, 0.11, 0.075, 10, { p: [fx + side * 0.025, drumY, 0], r: ALONG_X });
    f.cyl('axle_caps', 'ochre', 0.045, 0.045, 0.04, 8, { p: [fx + side * 0.065, drumY, 0], r: ALONG_X });

    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const rr = 0.26;
      f.box('flange_ribs', 'darkIron', 0.028, 0.28, 0.034, {
        p: [fx + side * 0.028, drumY + Math.cos(a) * rr, Math.sin(a) * rr],
        r: [a, 0, 0],
      });
    }
  }

  // Inner drum core & central oxidized steel axle shaft
  f.cyl('drum_core', 'darkIron', 0.18, 0.18, halfW * 2 - 0.02, 12, { p: [0, drumY, 0], r: ALONG_X });
  f.cyl('center_axle', 'oxidizedSteel', 0.036, 0.036, halfW * 2 + 0.19, 8, { p: [0, drumY, 0], r: ALONG_X });

  // Coiled matte-black industrial power cable (6 thick staggered coils)
  const coils = [
    { x: -0.28, r: 0.29, tube: 0.052 },
    { x: -0.17, r: 0.325, tube: 0.054 },
    { x: -0.055, r: 0.34, tube: 0.054 },
    { x: 0.06, r: 0.32, tube: 0.054 },
    { x: 0.175, r: 0.295, tube: 0.052 },
    { x: 0.285, r: 0.26, tube: 0.048 },
  ];
  for (const c of coils) {
    f.torus('cable_coils', 'rubber', c.r, c.tube, 5, 14, {
      p: [c.x, drumY, 0],
      r: [0, Math.PI / 2, 0],
    });
  }

  // Trailing power cable tail draped down through brass guide clamp onto the floor
  f.box('cable_guide_clamp', 'ochre', 0.07, 0.055, 0.09, { p: [0.22, 0.22, 0.38] });
  f.tube(
    'cable_tail',
    'rubber',
    [
      [0.24, 0.32, 0.26],
      [0.22, 0.22, 0.39],
      [0.24, 0.07, 0.5],
      [0.34, 0.036, 0.62],
      [0.48, 0.036, 0.56],
    ],
    0.036,
    10,
    5,
  );
  f.cyl('cable_plug', 'gunmetal', 0.046, 0.046, 0.09, 8, { p: [0.51, 0.042, 0.53], r: ALONG_X });
  f.cyl('plug_collar', 'ochre', 0.048, 0.048, 0.02, 8, { p: [0.47, 0.042, 0.55], r: ALONG_X });

  // High-voltage caution tag & pinpoint amber diode on front flange cheek
  f.box('voltage_tag', 'ochre', 0.02, 0.09, 0.14, { p: [halfW + 0.025, drumY + 0.22, 0.18] });
  f.box('status_led', 'emAmber', 0.022, 0.016, 0.022, { p: [halfW + 0.028, drumY + 0.22, 0.22] });

  return f;
}

// ---------------------------------------------------------------------------
// 2. scifi_floor_monitor.glb
// Angled brutalist stage/telemetry floor monitor wedge (ref-09)
// ---------------------------------------------------------------------------
function buildFloorMonitor() {
  const f = new PartForge('scifi_floor_monitor');
  const w = 0.82;

  const wedgePts = [
    [-0.28, 0.02],
    [0.28, 0.02],
    [0.28, 0.11],
    [-0.08, 0.42],
    [-0.28, 0.42],
  ];
  f.extrude('monitor_cabinet', 'obsidian', wedgePts, w, 0.012, [], { r: [0, Math.PI / 2, 0] });

  for (const side of [-1, 1]) {
    f.chamferBox('side_bumpers', 'darkIron', 0.045, 0.16, 0.44, 0.008, {
      p: [side * (w / 2 + 0.015), 0.11, -0.02],
    });
    f.box('grip_recess', 'voidBlack', 0.02, 0.055, 0.16, {
      p: [side * (w / 2 + 0.032), 0.11, -0.02],
    });
  }

  for (const fx of [-0.33, 0.33]) {
    for (const fz of [-0.21, 0.21]) {
      f.cyl('isolation_feet', 'rubber', 0.036, 0.04, 0.026, 8, { p: [fx, 0.013, fz] });
    }
  }

  const midY = (0.11 + 0.42) / 2;
  const midZ = (0.28 + -0.08) / 2;
  const faceRotX = -Math.atan2(0.36, 0.31);

  f.box('baffle_backing', 'voidBlack', 0.68, 0.36, 0.018, {
    p: [0, midY + 0.004, midZ + 0.005],
    r: [faceRotX, 0, 0],
  });
  f.box('baffle_frame_top', 'gunmetal', 0.72, 0.032, 0.036, {
    p: [0, 0.39, -0.045],
    r: [faceRotX, 0, 0],
  });
  f.box('baffle_frame_bot', 'gunmetal', 0.72, 0.032, 0.036, {
    p: [0, 0.14, 0.245],
    r: [faceRotX, 0, 0],
  });

  const conePts = [
    [0.0, -0.005],
    [0.04, -0.018],
    [0.09, -0.032],
    [0.125, -0.006],
    [0.132, 0.0],
  ];
  for (const sx of [-0.18, 0.18]) {
    f.lathe('speaker_cones', 'rubber', conePts, 14, {
      p: [sx, midY + 0.022, midZ + 0.026],
      r: [faceRotX + Math.PI / 2, 0, 0],
    });
    f.torus('speaker_rings', 'oxidizedSteel', 0.132, 0.01, 4, 14, {
      p: [sx, midY + 0.018, midZ + 0.022],
      r: [faceRotX, 0, 0],
    });
    f.sphere('speaker_domes', 'darkIron', 0.032, 8, 5, {
      p: [sx, midY + 0.01, midZ + 0.012],
    });
  }

  for (let i = -2; i <= 2; i++) {
    f.box('grille_bars', 'rust', 0.018, 0.36, 0.024, {
      p: [i * 0.14, midY + 0.028, midZ + 0.032],
      r: [faceRotX, 0, 0],
    });
  }

  // Minimalist dark-steel top telemetry plate + pinhole amber/crimson diodes (no glowing cyan bar)
  f.box('telemetry_bezel', 'darkIron', 0.28, 0.024, 0.06, { p: [0, 0.428, -0.18] });
  f.box('telemetry_strip', 'emAmber', 0.04, 0.01, 0.014, { p: [-0.04, 0.436, -0.18] });
  f.box('clip_led', 'emCrimson', 0.018, 0.012, 0.014, { p: [0.09, 0.436, -0.18] });

  f.box('rear_io_plate', 'oxidizedSteel', 0.26, 0.14, 0.018, { p: [0, 0.22, -0.288] });
  for (const px of [-0.07, 0.0, 0.07]) {
    f.cyl('rear_jacks', 'ochre', 0.018, 0.018, 0.026, 8, { p: [px, 0.22, -0.3], r: ALONG_Z });
  }
  return f;
}

// ---------------------------------------------------------------------------
// 3. scifi_conduit_pipe_bundle.glb
// Stained modular triple industrial conduit pipes with rusted/brass clamps (ref-31)
// ---------------------------------------------------------------------------
function buildConduitPipeBundle() {
  const f = new PartForge('scifi_conduit_pipe_bundle');
  const len = 2.0;

  // 3 Weathered concrete & soot-stained saddle plinths along X
  const saddleXs = [-0.78, 0.0, 0.78];
  for (const sx of saddleXs) {
    f.chamferBox('saddle_plinths', 'concrete', 0.18, 0.08, 0.56, 0.014, { p: [sx, 0.04, 0] });
    f.box('saddle_cradles', 'darkIron', 0.11, 0.14, 0.48, { p: [sx, 0.14, 0] });
  }

  // Pipe 1: Heavy main corroded iron/gunmetal pressure pipe
  const p1 = { y: 0.27, z: -0.09, r: 0.086 };
  f.cyl('main_pipe', 'gunmetal', p1.r, p1.r, len, 12, { p: [0, p1.y, p1.z], r: ALONG_X });
  for (const ex of [-len / 2 + 0.02, len / 2 - 0.02]) {
    f.cyl('pipe_flanges', 'rust', p1.r + 0.032, p1.r + 0.032, 0.04, 12, {
      p: [ex, p1.y, p1.z],
      r: ALONG_X,
    });
  }

  // Pipe 2: Medium rusted-steel auxiliary conduit
  const p2 = { y: 0.25, z: 0.11, r: 0.058 };
  f.cyl('aux_pipe', 'oxidizedSteel', p2.r, p2.r, len, 10, { p: [0, p2.y, p2.z], r: ALONG_X });
  for (const ex of [-len / 2 + 0.02, len / 2 - 0.02]) {
    f.cyl('pipe_flanges', 'darkIron', p2.r + 0.026, p2.r + 0.026, 0.038, 10, {
      p: [ex, p2.y, p2.z],
      r: ALONG_X,
    });
  }

  // Pipe 3: Tarnished copper coolant line nestled above-between pipes 1 & 2
  const p3 = { y: 0.37, z: 0.02, r: 0.036 };
  f.cyl('coolant_pipe', 'copper', p3.r, p3.r, len, 8, { p: [0, p3.y, p3.z], r: ALONG_X });
  for (const ex of [-len / 2 + 0.02, len / 2 - 0.02]) {
    f.cyl('pipe_flanges', 'ochre', p3.r + 0.02, p3.r + 0.02, 0.034, 8, { p: [ex, p3.y, p3.z], r: ALONG_X });
  }

  // Heavy brass & rusted steel clamp collars + iron bolts at each saddle
  for (const sx of saddleXs) {
    f.cyl('brass_clamps', 'ochre', p1.r + 0.016, p1.r + 0.016, 0.068, 12, {
      p: [sx, p1.y, p1.z],
      r: ALONG_X,
    });
    f.cyl('brass_clamps', 'rust', p2.r + 0.015, p2.r + 0.015, 0.068, 10, {
      p: [sx, p2.y, p2.z],
      r: ALONG_X,
    });
    f.cyl('steel_clamps', 'darkIron', p3.r + 0.014, p3.r + 0.014, 0.068, 8, {
      p: [sx, p3.y, p3.z],
      r: ALONG_X,
    });

    f.box('clamp_bridges', 'darkIron', 0.075, 0.028, 0.44, { p: [sx, 0.375, 0.01] });
    for (const bz of [-0.19, 0.21]) {
      f.cyl('clamp_bolts', 'oxidizedSteel', 0.014, 0.014, 0.04, 6, { p: [sx, 0.39, bz] });
    }
  }

  // Caged analog pressure gauge housing & rusted valve wheel
  f.chamferBox('telemetry_pod', 'darkIron', 0.16, 0.14, 0.09, 0.01, { p: [0, 0.26, 0.22] });
  f.cyl('analog_dial_bezel', 'ochre', 0.045, 0.045, 0.02, 10, { p: [-0.015, 0.27, 0.265], r: ALONG_Z });
  f.box('valve_led', 'emAmber', 0.018, 0.018, 0.014, { p: [0.052, 0.29, 0.266] });

  f.cyl('valve_stem', 'oxidizedSteel', 0.016, 0.016, 0.09, 6, { p: [0.22, 0.42, 0.02] });
  f.torus('valve_wheel', 'crimsonPaint', 0.075, 0.014, 4, 12, { p: [0.22, 0.465, 0.02], r: ALONG_Z });
  f.box('valve_spokes', 'ochre', 0.14, 0.012, 0.014, { p: [0.22, 0.465, 0.02] });
  f.box('valve_spokes', 'ochre', 0.014, 0.012, 0.14, { p: [0.22, 0.465, 0.02] });

  return f;
}

// ---------------------------------------------------------------------------
// 4. scifi_holo_beacon.glb
// Rugged industrial site strobe / caged sodium survey tripod (no cyan holo-orb)
// ---------------------------------------------------------------------------
function buildHoloBeacon() {
  const f = new PartForge('scifi_holo_beacon');
  const hubY = 0.64;

  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + Math.PI / 6;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const footPos = [cos * 0.34, 0.02, sin * 0.34];
    const kneePos = [cos * 0.21, 0.34, sin * 0.21];
    const hubPos = [cos * 0.09, hubY, sin * 0.09];

    f.cyl('tripod_feet', 'concrete', 0.05, 0.06, 0.04, 8, { p: [footPos[0], 0.02, footPos[2]] });
    f.strut('tripod_lower_legs', 'oxidizedSteel', footPos, kneePos, 0.02, 8);
    f.strut('tripod_upper_legs', 'darkIron', kneePos, hubPos, 0.026, 8);
    f.strut('tripod_braces', 'rust', kneePos, [0, 0.36, 0], 0.012, 6);
  }

  f.cyl('tripod_hub', 'darkIron', 0.11, 0.125, 0.1, 8, { p: [0, hubY, 0] });
  f.cyl('lower_collar', 'gunmetal', 0.052, 0.052, 0.06, 8, { p: [0, 0.36, 0] });
  f.chamferBox('battery_pack', 'obsidian', 0.14, 0.2, 0.14, 0.012, { p: [0, 0.48, 0] });
  f.box('battery_latch', 'ochre', 0.152, 0.03, 0.06, { p: [0, 0.48, 0] });
  f.box('battery_charge_slit', 'emAmber', 0.016, 0.04, 0.014, { p: [0, 0.52, 0.072] });

  f.cyl('center_mast', 'oxidizedSteel', 0.032, 0.036, 0.36, 10, { p: [0, 0.84, 0] });
  f.cyl('mast_lock_ring', 'rust', 0.048, 0.048, 0.035, 10, { p: [0, 0.74, 0] });

  const headY = 1.08;
  f.box('gimbal_base', 'darkIron', 0.22, 0.034, 0.1, { p: [0, 0.99, 0] });
  for (const side of [-1, 1]) {
    f.box('gimbal_arms', 'darkIron', 0.032, 0.16, 0.09, { p: [side * 0.11, 1.06, 0] });
    f.cyl('gimbal_pivots', 'oxidizedSteel', 0.026, 0.026, 0.04, 8, {
      p: [side * 0.125, headY, 0],
      r: ALONG_X,
    });
  }

  // Heavy hooded industrial sodium flood/beacon head with protective wire guard
  const pitch = -0.22;
  f.cyl('emitter_shroud', 'obsidian', 0.108, 0.118, 0.25, 8, {
    p: [0, headY, 0],
    r: [Math.PI / 2 + pitch, 0, 0],
  });
  f.cyl('emitter_collar', 'rust', 0.12, 0.12, 0.06, 8, {
    p: [0, headY + 0.015, 0.07],
    r: [Math.PI / 2 + pitch, 0, 0],
  });

  // Smoked glass Fresnel lens + recessed amber filament + steel guard crossbars
  f.torus('optic_bezel', 'darkIron', 0.09, 0.015, 5, 16, {
    p: [0, headY + 0.026, 0.12],
    r: [pitch, 0, 0],
  });
  f.cyl('optic_housing', 'glassLens', 0.08, 0.08, 0.022, 14, {
    p: [0, headY + 0.024, 0.112],
    r: [Math.PI / 2 + pitch, 0, 0],
  });
  f.sphere('optic_core', 'emAmber', 0.04, 10, 8, {
    p: [0, headY + 0.024, 0.112],
  });
  f.box('lens_guard_h', 'darkIron', 0.18, 0.014, 0.014, {
    p: [0, headY + 0.028, 0.14],
    r: [pitch, 0, 0],
  });
  f.box('lens_guard_v', 'darkIron', 0.014, 0.18, 0.014, {
    p: [0, headY + 0.028, 0.14],
    r: [pitch, 0, 0],
  });

  // Industrial whip antennas (no glowing tips) + rear crimson strobe
  for (const side of [-1, 1]) {
    f.strut(
      'telemetry_antennas',
      'oxidizedSteel',
      [side * 0.07, headY + 0.06, -0.05],
      [side * 0.14, headY + 0.28, -0.14],
      0.007,
      6,
    );
  }
  f.box('rear_strobe', 'emCrimson', 0.036, 0.018, 0.018, { p: [0, headY + 0.03, -0.122] });

  return f;
}

// ---------------------------------------------------------------------------
// 5. scifi_cryo_canister.glb
// Weathered, pressurized industrial gas/coolant tank (no sterile white/neon cryo rings)
// ---------------------------------------------------------------------------
function buildCryoCanister() {
  const f = new PartForge('scifi_cryo_canister');

  // Heavy octagonal dark-iron skid base + rusted bumper feet
  f.cyl('base_skid', 'darkIron', 0.28, 0.3, 0.09, 8, { p: [0, 0.045, 0] });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    f.chamferBox('skid_feet', 'rust', 0.11, 0.065, 0.11, 0.01, {
      p: [Math.cos(a) * 0.26, 0.035, Math.sin(a) * 0.26],
      r: [0, a, 0],
    });
  }

  // Pitted oxidized steel pressure vessel + weathered hazard band + heavy iron ribs
  f.cyl('tank_body', 'oxidizedSteel', 0.23, 0.23, 0.84, 16, { p: [0, 0.51, 0] });
  f.cyl('hazard_band', 'ochre', 0.234, 0.234, 0.16, 16, { p: [0, 0.32, 0] });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    f.box('tank_ribs', 'darkIron', 0.036, 0.78, 0.042, {
      p: [Math.cos(a) * 0.235, 0.5, Math.sin(a) * 0.235],
      r: [0, -a, 0],
    });
  }

  // Heavy bolted mid-torso rust/iron pressure collar
  f.cyl('pressure_collar', 'darkIron', 0.265, 0.265, 0.11, 16, { p: [0, 0.64, 0] });
  f.cyl('collar_trim', 'rust', 0.272, 0.272, 0.024, 16, { p: [0, 0.64, 0] });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    f.cyl('collar_bolts', 'oxidizedSteel', 0.014, 0.014, 0.024, 6, {
      p: [Math.cos(a) * 0.25, 0.702, Math.sin(a) * 0.25],
    });
  }

  // Tarnished brass pressure manifold & copper equalization vent tube
  f.chamferBox('relief_manifold', 'ochre', 0.08, 0.1, 0.08, 0.01, { p: [0.24, 0.64, 0] });
  f.tube(
    'equalization_pipe',
    'copper',
    [
      [0.26, 0.64, 0.0],
      [0.31, 0.52, 0.04],
      [0.31, 0.24, 0.04],
      [0.26, 0.12, 0.0],
    ],
    0.018,
    10,
    5,
  );

  // Recessed armored sight-glass slit with restrained ice indicator
  f.box('sight_bezel', 'darkIron', 0.085, 0.34, 0.036, { p: [0, 0.44, 0.232] });
  f.box('sight_glass', 'glassLens', 0.042, 0.28, 0.02, { p: [0, 0.44, 0.244] });
  f.box('cryo_fill_bar', 'emIce', 0.016, 0.14, 0.014, { p: [0, 0.38, 0.25] });

  // Corroded iron neck collar & armored valve guard cage (replaces glowing frosted/cyan rings)
  f.cyl('tank_neck', 'rust', 0.215, 0.228, 0.12, 16, { p: [0, 0.99, 0] });
  f.torus('neck_weld_rim', 'darkIron', 0.232, 0.026, 5, 16, { p: [0, 0.935, 0], r: ALONG_Z });

  f.cyl('upper_dome', 'gunmetal', 0.14, 0.22, 0.12, 14, { p: [0, 1.11, 0] });
  f.cyl('valve_cap', 'darkIron', 0.095, 0.11, 0.09, 10, { p: [0, 1.21, 0] });
  f.torus('cap_guard_ring', 'ochre', 0.096, 0.012, 4, 12, { p: [0, 1.175, 0], r: ALONG_Z });
  for (const side of [-1, 1]) {
    f.box('top_handles', 'darkIron', 0.034, 0.1, 0.16, { p: [side * 0.16, 1.16, 0] });
  }

  return f;
}

// ---------------------------------------------------------------------------
// 6. scifi_warning_bollard.glb
// Battered dark-concrete bollard with matte painted hazard collar & hooded slit
// ---------------------------------------------------------------------------
function buildWarningBollard() {
  const f = new PartForge('scifi_warning_bollard');

  // Heavy rusted steel anchor baseplate + 4 corner anchor bolts
  f.chamferBox('anchor_plate', 'darkIron', 0.44, 0.055, 0.44, 0.012, { p: [0, 0.0275, 0] });
  for (const bx of [-0.16, 0.16]) {
    for (const bz of [-0.16, 0.16]) {
      f.cyl('anchor_bolts', 'rust', 0.018, 0.018, 0.03, 6, { p: [bx, 0.065, bz] });
    }
  }

  // Tapered octagonal dark-concrete core + weathered concrete crown
  f.cyl('concrete_core', 'concrete', 0.155, 0.185, 0.74, 8, {
    p: [0, 0.425, 0],
    r: [0, Math.PI / 8, 0],
  });
  f.cyl('concrete_crown', 'concreteLight', 0.125, 0.155, 0.075, 8, {
    p: [0, 0.83, 0],
    r: [0, Math.PI / 8, 0],
  });

  // Heavy dark-iron protective brow hood & single hooded amber/crimson slits
  f.chamferBox('brow_hood', 'darkIron', 0.29, 0.065, 0.29, 0.012, { p: [0, 0.9, 0] });
  f.box('beacon_crimson_slit', 'emCrimson', 0.1, 0.016, 0.014, { p: [0, 0.892, 0.145] });
  f.box('beacon_amber_slit', 'emAmber', 0.1, 0.016, 0.014, { p: [0, 0.892, -0.145] });

  // Side rusted steel scuff-guard rails
  for (const sx of [-0.175, 0.175]) {
    f.box('scuff_guards', 'rust', 0.034, 0.56, 0.065, { p: [sx, 0.36, 0] });
  }

  // Matte painted industrial hazard collar (chipped crimsonPaint & ochre, zero neon glow)
  const hy = 0.62;
  f.cyl('hazard_collar', 'voidBlack', 0.168, 0.174, 0.16, 8, {
    p: [0, hy, 0],
    r: [0, Math.PI / 8, 0],
  });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const isCrimson = i % 2 === 0;
    const r = 0.162;
    f.box('hazard_strips', isCrimson ? 'crimsonPaint' : 'ochre', 0.092, 0.088, 0.014, {
      p: [Math.sin(a) * r, hy, Math.cos(a) * r],
      r: [0, a, 0],
    });
  }

  return f;
}

// ---------------------------------------------------------------------------
// 7. scifi_patch_cable_rack.glb
// Compact weathered technician patch-cable rack with pinpoint diodes (ref-15)
// ---------------------------------------------------------------------------
function buildPatchCableRack() {
  const f = new PartForge('scifi_patch_cable_rack');
  const w = 0.84;
  const d = 0.46;

  f.chamferBox('rack_base', 'darkIron', w, 0.07, d, 0.012, { p: [0, 0.075, 0] });
  for (const fx of [-0.34, 0.34]) {
    for (const fz of [-0.16, 0.16]) {
      f.cyl('caster_feet', 'rubber', 0.038, 0.042, 0.04, 8, { p: [fx, 0.02, fz] });
    }
  }

  for (const sx of [-w / 2 + 0.035, w / 2 - 0.035]) {
    f.box('side_rails', 'obsidian', 0.065, 1.24, d - 0.04, { p: [sx, 0.72, 0] });
    f.box('rack_pillars', 'oxidizedSteel', 0.028, 1.22, 0.04, {
      p: [sx + (sx < 0 ? 0.02 : -0.02), 0.72, d / 2 - 0.04],
    });
  }
  f.box('top_hood', 'darkIron', w, 0.06, d - 0.02, { p: [0, 1.35, 0] });
  f.box('rear_panel', 'voidBlack', w - 0.12, 1.18, 0.04, { p: [0, 0.72, -d / 2 + 0.04] });

  f.chamferBox('lower_module', 'obsidian', w - 0.14, 0.44, d - 0.1, 0.01, { p: [0, 0.36, 0.01] });
  f.box('lower_bezel', 'rust', w - 0.16, 0.03, 0.03, { p: [0, 0.56, d / 2 - 0.03] });
  for (let i = 0; i < 4; i++) {
    f.cyl('rotary_knobs', 'oxidizedSteel', 0.024, 0.024, 0.032, 8, {
      p: [-0.21 + i * 0.11, 0.32, d / 2 - 0.02],
      r: ALONG_Z,
    });
  }
  f.box('power_switch', 'emAmber', 0.024, 0.034, 0.018, { p: [0.24, 0.32, d / 2 - 0.03] });

  const bayConfigs = [
    { y: 0.78, z: 0.03, tilt: -0.22 },
    { y: 1.1, z: 0.0, tilt: -0.16 },
  ];
  for (const bay of bayConfigs) {
    f.chamferBox('patch_bays', 'darkIron', w - 0.14, 0.25, 0.34, 0.01, {
      p: [0, bay.y, bay.z],
      r: [bay.tilt, 0, 0],
    });
    for (let c = 0; c < 5; c++) {
      const jx = -0.24 + c * 0.12;
      f.cyl('jack_bushings', c % 2 === 0 ? 'oxidizedSteel' : 'ochre', 0.014, 0.014, 0.03, 6, {
        p: [jx, bay.y - 0.04, bay.z + 0.175],
        r: [Math.PI / 2 + bay.tilt, 0, 0],
      });
      // Sparse pinpoint status diodes on even jacks only
      if (c % 2 === 0) {
        f.box('pinpoint_leds', 'emIce', 0.01, 0.01, 0.012, {
          p: [jx, bay.y + 0.055, bay.z + 0.162],
          r: [bay.tilt, 0, 0],
        });
      }
    }
  }
  f.box('sync_led', 'emCrimson', 0.014, 0.014, 0.014, { p: [0.29, 1.15, 0.162], r: [-0.16, 0, 0] });

  const cableRoutes = [
    [
      [-0.24, 1.06, 0.18],
      [-0.26, 0.88, 0.31],
      [-0.12, 0.74, 0.21],
    ],
    [
      [-0.12, 1.06, 0.18],
      [0.02, 0.84, 0.34],
      [0.12, 0.74, 0.21],
    ],
    [
      [0.0, 1.06, 0.18],
      [0.16, 0.89, 0.29],
      [0.24, 0.74, 0.21],
    ],
    [
      [-0.24, 0.74, 0.21],
      [-0.18, 0.52, 0.31],
      [-0.06, 0.45, 0.21],
    ],
    [
      [0.12, 1.06, 0.18],
      [-0.04, 0.92, 0.27],
      [-0.12, 0.45, 0.21],
    ],
  ];
  for (let i = 0; i < cableRoutes.length; i++) {
    f.tube('patch_cables', i % 2 === 0 ? 'rubber' : 'gunmetal', cableRoutes[i], 0.013, 10, 5);
  }

  f.tube(
    'gooseneck_lamp',
    'oxidizedSteel',
    [
      [0.3, 1.38, -0.06],
      [0.32, 1.56, 0.08],
      [0.18, 1.58, 0.24],
      [0.06, 1.48, 0.28],
    ],
    0.016,
    10,
    5,
  );
  f.cone('lamp_hood', 'darkIron', 0.075, 0.12, 8, { p: [0.04, 1.46, 0.28], r: [0.22, 0, 0.2] });
  f.sphere('lamp_bulb', 'emAmber', 0.032, 6, 4, { p: [0.03, 1.42, 0.28] });

  return f;
}

// ---------------------------------------------------------------------------
// 8. scifi_vent_grate_box.glb
// Heavy hexagonal-perforated rusted-steel industrial exhaust housing (ref-18)
// ---------------------------------------------------------------------------
function buildVentGrateBox() {
  const f = new PartForge('scifi_vent_grate_box');
  const w = 1.08;
  const h = 0.94;
  const d = 0.88;

  for (const sx of [-0.4, 0.4]) {
    f.chamferBox('floor_skids', 'concrete', 0.18, 0.08, d + 0.06, 0.012, { p: [sx, 0.04, 0] });
  }

  f.box('cabinet_back', 'darkIron', w, h, 0.48, { p: [0, 0.55, -0.18] });
  f.box('cabinet_top', 'gunmetal', w, 0.12, 0.42, { p: [0, 0.96, 0.21] });
  f.box('cabinet_bot', 'gunmetal', w, 0.12, 0.42, { p: [0, 0.14, 0.21] });
  for (const sx of [-w / 2 + 0.06, w / 2 - 0.06]) {
    f.box('cabinet_sides', 'gunmetal', 0.12, h - 0.24, 0.42, { p: [sx, 0.55, 0.21] });
  }

  f.box('turbine_cavity', 'voidBlack', w - 0.24, h - 0.24, 0.04, { p: [0, 0.55, 0.08] });
  f.cyl('turbine_hub', 'rust', 0.13, 0.13, 0.14, 10, { p: [0, 0.55, 0.15], r: ALONG_Z });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    f.box('turbine_blades', 'oxidizedSteel', 0.085, 0.24, 0.018, {
      p: [Math.cos(a) * 0.22, 0.55 + Math.sin(a) * 0.22, 0.15],
      r: [0.38, 0, a + Math.PI / 2],
    });
  }
  f.box('pilot_slit', 'emAmber', 0.06, 0.016, 0.02, { p: [0, 0.55, 0.225] });

  const plateW = 0.86;
  const plateH = 0.72;
  const outerRect = [
    [-plateW / 2, -plateH / 2],
    [plateW / 2, -plateH / 2],
    [plateW / 2, plateH / 2],
    [-plateW / 2, plateH / 2],
  ];
  const hexHoles = [];
  const hexR = 0.072;
  const cols = 4;
  const rows = 3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = (c - (cols - 1) / 2) * 0.185 + (r % 2 === 1 ? 0.046 : -0.046);
      const cy = (r - (rows - 1) / 2) * 0.175;
      const hole = [];
      for (let k = 0; k < 6; k++) {
        const a = -(k * Math.PI) / 3 + Math.PI / 6;
        hole.push([cx + Math.cos(a) * hexR, cy + Math.sin(a) * hexR]);
      }
      hexHoles.push(hole);
    }
  }
  f.extrude('hex_grate', 'oxidizedSteel', outerRect, 0.028, 0, hexHoles, { p: [0, 0.55, 0.39] });

  f.box('front_flange_top', 'darkIron', w + 0.04, 0.055, 0.055, { p: [0, 0.99, 0.41] });
  f.box('front_flange_bot', 'darkIron', w + 0.04, 0.055, 0.055, { p: [0, 0.11, 0.41] });
  for (const sx of [-w / 2, w / 2]) {
    f.box('front_flange_sides', 'darkIron', 0.055, h - 0.04, 0.055, { p: [sx, 0.55, 0.41] });
  }
  for (const gx of [-0.47, 0.47]) {
    for (const gy of [0.15, 0.95]) {
      f.cyl('flange_bolts', 'rust', 0.016, 0.016, 0.03, 6, { p: [gx, gy, 0.44], r: ALONG_Z });
    }
  }

  for (const side of [-1, 1]) {
    const lx = side * (w / 2 + 0.01);
    f.box('louver_frames', 'darkIron', 0.03, 0.44, 0.44, { p: [lx, 0.56, -0.14] });
    for (let s = 0; s < 4; s++) {
      f.box('louver_slats', 'oxidizedSteel', 0.038, 0.026, 0.38, {
        p: [lx + side * 0.008, 0.41 + s * 0.095, -0.14],
        r: [0, 0, side * 0.45],
      });
    }
  }

  f.chamferBox('top_hatch', 'oxidizedSteel', 0.52, 0.045, 0.36, 0.01, { p: [0, 1.035, -0.14] });
  f.box('hatch_latch', 'ochre', 0.09, 0.035, 0.045, { p: [0, 1.055, 0.03] });
  f.box('serial_plate', 'rust', 0.14, 0.016, 0.05, { p: [0.36, 1.03, 0.25] });

  f.cyl('rear_duct', 'gunmetal', 0.26, 0.26, 0.14, 12, { p: [0, 0.55, -0.46], r: ALONG_Z });
  f.cyl('rear_duct_ring', 'rust', 0.295, 0.295, 0.036, 12, { p: [0, 0.55, -0.52], r: ALONG_Z });

  return f;
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'scifi_cable_spool', build: buildCableSpool },
  { id: 'scifi_floor_monitor', build: buildFloorMonitor },
  { id: 'scifi_conduit_pipe_bundle', build: buildConduitPipeBundle },
  { id: 'scifi_holo_beacon', build: buildHoloBeacon },
  { id: 'scifi_cryo_canister', build: buildCryoCanister },
  { id: 'scifi_warning_bollard', build: buildWarningBollard },
  { id: 'scifi_patch_cable_rack', build: buildPatchCableRack },
  { id: 'scifi_vent_grate_box', build: buildVentGrateBox },
];

// ---------------------------------------------------------------------------
// glTF-Transform Export, Meshopt Compression & Validation
// ---------------------------------------------------------------------------
async function exportAndOptimize(entry, io, tmpDir, atlas) {
  const forge = entry.build();
  forge.groundCenter();
  const { parts } = forge.buildParts();

  const doc = new Document();
  const buffer = doc.createBuffer(entry.id);
  const emissiveExt = doc.createExtension(KHRMaterialsEmissiveStrength);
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
  const emTex = doc
    .createTexture(`${entry.id}_emissive`)
    .setImage(atlas.emissivePng)
    .setMimeType('image/png');
  const strength = emissiveExt.createEmissiveStrength().setEmissiveStrength(1.0);
  const atlasMat = doc
    .createMaterial('prop_industrial_atlas')
    .setBaseColorFactor([1, 1, 1, 1])
    .setRoughnessFactor(1.0)
    .setMetallicFactor(1.0)
    .setBaseColorTexture(baseTex)
    .setMetallicRoughnessTexture(mrTex)
    .setEmissiveFactor([1, 1, 1])
    .setEmissiveTexture(emTex)
    .setExtension('KHR_materials_emissive_strength', strength);

  const remappedGeos = [];
  for (const part of parts) {
    const geo = part.geo;
    const uvAttr = geo.attributes.uv;
    const cellInfo = MATERIAL_SPECS[part.mat];
    if (!cellInfo) throw new Error(`Missing atlas cell for "${part.mat}"`);
    const [u0, v0, u1, v1] = cellInfo.uvBox;
    for (let i = 0; i < uvAttr.count; i++) {
      const rawU = uvAttr.getX(i);
      const rawV = uvAttr.getY(i);
      const nu = rawU - Math.floor(rawU);
      const nv = rawV - Math.floor(rawV);
      uvAttr.setXY(i, u0 + nu * (u1 - u0), v0 + nv * (v1 - v0));
    }
    remappedGeos.push(geo);
  }
  const merged = remappedGeos.length === 1 ? remappedGeos[0] : mergeGeometries(remappedGeos, false);
  if (remappedGeos.length > 1) for (const g of remappedGeos) g.dispose();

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

  const finalDoc = await io.read(outPath);
  const report = inspect(finalDoc);
  const tris = Math.round(report.scenes.properties.reduce((sum, s) => sum + s.renderVertexCount / 3, 0));
  const materials = report.materials.properties.length;
  const bytes = fs.statSync(outPath).size;
  const minY = report.scenes.properties[0]?.bboxMin[1] ?? 0;

  if (tris > TRI_BUDGET) {
    throw new Error(`${entry.id}: ${tris} tris exceeds prop budget (${TRI_BUDGET})`);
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
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const atlas = await buildPropAtlasTextures();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-props-scifi-'));
process.on('exit', () => fs.rmSync(tmpDir, { recursive: true, force: true }));

const results = [];
for (const entry of CATALOG) {
  const res = await exportAndOptimize(entry, io, tmpDir, atlas);
  results.push(res);
  console.log(
    `[forge-props-scifi] ${res.file} | ${res.tris}/${TRI_BUDGET} tris | ${res.materials} mats | ${res.kb} KB | minY=${res.minY} | valid=${res.valid}`,
  );
}

console.log(`\n[forge-props-scifi] Forged and validated ${results.length} sci-fi prop GLBs.`);
