#!/usr/bin/env node
/**
 * Deterministic Hard-Surface Sci-Fi Enemy GLB Forge (Batch B: Collex-dgt.7–12).
 *
 * Generates 6 multi-part, PBR-authored, meshopt-compressed enemy GLBs:
 *  - public/assets/enemies/tesla_zealot.glb         (ref-67)
 *  - public/assets/enemies/four_armed_enforcer.glb  (ref-68)
 *  - public/assets/enemies/hex_dome_trooper.glb     (ref-69)
 *  - public/assets/enemies/head_tank_trooper.glb    (ref-70)
 *  - public/assets/enemies/cyber_skull_husk.glb     (ref-72)
 *  - public/assets/enemies/chitin_visor_stalker.glb (ref-73)
 *
 * Pipeline: Three.js BufferGeometry -> THREE.GLTFExporter (.glb)
 *        -> npx gltf-transform optimize --compress meshopt
 *        -> npx gltf-transform validate (0 errors)
 *
 * Strictly <= 4,000 tris each, ground-center pivot, +Y up, +Z front,
 * zero medieval tropes, bound to MOOD.md & DESIGN.md tokens.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { exportGrittyAtlasGlb, GLASS_PALETTE, OPTIC_PALETTE, SURFACE_PALETTE } from './lib/gritty-atlas.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'enemies');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');
const ASSET_LINT = path.join(ROOT, 'scripts', 'asset-lint.mjs');
const TRI_BUDGET = 4000;

// ---------------------------------------------------------------------------
// Deterministic PRNG & Geometry Builder
// ---------------------------------------------------------------------------
function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedStr) {
  let a = hashString(seedStr) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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
    this.rng = createRng(id);
    /** @type {Map<string, { part: string, mat: string, geos: THREE.BufferGeometry[] }>} */
    this.buckets = new Map();
  }

  add(part, mat, rawGeo, xform) {
    if (!SURFACE_PALETTE[mat] && !OPTIC_PALETTE[mat] && !GLASS_PALETTE[mat]) {
      throw new Error(`Unknown material key: ${mat}`);
    }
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

  cyl(part, mat, rTop, rBot, h, seg = 10, xform) {
    return this.add(part, mat, new THREE.CylinderGeometry(rTop, rBot, h, seg, 1), xform);
  }

  cone(part, mat, r, h, seg = 10, xform) {
    return this.add(part, mat, new THREE.ConeGeometry(r, h, seg, 1), xform);
  }

  sphere(part, mat, r, wSeg = 12, hSeg = 8, xform) {
    return this.add(part, mat, new THREE.SphereGeometry(r, wSeg, hSeg), xform);
  }

  torus(part, mat, r, tube, radialSeg = 6, tubularSeg = 14, xform) {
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
      curveSegments: 10,
    });
    g.translate(0, 0, -depth / 2);
    return this.add(part, mat, g, xform);
  }

  tube(part, mat, pts, radius, tubularSeg = 10, radialSeg = 5, closed = false, xform) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return this.add(part, mat, new THREE.TubeGeometry(curve, tubularSeg, radius, radialSeg, closed), xform);
  }

  /** Tapered limb/strut connecting exact 3D points A -> B. */
  limb(part, mat, a, b, rA, rB, seg = 8) {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const len = dir.length();
    if (len < 1e-5) return this;
    const mid = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const g = new THREE.CylinderGeometry(rB, rA, len, seg, 1);
    g.applyQuaternion(q);
    g.translate(mid.x, mid.y, mid.z);
    return this.add(part, mat, g);
  }

  /** Ground-center pivot: center X and Z at 0, lowest Y at 0. */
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
}

// ---------------------------------------------------------------------------
// 1. TESLA ZEALOT (ref-67): Corroded ochre-rust dorsal coils + pinpoint arc filaments
// ---------------------------------------------------------------------------
function buildTeslaZealot() {
  const f = new PartForge('tesla_zealot');

  for (const s of [-1, 1]) {
    f.chamferBox('boots', 'rubberGrime', 0.12, 0.09, 0.24, 0.01, { p: [s * 0.14, 0.045, 0.03] });
    f.limb('shins', 'charredObsidian', [s * 0.14, 0.08, 0], [s * 0.14, 0.54, 0.01], 0.052, 0.068, 8);
    f.box('shin_guards', 'weatheredConcrete', 0.085, 0.3, 0.055, { p: [s * 0.14, 0.31, 0.055] });
    f.cyl('knee_joints', 'tarnishedTitanium', 0.055, 0.055, 0.08, 8, {
      p: [s * 0.14, 0.54, 0.01],
      r: [0, 0, Math.PI / 2],
    });
    f.limb('thighs', 'charredObsidian', [s * 0.14, 0.54, 0.01], [s * 0.14, 0.96, 0], 0.066, 0.082, 8);
  }

  f.chamferBox('pelvis', 'charredObsidian', 0.32, 0.16, 0.21, 0.015, { p: [0, 1.0, 0] });
  f.cyl('abdomen_core', 'rubberGrime', 0.13, 0.115, 0.24, 8, { p: [0, 1.18, 0] });
  f.chamferBox('chest_carapace', 'weatheredConcrete', 0.38, 0.36, 0.24, 0.02, { p: [0, 1.42, 0.01] });
  f.chamferBox('spine_housing', 'oxidizedIron', 0.18, 0.42, 0.14, 0.015, { p: [0, 1.38, -0.12] });

  for (const [nx, ny, nz] of [
    [-0.12, 1.5, 0.13],
    [0.12, 1.5, 0.13],
    [-0.08, 1.35, 0.135],
    [0.08, 1.35, 0.135],
    [0, 1.43, 0.135],
  ]) {
    f.cyl('dermal_ports', 'charredObsidian', 0.02, 0.02, 0.02, 8, {
      p: [nx, ny, nz],
      r: [Math.PI / 2, 0, 0],
    });
    f.sphere('dermal_nodes', 'emCyan', 0.01, 6, 5, { p: [nx, ny, nz + 0.008] });
  }

  f.cyl('neck', 'rubberGrime', 0.055, 0.068, 0.12, 8, { p: [0, 1.63, 0] });
  f.chamferBox('cranium', 'bonePorcelain', 0.18, 0.22, 0.21, 0.022, { p: [0, 1.76, 0.02] });
  f.chamferBox('jaw_plate', 'weatheredConcrete', 0.13, 0.09, 0.16, 0.012, { p: [0, 1.66, 0.05] });
  f.box('cranial_cap', 'charredObsidian', 0.17, 0.08, 0.16, { p: [0, 1.81, -0.04] });
  f.box('forehead_emblem', 'emCyan', 0.028, 0.028, 0.02, {
    p: [0, 1.82, 0.126],
    r: [0, 0, Math.PI / 4],
  });
  f.sphere('cyan_optic', 'emCyan', 0.02, 8, 6, { p: [0.046, 1.75, 0.12] });
  f.cyl('dark_optic', 'darkGlass', 0.026, 0.026, 0.025, 8, {
    p: [-0.046, 1.75, 0.12],
    r: [Math.PI / 2, 0, 0],
  });
  f.tube(
    'respirator_hose',
    'rubberGrime',
    [
      [-0.06, 1.67, 0.11],
      [-0.14, 1.66, 0.02],
      [-0.12, 1.56, -0.14],
    ],
    0.016,
    10,
    5,
  );

  const rSh = [0.24, 1.52, 0];
  const rEl = [0.29, 1.26, 0.04];
  const rWr = [0.3, 1.16, 0.28];
  f.sphere('shoulders', 'weatheredConcrete', 0.078, 8, 6, { p: rSh });
  f.limb('upper_arms', 'charredObsidian', rSh, rEl, 0.055, 0.048, 8);
  f.sphere('elbows', 'tarnishedTitanium', 0.048, 8, 6, { p: rEl });
  f.limb('forearms', 'oxidizedIron', rEl, rWr, 0.052, 0.042, 8);
  f.limb('arm_capacitor', 'corrodedOchre', [0.294, 1.22, 0.14], [0.299, 1.18, 0.24], 0.062, 0.062, 8);
  for (const px of [-0.028, 0.028]) {
    f.limb(
      'arc_prongs',
      'tarnishedTitanium',
      [rWr[0] + px, rWr[1], rWr[2]],
      [rWr[0] + px, rWr[1] - 0.01, rWr[2] + 0.12],
      0.016,
      0.011,
      6,
    );
    f.sphere('prong_tips', 'emCyan', 0.013, 6, 5, { p: [rWr[0] + px, rWr[1] - 0.01, rWr[2] + 0.13] });
  }

  const lSh = [-0.24, 1.52, 0];
  const lEl = [-0.29, 1.25, -0.02];
  const lWr = [-0.28, 1.02, 0.12];
  f.sphere('shoulders', 'weatheredConcrete', 0.078, 8, 6, { p: lSh });
  f.limb('upper_arms', 'charredObsidian', lSh, lEl, 0.055, 0.048, 8);
  f.sphere('elbows', 'tarnishedTitanium', 0.048, 8, 6, { p: lEl });
  f.limb('forearms', 'oxidizedIron', lEl, lWr, 0.052, 0.042, 8);
  f.limb('arm_capacitor', 'corrodedOchre', [-0.285, 1.16, 0.03], [-0.282, 1.07, 0.09], 0.06, 0.06, 8);

  const coilTips = [];
  const coilSpecs = [
    { side: -1, y: 1.64, spread: 0.42, tiltBack: -0.58 },
    { side: 1, y: 1.64, spread: 0.42, tiltBack: -0.58 },
    { side: -1, y: 1.46, spread: 0.56, tiltBack: -0.68 },
    { side: 1, y: 1.46, spread: 0.56, tiltBack: -0.68 },
    { side: -1, y: 1.28, spread: 0.48, tiltBack: -0.78 },
    { side: 1, y: 1.28, spread: 0.48, tiltBack: -0.78 },
  ];
  for (const c of coilSpecs) {
    const dir = new THREE.Vector3(c.side * c.spread, 0.45, c.tiltBack).normalize();
    const base = new THREE.Vector3(c.side * 0.08, c.y, -0.16);
    const mid = base.clone().addScaledVector(dir, 0.16);
    const tip = base.clone().addScaledVector(dir, 0.31);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const e = new THREE.Euler().setFromQuaternion(q);
    const rot = [e.x, e.y, e.z];

    f.cyl('coil_mounts', 'oxidizedIron', 0.048, 0.056, 0.11, 8, { p: base.toArray(), r: rot });
    f.cyl('coil_capacitors', 'corrodedOchre', 0.052, 0.052, 0.13, 8, { p: mid.toArray(), r: rot });
    f.cyl('coil_fins', 'corrodedCopper', 0.062, 0.062, 0.025, 8, {
      p: base.clone().addScaledVector(dir, 0.11).toArray(),
      r: rot,
    });
    f.cyl('coil_fins', 'tarnishedTitanium', 0.062, 0.062, 0.022, 8, {
      p: base.clone().addScaledVector(dir, 0.22).toArray(),
      r: rot,
    });
    f.cone('coil_arc_tips', 'scarredSteel', 0.032, 0.085, 8, { p: tip.toArray(), r: rot });
    f.sphere('coil_sparks', 'emCyan', 0.016, 6, 5, {
      p: base.clone().addScaledVector(dir, 0.35).toArray(),
    });
    coilTips.push(base.clone().addScaledVector(dir, 0.36).toArray());
  }

  const arcPairs = [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 4],
    [3, 5],
  ];
  for (const [ia, ib] of arcPairs) {
    const a = coilTips[ia];
    const b = coilTips[ib];
    const pts = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      const jit = k === 0 || k === 4 ? 0 : 0.065;
      pts.push([
        a[0] + (b[0] - a[0]) * t + (f.rng() - 0.5) * jit,
        a[1] + (b[1] - a[1]) * t + (f.rng() - 0.5) * jit,
        a[2] + (b[2] - a[2]) * t + (f.rng() - 0.5) * jit,
      ]);
    }
    f.tube('tesla_arcs', 'emCyan', pts, 0.0055, 8, 4);
  }

  return f;
}

// ---------------------------------------------------------------------------
// 2. FOUR-ARMED ENFORCER (ref-68): Oilskin coat + corroded copper piping + razor visor
// ---------------------------------------------------------------------------
function buildFourArmedEnforcer() {
  const f = new PartForge('four_armed_enforcer');

  for (const s of [-1, 1]) {
    f.chamferBox('boots', 'rubberGrime', 0.14, 0.11, 0.27, 0.012, { p: [s * 0.16, 0.055, 0.03] });
    f.limb('trousers', 'charredObsidian', [s * 0.16, 0.1, 0], [s * 0.16, 0.54, 0], 0.07, 0.088, 8);
    f.chamferBox('knee_pads', 'oxidizedIron', 0.11, 0.12, 0.06, 0.01, { p: [s * 0.16, 0.54, 0.07] });
    f.limb('trousers', 'charredObsidian', [s * 0.16, 0.54, 0], [s * 0.16, 0.98, 0], 0.088, 0.105, 8);
  }

  f.chamferBox('coat_torso', 'prussianCoat', 0.48, 0.62, 0.3, 0.022, { p: [0, 1.32, 0] });
  f.chamferBox('inner_vest', 'charredObsidian', 0.3, 0.56, 0.32, 0.015, { p: [0, 1.32, 0.02] });
  f.chamferBox('front_tabard', 'prussianCoat', 0.2, 0.34, 0.05, 0.012, { p: [0, 0.92, 0.15] });
  f.box('tabard_piping', 'corrodedOchre', 0.21, 0.35, 0.025, { p: [0, 0.92, 0.145] });
  for (const s of [-1, 1]) {
    f.chamferBox('coat_skirt', 'prussianCoat', 0.16, 0.44, 0.26, 0.012, {
      p: [s * 0.21, 0.94, -0.02],
      r: [0, 0, -s * 0.08],
    });
    f.box('skirt_piping', 'corrodedOchre', 0.022, 0.44, 0.028, {
      p: [s * 0.135, 0.94, 0.11],
      r: [0, 0, -s * 0.08],
    });
    f.sphere('belt_canisters', 'tarnishedTitanium', 0.056, 8, 6, { p: [s * 0.22, 1.02, 0.12] });
    f.torus('canister_rings', 'corrodedCopper', 0.058, 0.008, 4, 10, {
      p: [s * 0.22, 1.02, 0.12],
      r: [Math.PI / 2, 0, 0],
    });
  }
  f.chamferBox('coat_back_tail', 'prussianCoat', 0.46, 0.56, 0.08, 0.015, { p: [0, 0.92, -0.15] });
  f.box('back_hem_pipe', 'corrodedOchre', 0.47, 0.024, 0.09, { p: [0, 0.65, -0.15] });

  f.cyl('coat_collar', 'prussianCoat', 0.16, 0.18, 0.12, 10, { p: [0, 1.65, -0.01] });
  f.torus('collar_piping', 'corrodedOchre', 0.165, 0.012, 5, 14, {
    p: [0, 1.71, -0.01],
    r: [Math.PI / 2, 0, 0],
  });
  f.tube(
    'bandolier_strap',
    'rubberGrime',
    [
      [-0.2, 1.6, 0.15],
      [0, 1.38, 0.175],
      [0.2, 1.12, 0.15],
    ],
    0.024,
    8,
    5,
  );
  f.tube(
    'seam_piping_l',
    'corrodedCopper',
    [
      [-0.14, 1.64, 0.13],
      [-0.22, 1.4, 0.165],
      [-0.16, 1.06, 0.16],
    ],
    0.011,
    8,
    4,
  );
  f.tube(
    'seam_piping_r',
    'corrodedCopper',
    [
      [0.14, 1.64, 0.13],
      [0.22, 1.4, 0.165],
      [0.16, 1.06, 0.16],
    ],
    0.011,
    8,
    4,
  );
  f.chamferBox('shoulder_pocket', 'prussianCoat', 0.08, 0.12, 0.1, 0.01, { p: [-0.27, 1.5, 0] });
  f.box('chest_holster', 'oxidizedIron', 0.12, 0.07, 0.05, { p: [-0.02, 1.36, 0.18], r: [0, 0, 0.55] });

  f.chamferBox('head_cowl', 'charredObsidian', 0.21, 0.25, 0.23, 0.025, { p: [0, 1.79, 0.01] });
  f.chamferBox('faceplate', 'chalkAsh', 0.17, 0.14, 0.12, 0.015, { p: [0, 1.76, 0.08] });
  f.box('visor_slit', 'emCrimson', 0.13, 0.022, 0.04, { p: [0, 1.81, 0.135] });
  f.chamferBox('mane_plates', 'oxidizedIron', 0.24, 0.16, 0.18, 0.015, { p: [0, 1.85, -0.05] });

  const urSh = [0.28, 1.55, 0];
  const urEl = [0.4, 1.4, 0.04];
  const urWr = [0.44, 1.63, 0.24];
  f.sphere('upper_shoulders', 'prussianCoat', 0.082, 8, 6, { p: urSh });
  f.limb('upper_arms', 'prussianCoat', urSh, urEl, 0.068, 0.058, 8);
  f.sphere('elbows', 'charredObsidian', 0.056, 8, 6, { p: urEl });
  f.limb('upper_forearms', 'prussianCoat', urEl, urWr, 0.064, 0.054, 8);
  f.limb('cuff_piping', 'corrodedOchre', [0.43, 1.58, 0.2], urWr, 0.064, 0.064, 8);
  f.box('pistol_body', 'oxidizedIron', 0.045, 0.09, 0.22, { p: [0.44, 1.72, 0.31] });
  f.box('pistol_grip', 'charredObsidian', 0.038, 0.1, 0.05, { p: [0.44, 1.65, 0.25], r: [0.2, 0, 0] });
  f.box('pistol_core', 'emAmber', 0.026, 0.016, 0.08, { p: [0.44, 1.73, 0.35] });

  const ulSh = [-0.28, 1.55, 0];
  const ulEl = [-0.36, 1.32, 0.06];
  const ulWr = [-0.1, 1.18, 0.2];
  f.sphere('upper_shoulders', 'prussianCoat', 0.082, 8, 6, { p: ulSh });
  f.limb('upper_arms', 'prussianCoat', ulSh, ulEl, 0.068, 0.058, 8);
  f.sphere('elbows', 'charredObsidian', 0.056, 8, 6, { p: ulEl });
  f.limb('upper_forearms', 'prussianCoat', ulEl, ulWr, 0.064, 0.054, 8);
  f.limb('cuff_piping', 'corrodedOchre', [-0.14, 1.2, 0.18], ulWr, 0.064, 0.064, 8);
  f.sphere('hands', 'chalkAsh', 0.045, 6, 5, { p: [-0.07, 1.17, 0.21] });

  const lrSh = [0.27, 1.28, -0.04];
  const lrEl = [0.42, 1.12, -0.02];
  const lrWr = [0.54, 1.14, 0.18];
  f.sphere('lower_shoulders', 'charredObsidian', 0.066, 8, 6, { p: lrSh });
  f.limb('lower_arms', 'prussianCoat', lrSh, lrEl, 0.062, 0.054, 8);
  f.limb('lower_gauntlet', 'corrodedCopper', lrEl, lrWr, 0.068, 0.062, 8);
  f.limb('gauntlet_vent', 'emAmber', [0.46, 1.13, 0.05], [0.5, 1.135, 0.11], 0.045, 0.045, 6);

  const llSh = [-0.27, 1.28, -0.04];
  const llEl = [-0.36, 1.04, -0.02];
  const llWr = [-0.35, 0.8, 0.08];
  f.sphere('lower_shoulders', 'charredObsidian', 0.066, 8, 6, { p: llSh });
  f.limb('lower_arms', 'prussianCoat', llSh, llEl, 0.062, 0.054, 8);
  f.limb('lower_forearms', 'prussianCoat', llEl, llWr, 0.06, 0.05, 8);
  f.limb('cuff_piping', 'corrodedOchre', [-0.352, 0.84, 0.06], llWr, 0.06, 0.06, 8);
  f.box('hip_pistol', 'oxidizedIron', 0.042, 0.08, 0.2, { p: [-0.35, 0.74, 0.15], r: [0.45, 0, 0] });
  f.box('hip_pistol_core', 'emAmber', 0.024, 0.015, 0.07, { p: [-0.35, 0.74, 0.18], r: [0.45, 0, 0] });

  return f;
}

// ---------------------------------------------------------------------------
// 3. HEX DOME TROOPER (ref-69): Oxidized exo-trooper + hex dome + industrial pile-lance
// ---------------------------------------------------------------------------
function buildHexDomeTrooper() {
  const f = new PartForge('hex_dome_trooper');

  for (const s of [-1, 1]) {
    f.chamferBox('boots', 'charredObsidian', 0.17, 0.12, 0.3, 0.015, { p: [s * 0.19, 0.06, 0.04] });
    f.chamferBox('greaves', 'oxidizedIron', 0.18, 0.44, 0.2, 0.018, { p: [s * 0.19, 0.34, 0] });
    f.chamferBox('knee_armor', 'scarredSteel', 0.14, 0.15, 0.09, 0.012, { p: [s * 0.19, 0.56, 0.09] });
    f.chamferBox('thigh_armor', 'oxidizedIron', 0.2, 0.44, 0.22, 0.02, { p: [s * 0.2, 0.8, 0] });
    f.chamferBox('hip_pouches', 'wetConcrete', 0.1, 0.18, 0.16, 0.012, { p: [s * 0.32, 0.96, 0.02] });
  }

  f.chamferBox('pelvis', 'charredObsidian', 0.44, 0.2, 0.28, 0.02, { p: [0, 1.04, 0] });
  f.chamferBox('abdomen_plates', 'charredObsidian', 0.42, 0.26, 0.28, 0.018, { p: [0, 1.24, 0.01] });
  f.chamferBox('chest_cuirass', 'oxidizedIron', 0.58, 0.46, 0.38, 0.03, { p: [0, 1.5, 0.04] });
  f.chamferBox('chest_breastplate', 'scarredSteel', 0.46, 0.32, 0.14, 0.02, {
    p: [0, 1.52, 0.2],
    r: [0.14, 0, 0],
  });
  f.box('chest_vent', 'emAmber', 0.13, 0.02, 0.04, { p: [0, 1.44, 0.27] });

  f.cyl('gorget_collar', 'oxidizedIron', 0.24, 0.28, 0.18, 10, { p: [0, 1.72, 0.02] });
  f.torus('gorget_rim', 'tarnishedTitanium', 0.24, 0.026, 6, 14, {
    p: [0, 1.81, 0.02],
    r: [Math.PI / 2, 0, 0],
  });
  f.chamferBox('helmet', 'bonePorcelain', 0.2, 0.24, 0.23, 0.025, { p: [0, 1.8, 0.06] });
  f.box('helmet_visor', 'emCyan', 0.13, 0.022, 0.04, { p: [0, 1.82, 0.175] });

  f.chamferBox('reactor_pack', 'charredObsidian', 0.44, 0.48, 0.24, 0.02, { p: [0, 1.56, -0.24] });
  const domeCenter = new THREE.Vector3(-0.08, 1.8, -0.28);
  f.sphere('hex_dome_core', 'charredObsidian', 0.255, 12, 8, { p: domeCenter.toArray() });
  const tileNormals = [
    [0, 1, 0],
    [0, 0.65, -0.76],
    [0.65, 0.65, -0.38],
    [-0.65, 0.65, -0.38],
    [0.65, 0.65, 0.38],
    [-0.65, 0.65, 0.38],
    [0, 0.65, 0.76],
    [0.92, 0.2, -0.32],
    [-0.92, 0.2, -0.32],
    [0.45, 0.18, -0.88],
    [-0.45, 0.18, -0.88],
    [0, 0.15, -0.98],
  ];
  const upVec = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < tileNormals.length; i++) {
    const n = new THREE.Vector3(...tileNormals[i]).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(upVec, n);
    const e = new THREE.Euler().setFromQuaternion(q);
    const pos = domeCenter.clone().addScaledVector(n, 0.252);
    f.cyl('hex_dome_plates', i % 3 === 0 ? 'scarredSteel' : 'oxidizedIron', 0.086, 0.094, 0.036, 6, {
      p: pos.toArray(),
      r: [e.x, e.y, e.z],
    });
  }
  f.cyl('dome_shroud', 'oxidizedIron', 0.28, 0.3, 0.12, 6, { p: [-0.08, 1.65, -0.28], r: [0.35, 0, 0.2] });
  f.torus('dome_copper_ring', 'corrodedCopper', 0.26, 0.022, 5, 12, {
    p: [-0.08, 1.62, -0.28],
    r: [Math.PI / 2 + 0.35, 0, 0.2],
  });
  f.chamferBox('intake_grille', 'oxidizedIron', 0.16, 0.22, 0.18, 0.015, { p: [0.18, 1.74, -0.24] });
  f.box('grille_louvers', 'emAmber', 0.07, 0.09, 0.03, { p: [0.18, 1.74, -0.33] });

  for (const s of [-1, 1]) {
    f.chamferBox('pauldrons', 'oxidizedIron', 0.24, 0.22, 0.3, 0.025, {
      p: [s * 0.38, 1.62, 0.02],
      r: [0, 0, -s * 0.22],
    });
  }

  // Left arm: heavy industrial hydraulic pile-lance with heated tungsten edge (no glowing laser sword!)
  const lSh = [0.38, 1.56, 0.02];
  const lEl = [0.54, 1.38, 0.08];
  const lWr = [0.58, 1.38, 0.32];
  f.limb('arm_l_upper', 'scarredSteel', lSh, lEl, 0.086, 0.074, 8);
  f.sphere('elbow_l', 'charredObsidian', 0.072, 8, 6, { p: lEl });
  f.limb('emitter_gauntlet', 'oxidizedIron', lEl, lWr, 0.084, 0.078, 8);
  f.box('emitter_muzzle', 'tarnishedTitanium', 0.11, 0.1, 0.09, { p: [0.58, 1.38, 0.36], r: [0, 0.32, 0] });
  const bladeStart = [0.56, 1.38, 0.38];
  const bladeEnd = [-0.26, 1.38, 0.68];
  f.limb('hydraulic_lance', 'oxidizedIron', bladeStart, bladeEnd, 0.03, 0.007, 4);
  f.limb('lance_heat_edge', 'emAmber', bladeStart, [-0.12, 1.38, 0.63], 0.007, 0.003, 4);

  const rSh = [-0.38, 1.56, 0.02];
  const rEl = [-0.44, 1.28, 0.06];
  const rWr = [-0.44, 1.12, 0.24];
  f.limb('arm_r_upper', 'oxidizedIron', rSh, rEl, 0.086, 0.074, 8);
  f.limb('arm_r_forearm', 'scarredSteel', rEl, rWr, 0.078, 0.066, 8);
  f.chamferBox('carbine_body', 'charredObsidian', 0.065, 0.14, 0.48, 0.01, {
    p: [-0.44, 1.04, 0.36],
    r: [0.35, 0, 0],
  });
  f.cyl('carbine_barrel', 'tarnishedTitanium', 0.018, 0.018, 0.22, 8, {
    p: [-0.44, 0.96, 0.58],
    r: [Math.PI / 2 + 0.35, 0, 0],
  });

  return f;
}

// ---------------------------------------------------------------------------
// 4. HEAD-TANK TROOPER (ref-70): Smoked lab glass cylinder helmet + sodium work-lamp
// ---------------------------------------------------------------------------
function buildHeadTankTrooper() {
  const f = new PartForge('head_tank_trooper');

  for (const s of [-1, 1]) {
    f.chamferBox('boots', 'rubberGrime', 0.14, 0.11, 0.26, 0.012, { p: [s * 0.16, 0.055, 0.03] });
    f.limb('legs', 'wetConcrete', [s * 0.16, 0.1, 0], [s * 0.16, 0.54, 0], 0.068, 0.085, 8);
    f.chamferBox('knee_guards', 'oxidizedIron', 0.12, 0.14, 0.07, 0.012, { p: [s * 0.16, 0.54, 0.07] });
    f.limb('thighs', 'wetConcrete', [s * 0.16, 0.54, 0], [s * 0.16, 0.96, 0], 0.085, 0.1, 8);
  }

  f.chamferBox('abdomen_vest', 'rubberGrime', 0.36, 0.34, 0.24, 0.02, { p: [0, 1.12, 0] });
  f.chamferBox('chest_rig', 'oxidizedIron', 0.46, 0.34, 0.3, 0.02, { p: [0, 1.38, 0.03] });
  f.chamferBox('chest_grille', 'scarredSteel', 0.3, 0.18, 0.06, 0.01, { p: [0, 1.34, 0.18] });
  for (const lx of [-0.1, 0, 0.1]) {
    f.box('chest_latches', 'tarnishedTitanium', 0.042, 0.055, 0.05, { p: [lx, 1.48, 0.19] });
  }
  f.cyl('tank_base_flange', 'oxidizedIron', 0.24, 0.26, 0.06, 16, { p: [0, 1.56, 0.02] });
  f.torus('tank_seal_ring', 'tarnishedTitanium', 0.22, 0.016, 6, 18, {
    p: [0, 1.59, 0.02],
    r: [Math.PI / 2, 0, 0],
  });

  f.cyl('inner_neck', 'rubberGrime', 0.065, 0.078, 0.12, 8, { p: [0, 1.63, 0.02] });
  f.sphere('inner_head', 'bonePorcelain', 0.105, 10, 8, { p: [0, 1.76, 0.03], s: [0.92, 1.18, 1.0] });
  f.box('inner_eyes', 'charredObsidian', 0.11, 0.026, 0.05, { p: [0, 1.77, 0.12] });
  for (const s of [-1, 1]) {
    f.cyl('tank_rods', 'tarnishedTitanium', 0.008, 0.008, 0.34, 6, { p: [s * 0.16, 1.76, 0.02] });
  }
  f.cyl('specimen_glass_tank', 'smokedGlass', 0.21, 0.21, 0.35, 20, { p: [0, 1.765, 0.02] });
  f.cyl('tank_lid', 'oxidizedIron', 0.225, 0.23, 0.08, 16, { p: [0, 1.97, 0.02] });
  f.cyl('tank_cap', 'tarnishedTitanium', 0.11, 0.14, 0.045, 10, { p: [0, 2.03, 0.02] });
  for (const s of [-1, 1]) {
    f.chamferBox('lid_clamps', 'tarnishedTitanium', 0.06, 0.1, 0.12, 0.008, {
      p: [s * 0.21, 1.96, 0.02],
      r: [0, 0, -s * 0.25],
    });
  }
  f.cyl('tank_antenna', 'tarnishedTitanium', 0.005, 0.008, 0.24, 6, { p: [0.05, 2.15, -0.02] });

  // Caged industrial sodium shoulder work-lamp
  f.limb('lamp_arm', 'tarnishedTitanium', [-0.25, 1.56, 0.03], [-0.29, 1.76, 0.06], 0.024, 0.02, 6);
  f.chamferBox('lamp_housing', 'oxidizedIron', 0.11, 0.12, 0.1, 0.01, { p: [-0.29, 1.77, 0.06] });
  f.box('lamp_lens', 'emAmber', 0.068, 0.075, 0.025, { p: [-0.29, 1.77, 0.108] });
  for (const bx of [-0.022, 0.022]) {
    f.box('lamp_cage', 'charredObsidian', 0.012, 0.1, 0.02, { p: [-0.29 + bx, 1.77, 0.122] });
  }

  f.chamferBox('exhaust_manifold', 'oxidizedIron', 0.16, 0.18, 0.16, 0.012, {
    p: [0.27, 1.56, -0.1],
    r: [-0.2, 0, -0.4],
  });
  for (let p = 0; p < 4; p++) {
    const px = 0.24 + p * 0.036;
    f.limb('exhaust_pipes', 'tarnishedTitanium', [px, 1.58, -0.1], [px + 0.05, 1.72, -0.2], 0.016, 0.016, 6);
  }

  for (const s of [-1, 1]) {
    const sh = [s * 0.3, 1.48, 0];
    const el = [s * 0.36, 1.2, 0.02];
    const wr = [s * 0.34, 1.0, 0.16];
    f.chamferBox('shoulder_pads', 'oxidizedIron', 0.16, 0.16, 0.2, 0.015, { p: sh });
    f.limb('upper_arms', 'wetConcrete', sh, el, 0.075, 0.065, 8);
    f.sphere('elbows', 'charredObsidian', 0.06, 8, 6, { p: el });
    f.limb('forearms', 'oxidizedIron', el, wr, 0.068, 0.056, 8);
  }

  return f;
}

// ---------------------------------------------------------------------------
// 5. CYBER-SKULL HUSK (ref-72): Smoked glass visor + weathered bone skull + crimson monocle
// ---------------------------------------------------------------------------
function buildCyberSkullHusk() {
  const f = new PartForge('cyber_skull_husk');

  for (const s of [-1, 1]) {
    f.chamferBox('feet', 'charredObsidian', 0.11, 0.07, 0.24, 0.01, { p: [s * 0.14, 0.035, 0.04] });
    f.limb('shin_struts', 'oxidizedIron', [s * 0.14, 0.06, 0], [s * 0.14, 0.53, 0.01], 0.035, 0.045, 8);
    f.limb(
      'shin_pistons',
      'tarnishedTitanium',
      [s * 0.16, 0.12, -0.045],
      [s * 0.16, 0.48, -0.04],
      0.016,
      0.016,
      6,
    );
    f.sphere('knee_rotors', 'tarnishedTitanium', 0.045, 8, 6, { p: [s * 0.14, 0.53, 0.01] });
    f.limb('thigh_struts', 'charredObsidian', [s * 0.14, 0.53, 0.01], [s * 0.14, 0.96, 0], 0.045, 0.058, 8);
  }

  f.chamferBox('pelvis', 'charredObsidian', 0.28, 0.14, 0.18, 0.012, { p: [0, 0.99, 0] });
  f.cyl('spine_column', 'oxidizedIron', 0.065, 0.055, 0.46, 8, { p: [0, 1.24, -0.03] });
  for (let r = 0; r < 4; r++) {
    f.torus('rib_plates', 'charredObsidian', 0.13 + r * 0.014, 0.018, 5, 12, {
      p: [0, 1.18 + r * 0.085, 0.01],
      r: [Math.PI / 2, 0, 0],
    });
  }
  f.chamferBox('chest_manifold', 'oxidizedIron', 0.38, 0.16, 0.22, 0.018, { p: [0, 1.5, 0] });
  for (const s of [-1, 1]) {
    f.chamferBox('clavicle_plates', 'tarnishedTitanium', 0.18, 0.08, 0.14, 0.01, {
      p: [s * 0.16, 1.56, 0.06],
      r: [0.2, 0, -s * 0.24],
    });
    const sh = [s * 0.25, 1.5, 0];
    const el = [s * 0.29, 1.23, 0.02];
    const wr = [s * 0.31, 1.0, 0.15];
    f.sphere('shoulder_sockets', 'tarnishedTitanium', 0.058, 8, 6, { p: sh });
    f.limb('upper_arms', 'charredObsidian', sh, el, 0.042, 0.036, 8);
    f.sphere('elbows', 'tarnishedTitanium', 0.038, 6, 5, { p: el });
    f.limb('forearms', 'oxidizedIron', el, wr, 0.038, 0.03, 8);
    f.limb(
      'arm_pistons',
      'tarnishedTitanium',
      [s * 0.31, 1.21, -0.02],
      [s * 0.32, 1.04, 0.09],
      0.013,
      0.013,
      6,
    );
  }

  f.cyl('neck_chassis', 'oxidizedIron', 0.06, 0.075, 0.14, 8, { p: [0, 1.62, 0] });
  f.sphere('outer_helmet_shell', 'charredObsidian', 0.148, 12, 10, {
    p: [0, 1.78, -0.02],
    s: [0.92, 1.28, 1.05],
  });
  f.torus('visor_bezel', 'tarnishedTitanium', 0.132, 0.014, 6, 18, {
    p: [0, 1.78, 0.055],
    s: [0.9, 1.25, 1.0],
  });
  f.sphere('oval_glass_visor', 'smokedGlass', 0.132, 14, 10, {
    p: [0, 1.78, 0.045],
    s: [0.88, 1.24, 0.88],
  });

  f.sphere('skull_cranium', 'bonePorcelain', 0.09, 10, 8, { p: [0, 1.82, 0.02], s: [0.9, 1.05, 1.0] });
  f.chamferBox('skull_cheek_jaw', 'bonePorcelain', 0.11, 0.11, 0.11, 0.012, { p: [0, 1.71, 0.045] });
  f.box('skull_teeth', 'bonePorcelain', 0.068, 0.026, 0.04, { p: [0, 1.685, 0.09] });
  f.box('skull_nasal', 'charredObsidian', 0.022, 0.03, 0.03, { p: [0, 1.735, 0.105] });
  f.sphere('right_socket', 'charredObsidian', 0.026, 8, 6, { p: [-0.038, 1.78, 0.092] });
  f.tube(
    'skull_wires',
    'corrodedCopper',
    [
      [-0.08, 1.82, 0.06],
      [-0.04, 1.78, 0.102],
      [-0.01, 1.73, 0.106],
      [-0.06, 1.68, 0.08],
    ],
    0.007,
    8,
    4,
  );
  f.cyl('monocle_barrel', 'tarnishedTitanium', 0.028, 0.03, 0.032, 10, {
    p: [0.038, 1.78, 0.094],
    r: [Math.PI / 2, 0, 0],
  });
  f.sphere('crimson_monocle', 'emCrimson', 0.018, 8, 6, { p: [0.038, 1.78, 0.108] });

  for (const s of [-1, 1]) {
    f.tube(
      'neck_hoses',
      'rubberGrime',
      [
        [s * 0.09, 1.64, -0.02],
        [s * 0.24, 1.62, -0.08],
        [s * 0.28, 1.48, -0.14],
        [s * 0.16, 1.38, -0.12],
      ],
      0.015,
      10,
      5,
    );
    f.tube(
      'neck_hoses_thin',
      'tarnishedTitanium',
      [
        [s * 0.07, 1.6, 0.02],
        [s * 0.2, 1.54, 0.08],
        [s * 0.22, 1.44, 0.04],
      ],
      0.009,
      8,
      4,
    );
  }

  return f;
}

// ---------------------------------------------------------------------------
// 6. CHITIN VISOR STALKER (ref-73): Charred chitin visor + forged iron mantis claws
// ---------------------------------------------------------------------------
function buildChitinVisorStalker() {
  const f = new PartForge('chitin_visor_stalker');

  for (const s of [-1, 1]) {
    f.chamferBox('striker_boots', 'voidSoot', 0.1, 0.09, 0.22, 0.01, { p: [s * 0.13, 0.045, 0.03] });
    f.box('heel_spurs', 'tarnishedTitanium', 0.03, 0.12, 0.06, { p: [s * 0.13, 0.07, -0.09] });
    f.limb(
      'shins',
      s === -1 ? 'voidSoot' : 'wetConcrete',
      [s * 0.13, 0.08, 0],
      [s * 0.13, 0.53, 0.01],
      0.044,
      0.058,
      8,
    );
    f.limb(
      'thighs',
      s === -1 ? 'charredObsidian' : 'wetConcrete',
      [s * 0.13, 0.53, 0.01],
      [s * 0.13, 0.94, 0],
      0.058,
      0.075,
      8,
    );
  }

  f.chamferBox('pelvis', 'charredObsidian', 0.28, 0.14, 0.18, 0.012, { p: [0, 0.98, 0] });
  f.cyl('torso_core', 'wetConcrete', 0.12, 0.1, 0.44, 8, { p: [0, 1.28, 0] });
  f.chamferBox('chitin_chest_r', 'voidSoot', 0.22, 0.38, 0.24, 0.018, {
    p: [-0.08, 1.36, 0.02],
    r: [0, 0.14, -0.08],
  });
  f.extrude(
    'chitin_shoulder_fin',
    'voidSoot',
    [
      [0, 0],
      [-0.22, 0.1],
      [-0.3, 0.36],
      [-0.12, 0.28],
      [0.02, 0.12],
    ],
    0.08,
    0.01,
    { p: [-0.22, 1.48, -0.06], r: [-0.15, -0.25, 0] },
  );
  for (const ny of [1.44, 1.34, 1.24]) {
    f.sphere('chitin_nodes', 'emCyan', 0.011, 6, 5, { p: [-0.16, ny, 0.135] });
  }

  f.cyl('neck', 'wetConcrete', 0.048, 0.058, 0.12, 8, { p: [0, 1.56, 0] });
  f.sphere('head_base', 'bonePorcelain', 0.102, 10, 8, { p: [0, 1.69, 0.02], s: [0.9, 1.1, 1.0] });
  f.sphere('cyan_eye', 'emCyan', 0.014, 6, 5, { p: [0.038, 1.7, 0.112] });
  // Braided oil-slick steel/Prussian cable-dreads (replaces bright glowing neon hair!)
  for (let i = 0; i < 4; i++) {
    f.extrude(
      'cable_dreads',
      i % 2 === 0 ? 'prussianSteel' : 'oxidizedIron',
      [
        [0, 0],
        [0.08 + i * 0.015, -0.04],
        [0.14 + i * 0.02, -0.24],
        [0.05, -0.18],
      ],
      0.022,
      0.004,
      { p: [0.06 + i * 0.012, 1.76 - i * 0.02, -0.02 - i * 0.02], r: [0.1, -0.35, -0.15] },
    );
  }
  f.chamferBox('chitin_half_visor', 'voidSoot', 0.13, 0.24, 0.22, 0.015, {
    p: [-0.055, 1.7, 0.02],
    r: [0, 0.12, 0.08],
  });
  f.box('visor_shard', 'darkGlass', 0.075, 0.065, 0.025, { p: [-0.05, 1.7, 0.128], r: [0, 0.2, -0.25] });
  for (const [fy, fz, len] of [
    [1.82, -0.04, 0.22],
    [1.76, -0.06, 0.26],
    [1.68, -0.05, 0.18],
  ]) {
    f.extrude(
      'chitin_head_fins',
      'voidSoot',
      [
        [0, 0],
        [-len, 0.08],
        [-len * 1.15, 0.14],
        [-0.04, 0.06],
      ],
      0.024,
      0.005,
      { p: [-0.09, fy, fz], r: [0, -0.35, 0.15] },
    );
  }

  const lSh = [0.22, 1.46, 0];
  const lEl = [0.26, 1.2, -0.02];
  const lWr = [0.28, 0.96, 0.1];
  f.sphere('shoulder_l', 'wetConcrete', 0.056, 8, 6, { p: lSh });
  f.limb('arm_l', 'wetConcrete', lSh, lEl, 0.044, 0.038, 8);
  f.limb('forearm_l', 'charredObsidian', lEl, lWr, 0.04, 0.032, 8);

  const rSh = [-0.23, 1.46, 0.02];
  const rEl = [-0.27, 1.22, 0.08];
  const rWr = [-0.18, 1.18, 0.34];
  f.sphere('chitin_shoulder_r', 'voidSoot', 0.078, 8, 6, { p: rSh });
  f.limb('chitin_upper_arm', 'voidSoot', rSh, rEl, 0.058, 0.048, 8);
  f.limb('mantis_forearm_hub', 'voidSoot', rEl, rWr, 0.062, 0.054, 8);
  f.cyl('mantis_hinge', 'tarnishedTitanium', 0.042, 0.042, 0.1, 8, {
    p: rWr,
    r: [0, 0, Math.PI / 2],
  });

  // Forged scarred iron & titanium mantis blades with hairline cyan telemetry edge filament
  f.tube(
    'mantis_upper_claw',
    'voidSoot',
    [
      [-0.18, 1.2, 0.34],
      [-0.14, 1.42, 0.5],
      [-0.02, 1.56, 0.62],
      [0.16, 1.52, 0.52],
    ],
    0.032,
    12,
    5,
  );
  f.tube(
    'mantis_upper_edge',
    'emCyan',
    [
      [-0.16, 1.22, 0.36],
      [-0.12, 1.41, 0.52],
      [0.0, 1.54, 0.64],
      [0.18, 1.5, 0.52],
    ],
    0.006,
    12,
    4,
  );

  f.tube(
    'mantis_lower_claw',
    'scarredSteel',
    [
      [-0.18, 1.16, 0.34],
      [-0.12, 1.0, 0.5],
      [0.04, 0.94, 0.62],
      [0.2, 1.04, 0.52],
    ],
    0.026,
    12,
    5,
  );
  f.tube(
    'mantis_lower_edge',
    'emCyan',
    [
      [-0.16, 1.14, 0.36],
      [-0.1, 0.99, 0.52],
      [0.06, 0.93, 0.64],
      [0.22, 1.05, 0.52],
    ],
    0.005,
    12,
    4,
  );

  return f;
}

// ---------------------------------------------------------------------------
// Catalog & Export Pipeline (2-Material PBR Atlas -> Meshopt -> Validate + Lint)
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'tesla_zealot', build: buildTeslaZealot },
  { id: 'four_armed_enforcer', build: buildFourArmedEnforcer },
  { id: 'hex_dome_trooper', build: buildHexDomeTrooper },
  { id: 'head_tank_trooper', build: buildHeadTankTrooper },
  { id: 'cyber_skull_husk', build: buildCyberSkullHusk },
  { id: 'chitin_visor_stalker', build: buildChitinVisorStalker },
];

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-enemies-b-'));
process.on('exit', () => fs.rmSync(tmpDir, { recursive: true, force: true }));

const results = [];
for (const entry of CATALOG) {
  const forge = entry.build();
  forge.groundCenter();
  const outPath = path.join(OUT_DIR, `${entry.id}.glb`);
  const res = await exportGrittyAtlasGlb({
    id: entry.id,
    buckets: forge.buckets,
    io,
    cliPath: CLI,
    assetLintPath: ASSET_LINT,
    tmpDir,
    outPath,
    maxTris: TRI_BUDGET,
  });
  results.push(res);
  console.log(
    `[forge-b] public/assets/enemies/${entry.id}.glb | ${res.tris}/${TRI_BUDGET} tris | ${res.materials} mats | minY=${res.minY} | ${res.kb} KB | valid=${res.valid}`,
  );
}

console.log(`\n[forge-b] Forged and validated ${results.length} enemy GLBs cleanly.`);
