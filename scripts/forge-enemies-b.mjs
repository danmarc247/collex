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
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { inspect } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Polyfill FileReader for Three.js GLTFExporter binary export in Node.
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = buf;
        this.onloadend?.();
      });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        const mime = blob.type || 'application/octet-stream';
        this.result = `data:${mime};base64,${Buffer.from(buf).toString('base64')}`;
        this.onloadend?.();
      });
    }
  };
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'enemies');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');
const TRI_BUDGET = 4000;

// ---------------------------------------------------------------------------
// DESIGN.md PBR Material Palette
// ---------------------------------------------------------------------------
const MATERIAL_SPECS = {
  voidBlack: { hex: '#050508', roughness: 0.88, metalness: 0.08 },
  obsidian: { hex: '#0D0E12', roughness: 0.62, metalness: 0.3 },
  rubber: { hex: '#14161B', roughness: 0.86, metalness: 0.05 },
  concrete: { hex: '#2A2E33', roughness: 0.8, metalness: 0.08 },
  concreteLight: { hex: '#7A808A', roughness: 0.68, metalness: 0.14 },
  gunmetal: { hex: '#3A3D45', roughness: 0.36, metalness: 0.82 },
  titanium: { hex: '#98A0AC', roughness: 0.22, metalness: 0.9 },
  chrome: { hex: '#E4E8EE', roughness: 0.14, metalness: 0.95 },
  ivoryCeramic: { hex: '#EAE8E1', roughness: 0.2, metalness: 0.06 },
  copper: { hex: '#B0643A', roughness: 0.32, metalness: 0.86 },
  cobalt: { hex: '#102854', roughness: 0.42, metalness: 0.42 },
  hazardYellow: { hex: '#F2B233', roughness: 0.38, metalness: 0.18 },
  glassLens: {
    hex: '#0F2530',
    roughness: 0.08,
    metalness: 0.2,
    emissive: '#18E0D0',
    emissiveStrength: 0.75,
  },
  glassSpecimen: {
    hex: '#C4EBF4',
    roughness: 0.06,
    metalness: 0.12,
    emissive: '#18E0D0',
    emissiveStrength: 0.18,
    transparent: true,
    opacity: 0.28,
  },
  emCyan: { hex: '#18E0D0', roughness: 0.22, metalness: 0.1, emissive: '#18E0D0', emissiveStrength: 3.0 },
  emIce: { hex: '#D4F4FF', roughness: 0.18, metalness: 0.06, emissive: '#D4F4FF', emissiveStrength: 2.4 },
  emCrimson: { hex: '#FF2442', roughness: 0.24, metalness: 0.1, emissive: '#FF2442', emissiveStrength: 3.2 },
  emAmber: { hex: '#FFB347', roughness: 0.24, metalness: 0.1, emissive: '#FFB347', emissiveStrength: 2.8 },
};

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

// ---------------------------------------------------------------------------
// 1. TESLA ZEALOT (ref-67): Dorsal yellow-banded Tesla coils + cyan arc tips
// ---------------------------------------------------------------------------
function buildTeslaZealot() {
  const f = new PartForge('tesla_zealot');

  // Grounded boots & lean biomechanical legs (~1.84m)
  for (const s of [-1, 1]) {
    f.chamferBox('boots', 'rubber', 0.12, 0.09, 0.24, 0.01, { p: [s * 0.14, 0.045, 0.03] });
    f.limb('shins', 'obsidian', [s * 0.14, 0.08, 0], [s * 0.14, 0.54, 0.01], 0.052, 0.068, 8);
    f.box('shin_guards', 'concreteLight', 0.085, 0.3, 0.055, { p: [s * 0.14, 0.31, 0.055] });
    f.cyl('knee_joints', 'titanium', 0.055, 0.055, 0.08, 8, {
      p: [s * 0.14, 0.54, 0.01],
      r: [0, 0, Math.PI / 2],
    });
    f.limb('thighs', 'obsidian', [s * 0.14, 0.54, 0.01], [s * 0.14, 0.96, 0], 0.066, 0.082, 8);
  }

  // Pelvis & gaunt ribbed torso
  f.chamferBox('pelvis', 'obsidian', 0.32, 0.16, 0.21, 0.015, { p: [0, 1.0, 0] });
  f.cyl('abdomen_core', 'rubber', 0.13, 0.115, 0.24, 8, { p: [0, 1.18, 0] });
  f.chamferBox('chest_carapace', 'concreteLight', 0.38, 0.36, 0.24, 0.02, { p: [0, 1.42, 0.01] });
  f.chamferBox('spine_housing', 'gunmetal', 0.18, 0.42, 0.14, 0.015, { p: [0, 1.38, -0.12] });

  // Recessed cyan chest & clavicle port nodes
  for (const [nx, ny, nz] of [
    [-0.12, 1.5, 0.13],
    [0.12, 1.5, 0.13],
    [-0.08, 1.35, 0.135],
    [0.08, 1.35, 0.135],
    [0, 1.43, 0.135],
  ]) {
    f.cyl('dermal_ports', 'obsidian', 0.02, 0.02, 0.02, 8, { p: [nx, ny, nz], r: [Math.PI / 2, 0, 0] });
    f.sphere('dermal_nodes', 'emCyan', 0.014, 6, 5, { p: [nx, ny, nz + 0.008] });
  }

  // Cyber-skull mask & neck respirator hose
  f.cyl('neck', 'rubber', 0.055, 0.068, 0.12, 8, { p: [0, 1.63, 0] });
  f.chamferBox('cranium', 'ivoryCeramic', 0.18, 0.22, 0.21, 0.022, { p: [0, 1.76, 0.02] });
  f.chamferBox('jaw_plate', 'concreteLight', 0.13, 0.09, 0.16, 0.012, { p: [0, 1.66, 0.05] });
  f.box('cranial_cap', 'obsidian', 0.17, 0.08, 0.16, { p: [0, 1.81, -0.04] });
  f.box('forehead_emblem', 'emCyan', 0.036, 0.036, 0.02, {
    p: [0, 1.82, 0.126],
    r: [0, 0, Math.PI / 4],
  });
  f.sphere('cyan_optic', 'emCyan', 0.024, 8, 6, { p: [0.046, 1.75, 0.12] });
  f.cyl('dark_optic', 'glassLens', 0.026, 0.026, 0.025, 8, {
    p: [-0.046, 1.75, 0.12],
    r: [Math.PI / 2, 0, 0],
  });
  f.tube(
    'respirator_hose',
    'rubber',
    [
      [-0.06, 1.67, 0.11],
      [-0.14, 1.66, 0.02],
      [-0.12, 1.56, -0.14],
    ],
    0.016,
    10,
    5,
  );

  // Arms using exact joint-to-joint connections + yellow-banded forearm capacitors
  const rSh = [0.24, 1.52, 0];
  const rEl = [0.29, 1.26, 0.04];
  const rWr = [0.3, 1.16, 0.28];
  f.sphere('shoulders', 'concreteLight', 0.078, 8, 6, { p: rSh });
  f.limb('upper_arms', 'obsidian', rSh, rEl, 0.055, 0.048, 8);
  f.sphere('elbows', 'titanium', 0.048, 8, 6, { p: rEl });
  f.limb('forearms', 'gunmetal', rEl, rWr, 0.052, 0.042, 8);
  f.limb('arm_capacitor', 'hazardYellow', [0.294, 1.22, 0.14], [0.299, 1.18, 0.24], 0.062, 0.062, 8);
  // Right hand arc-emitter prongs extending cleanly from rWr along +Z
  for (const px of [-0.028, 0.028]) {
    f.limb(
      'arc_prongs',
      'titanium',
      [rWr[0] + px, rWr[1], rWr[2]],
      [rWr[0] + px, rWr[1] - 0.01, rWr[2] + 0.12],
      0.016,
      0.011,
      6,
    );
    f.sphere('prong_tips', 'emCyan', 0.016, 6, 5, { p: [rWr[0] + px, rWr[1] - 0.01, rWr[2] + 0.13] });
  }

  const lSh = [-0.24, 1.52, 0];
  const lEl = [-0.29, 1.25, -0.02];
  const lWr = [-0.28, 1.02, 0.12];
  f.sphere('shoulders', 'concreteLight', 0.078, 8, 6, { p: lSh });
  f.limb('upper_arms', 'obsidian', lSh, lEl, 0.055, 0.048, 8);
  f.sphere('elbows', 'titanium', 0.048, 8, 6, { p: lEl });
  f.limb('forearms', 'gunmetal', lEl, lWr, 0.052, 0.042, 8);
  f.limb('arm_capacitor', 'hazardYellow', [-0.285, 1.16, 0.03], [-0.282, 1.07, 0.09], 0.06, 0.06, 8);

  // DORSAL HIGH-VOLTAGE TESLA CAPACITOR COILS (6 angled pylons fanning from spine)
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

    f.cyl('coil_mounts', 'gunmetal', 0.048, 0.056, 0.11, 8, { p: base.toArray(), r: rot });
    f.cyl('coil_capacitors', 'hazardYellow', 0.052, 0.052, 0.13, 8, { p: mid.toArray(), r: rot });
    f.cyl('coil_fins', 'copper', 0.062, 0.062, 0.025, 8, {
      p: base.clone().addScaledVector(dir, 0.11).toArray(),
      r: rot,
    });
    f.cyl('coil_fins', 'titanium', 0.062, 0.062, 0.022, 8, {
      p: base.clone().addScaledVector(dir, 0.22).toArray(),
      r: rot,
    });
    f.cone('coil_arc_tips', 'emCyan', 0.036, 0.09, 8, { p: tip.toArray(), r: rot });
    f.sphere('coil_sparks', 'emIce', 0.024, 6, 5, {
      p: base.clone().addScaledVector(dir, 0.35).toArray(),
    });
    coilTips.push(base.clone().addScaledVector(dir, 0.36).toArray());
  }

  // Crackling electric cyan arc filaments bridging the dorsal Tesla coils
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
    f.tube('tesla_arcs', 'emIce', pts, 0.008, 8, 4);
  }

  return f;
}

// ---------------------------------------------------------------------------
// 2. FOUR-ARMED ENFORCER (ref-68): 4-armed street enforcer + neon-piped coat
// ---------------------------------------------------------------------------
function buildFourArmedEnforcer() {
  const f = new PartForge('four_armed_enforcer');

  // Heavy boots & knee-padded tactical trousers (~1.90m)
  for (const s of [-1, 1]) {
    f.chamferBox('boots', 'rubber', 0.14, 0.11, 0.27, 0.012, { p: [s * 0.16, 0.055, 0.03] });
    f.limb('trousers', 'obsidian', [s * 0.16, 0.1, 0], [s * 0.16, 0.54, 0], 0.07, 0.088, 8);
    f.chamferBox('knee_pads', 'gunmetal', 0.11, 0.12, 0.06, 0.01, { p: [s * 0.16, 0.54, 0.07] });
    f.limb('trousers', 'obsidian', [s * 0.16, 0.54, 0], [s * 0.16, 0.98, 0], 0.088, 0.105, 8);
  }

  // Trench coat plates, belt canisters & central armored tabard
  f.chamferBox('coat_torso', 'cobalt', 0.48, 0.62, 0.3, 0.022, { p: [0, 1.32, 0] });
  f.chamferBox('inner_vest', 'obsidian', 0.3, 0.56, 0.32, 0.015, { p: [0, 1.32, 0.02] });
  f.chamferBox('front_tabard', 'cobalt', 0.2, 0.34, 0.05, 0.012, { p: [0, 0.92, 0.15] });
  f.box('tabard_piping', 'emAmber', 0.21, 0.35, 0.025, { p: [0, 0.92, 0.145] });
  for (const s of [-1, 1]) {
    f.chamferBox('coat_skirt', 'cobalt', 0.16, 0.44, 0.26, 0.012, {
      p: [s * 0.21, 0.94, -0.02],
      r: [0, 0, -s * 0.08],
    });
    f.box('skirt_piping', 'emAmber', 0.022, 0.44, 0.028, {
      p: [s * 0.135, 0.94, 0.11],
      r: [0, 0, -s * 0.08],
    });
    f.sphere('belt_canisters', 'titanium', 0.056, 8, 6, { p: [s * 0.22, 1.02, 0.12] });
    f.torus('canister_rings', 'emAmber', 0.058, 0.008, 4, 10, {
      p: [s * 0.22, 1.02, 0.12],
      r: [Math.PI / 2, 0, 0],
    });
  }
  f.chamferBox('coat_back_tail', 'cobalt', 0.46, 0.56, 0.08, 0.015, { p: [0, 0.92, -0.15] });
  f.box('back_hem_pipe', 'emAmber', 0.47, 0.024, 0.09, { p: [0, 0.65, -0.15] });

  // Neon-piped collar, chest lapels & bandolier
  f.cyl('coat_collar', 'cobalt', 0.16, 0.18, 0.12, 10, { p: [0, 1.65, -0.01] });
  f.torus('collar_piping', 'emAmber', 0.165, 0.012, 5, 14, { p: [0, 1.71, -0.01], r: [Math.PI / 2, 0, 0] });
  f.tube(
    'bandolier_strap',
    'obsidian',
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
    'neon_lapel_l',
    'emAmber',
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
    'neon_lapel_r',
    'emCrimson',
    [
      [0.14, 1.64, 0.13],
      [0.22, 1.4, 0.165],
      [0.16, 1.06, 0.16],
    ],
    0.011,
    8,
    4,
  );
  f.chamferBox('shoulder_pocket', 'cobalt', 0.08, 0.12, 0.1, 0.01, { p: [-0.27, 1.5, 0] });
  f.box('chest_holster', 'gunmetal', 0.12, 0.07, 0.05, { p: [-0.02, 1.36, 0.18], r: [0, 0, 0.55] });

  // Head: angular sci-fi street enforcer cyber-cowl & visor
  f.chamferBox('head_cowl', 'obsidian', 0.21, 0.25, 0.23, 0.025, { p: [0, 1.79, 0.01] });
  f.chamferBox('faceplate', 'concreteLight', 0.17, 0.14, 0.12, 0.015, { p: [0, 1.76, 0.08] });
  f.box('visor_slit', 'emAmber', 0.15, 0.032, 0.04, { p: [0, 1.81, 0.135] });
  f.chamferBox('mane_plates', 'gunmetal', 0.24, 0.16, 0.18, 0.015, { p: [0, 1.85, -0.05] });

  // FOUR ARTICULATED ARMS (connected via exact joint points)
  // Upper-Right arm: raised aiming industrial arc-pistol
  const urSh = [0.28, 1.55, 0];
  const urEl = [0.4, 1.4, 0.04];
  const urWr = [0.44, 1.63, 0.24];
  f.sphere('upper_shoulders', 'cobalt', 0.082, 8, 6, { p: urSh });
  f.limb('upper_arms', 'cobalt', urSh, urEl, 0.068, 0.058, 8);
  f.sphere('elbows', 'obsidian', 0.056, 8, 6, { p: urEl });
  f.limb('upper_forearms', 'cobalt', urEl, urWr, 0.064, 0.054, 8);
  f.limb('cuff_piping', 'emAmber', [0.43, 1.58, 0.2], urWr, 0.064, 0.064, 8);
  f.box('pistol_body', 'gunmetal', 0.045, 0.09, 0.22, { p: [0.44, 1.72, 0.31] });
  f.box('pistol_grip', 'obsidian', 0.038, 0.1, 0.05, { p: [0.44, 1.65, 0.25], r: [0.2, 0, 0] });
  f.box('pistol_core', 'emAmber', 0.05, 0.032, 0.15, { p: [0.44, 1.73, 0.33] });

  // Upper-Left arm: bent across chest/belt
  const ulSh = [-0.28, 1.55, 0];
  const ulEl = [-0.36, 1.32, 0.06];
  const ulWr = [-0.1, 1.18, 0.2];
  f.sphere('upper_shoulders', 'cobalt', 0.082, 8, 6, { p: ulSh });
  f.limb('upper_arms', 'cobalt', ulSh, ulEl, 0.068, 0.058, 8);
  f.sphere('elbows', 'obsidian', 0.056, 8, 6, { p: ulEl });
  f.limb('upper_forearms', 'cobalt', ulEl, ulWr, 0.064, 0.054, 8);
  f.limb('cuff_piping', 'emCrimson', [-0.14, 1.2, 0.18], ulWr, 0.064, 0.064, 8);
  f.sphere('hands', 'concreteLight', 0.045, 6, 5, { p: [-0.07, 1.17, 0.21] });

  // Lower-Right arm: extended outward with heavy gauntlet bracer
  const lrSh = [0.27, 1.28, -0.04];
  const lrEl = [0.42, 1.12, -0.02];
  const lrWr = [0.54, 1.14, 0.18];
  f.sphere('lower_shoulders', 'obsidian', 0.066, 8, 6, { p: lrSh });
  f.limb('lower_arms', 'cobalt', lrSh, lrEl, 0.062, 0.054, 8);
  f.limb('lower_gauntlet', 'copper', lrEl, lrWr, 0.068, 0.062, 8);
  f.limb('gauntlet_vent', 'emAmber', [0.46, 1.13, 0.05], [0.51, 1.135, 0.13], 0.072, 0.072, 6);

  // Lower-Left arm: hanging at hip gripping second industrial sidearm
  const llSh = [-0.27, 1.28, -0.04];
  const llEl = [-0.36, 1.04, -0.02];
  const llWr = [-0.35, 0.8, 0.08];
  f.sphere('lower_shoulders', 'obsidian', 0.066, 8, 6, { p: llSh });
  f.limb('lower_arms', 'cobalt', llSh, llEl, 0.062, 0.054, 8);
  f.limb('lower_forearms', 'cobalt', llEl, llWr, 0.06, 0.05, 8);
  f.limb('cuff_piping', 'emAmber', [-0.352, 0.84, 0.06], llWr, 0.06, 0.06, 8);
  f.box('hip_pistol', 'gunmetal', 0.042, 0.08, 0.2, { p: [-0.35, 0.74, 0.15], r: [0.45, 0, 0] });
  f.box('hip_pistol_core', 'emAmber', 0.046, 0.026, 0.12, { p: [-0.35, 0.74, 0.17], r: [0.45, 0, 0] });

  return f;
}

// ---------------------------------------------------------------------------
// 3. HEX DOME TROOPER (ref-69): Heavy exo-trooper + hex reactor dome + amber blade
// ---------------------------------------------------------------------------
function buildHexDomeTrooper() {
  const f = new PartForge('hex_dome_trooper');

  // Heavy armored legs & exo-greaves (~1.96m)
  for (const s of [-1, 1]) {
    f.chamferBox('boots', 'obsidian', 0.17, 0.12, 0.3, 0.015, { p: [s * 0.19, 0.06, 0.04] });
    f.chamferBox('greaves', 'gunmetal', 0.18, 0.44, 0.2, 0.018, { p: [s * 0.19, 0.34, 0] });
    f.chamferBox('knee_armor', 'titanium', 0.14, 0.15, 0.09, 0.012, { p: [s * 0.19, 0.56, 0.09] });
    f.chamferBox('thigh_armor', 'gunmetal', 0.2, 0.44, 0.22, 0.02, { p: [s * 0.2, 0.8, 0] });
    f.chamferBox('hip_pouches', 'concrete', 0.1, 0.18, 0.16, 0.012, { p: [s * 0.32, 0.96, 0.02] });
  }

  // Heavy industrial chest cuirass & high protective gorget collar
  f.chamferBox('pelvis', 'obsidian', 0.44, 0.2, 0.28, 0.02, { p: [0, 1.04, 0] });
  f.chamferBox('abdomen_plates', 'obsidian', 0.42, 0.26, 0.28, 0.018, { p: [0, 1.24, 0.01] });
  f.chamferBox('chest_cuirass', 'gunmetal', 0.58, 0.46, 0.38, 0.03, { p: [0, 1.5, 0.04] });
  f.chamferBox('chest_breastplate', 'titanium', 0.46, 0.32, 0.14, 0.02, {
    p: [0, 1.52, 0.2],
    r: [0.14, 0, 0],
  });
  f.box('chest_vent', 'emAmber', 0.18, 0.035, 0.04, { p: [0, 1.44, 0.27] });

  // High armored gorget collar framing the recessed helmet
  f.cyl('gorget_collar', 'gunmetal', 0.24, 0.28, 0.18, 10, { p: [0, 1.72, 0.02] });
  f.torus('gorget_rim', 'titanium', 0.24, 0.026, 6, 14, { p: [0, 1.81, 0.02], r: [Math.PI / 2, 0, 0] });
  f.chamferBox('helmet', 'ivoryCeramic', 0.2, 0.24, 0.23, 0.025, { p: [0, 1.8, 0.06] });
  f.box('helmet_visor', 'emCyan', 0.16, 0.034, 0.04, { p: [0, 1.82, 0.175] });

  // HEXAGONAL DORSAL REACTOR DOME (ref-69: spherical core studded with raised 3D hex armor tiles)
  f.chamferBox('reactor_pack', 'obsidian', 0.44, 0.48, 0.24, 0.02, { p: [0, 1.56, -0.24] });
  const domeCenter = new THREE.Vector3(-0.08, 1.8, -0.28);
  f.sphere('hex_dome_core', 'obsidian', 0.255, 12, 8, { p: domeCenter.toArray() });
  // Geodesic/hexagonal armor plates arranged radially across the upper/rear dome hemisphere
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
    f.cyl('hex_dome_plates', i % 3 === 0 ? 'titanium' : 'gunmetal', 0.086, 0.094, 0.036, 6, {
      p: pos.toArray(),
      r: [e.x, e.y, e.z],
    });
  }
  f.cyl('dome_shroud', 'gunmetal', 0.28, 0.3, 0.12, 6, { p: [-0.08, 1.65, -0.28], r: [0.35, 0, 0.2] });
  f.torus('dome_amber_vent', 'emAmber', 0.26, 0.022, 5, 12, {
    p: [-0.08, 1.62, -0.28],
    r: [Math.PI / 2 + 0.35, 0, 0.2],
  });
  f.chamferBox('intake_grille', 'gunmetal', 0.16, 0.22, 0.18, 0.015, { p: [0.18, 1.74, -0.24] });
  f.box('grille_louvers', 'emAmber', 0.11, 0.14, 0.04, { p: [0.18, 1.74, -0.33] });

  // Heavy asymmetrical shoulder pauldrons
  for (const s of [-1, 1]) {
    f.chamferBox('pauldrons', 'gunmetal', 0.24, 0.22, 0.3, 0.025, {
      p: [s * 0.38, 1.62, 0.02],
      r: [0, 0, -s * 0.22],
    });
  }

  // Left arm: extended outward with industrial plasma emitter + AMBER ENERGY BLADE sweeping forward-across
  const lSh = [0.38, 1.56, 0.02];
  const lEl = [0.54, 1.38, 0.08];
  const lWr = [0.58, 1.38, 0.32];
  f.limb('arm_l_upper', 'titanium', lSh, lEl, 0.086, 0.074, 8);
  f.sphere('elbow_l', 'obsidian', 0.072, 8, 6, { p: lEl });
  f.limb('emitter_gauntlet', 'gunmetal', lEl, lWr, 0.084, 0.078, 8);
  f.box('emitter_muzzle', 'titanium', 0.11, 0.1, 0.09, { p: [0.58, 1.38, 0.36], r: [0, 0.32, 0] });
  // Straight industrial plasma lance-blade rooted cleanly in emitter_muzzle, sweeping across front
  const bladeStart = [0.56, 1.38, 0.38];
  const bladeEnd = [-0.26, 1.38, 0.68];
  f.limb('amber_blade', 'emAmber', bladeStart, bladeEnd, 0.032, 0.006, 4);
  f.limb('amber_blade_core', 'emIce', bladeStart, [-0.14, 1.38, 0.64], 0.014, 0.004, 4);

  // Right arm: holding compact heavy industrial bullpup rail-carbine
  const rSh = [-0.38, 1.56, 0.02];
  const rEl = [-0.44, 1.28, 0.06];
  const rWr = [-0.44, 1.12, 0.24];
  f.limb('arm_r_upper', 'gunmetal', rSh, rEl, 0.086, 0.074, 8);
  f.limb('arm_r_forearm', 'titanium', rEl, rWr, 0.078, 0.066, 8);
  f.chamferBox('carbine_body', 'obsidian', 0.065, 0.14, 0.48, 0.01, {
    p: [-0.44, 1.04, 0.36],
    r: [0.35, 0, 0],
  });
  f.cyl('carbine_barrel', 'titanium', 0.018, 0.018, 0.22, 8, {
    p: [-0.44, 0.96, 0.58],
    r: [Math.PI / 2 + 0.35, 0, 0],
  });

  return f;
}

// ---------------------------------------------------------------------------
// 4. HEAD-TANK TROOPER (ref-70): Glass specimen cylinder helmet + shoulder lamp
// ---------------------------------------------------------------------------
function buildHeadTankTrooper() {
  const f = new PartForge('head_tank_trooper');

  // Industrial legs & heavy boots (~1.88m)
  for (const s of [-1, 1]) {
    f.chamferBox('boots', 'rubber', 0.14, 0.11, 0.26, 0.012, { p: [s * 0.16, 0.055, 0.03] });
    f.limb('legs', 'concrete', [s * 0.16, 0.1, 0], [s * 0.16, 0.54, 0], 0.068, 0.085, 8);
    f.chamferBox('knee_guards', 'gunmetal', 0.12, 0.14, 0.07, 0.012, { p: [s * 0.16, 0.54, 0.07] });
    f.limb('thighs', 'concrete', [s * 0.16, 0.54, 0], [s * 0.16, 0.96, 0], 0.085, 0.1, 8);
  }

  // Industrial chest rig & padded tactical vest
  f.chamferBox('abdomen_vest', 'rubber', 0.36, 0.34, 0.24, 0.02, { p: [0, 1.12, 0] });
  f.chamferBox('chest_rig', 'gunmetal', 0.46, 0.34, 0.3, 0.02, { p: [0, 1.38, 0.03] });
  f.chamferBox('chest_grille', 'concreteLight', 0.3, 0.18, 0.06, 0.01, { p: [0, 1.34, 0.18] });
  for (const lx of [-0.1, 0, 0.1]) {
    f.box('chest_latches', 'titanium', 0.042, 0.055, 0.05, { p: [lx, 1.48, 0.19] });
  }
  f.cyl('tank_base_flange', 'gunmetal', 0.24, 0.26, 0.06, 16, { p: [0, 1.56, 0.02] });
  f.torus('tank_seal_ring', 'titanium', 0.22, 0.016, 6, 18, { p: [0, 1.59, 0.02], r: [Math.PI / 2, 0, 0] });

  // TRANSPARENT GLASS SPECIMEN CYLINDER HELMET (ref-70)
  f.cyl('inner_neck', 'rubber', 0.065, 0.078, 0.12, 8, { p: [0, 1.63, 0.02] });
  f.sphere('inner_head', 'ivoryCeramic', 0.105, 10, 8, { p: [0, 1.76, 0.03], s: [0.92, 1.18, 1.0] });
  f.box('inner_eyes', 'obsidian', 0.11, 0.026, 0.05, { p: [0, 1.77, 0.12] });
  for (const s of [-1, 1]) {
    f.cyl('tank_rods', 'titanium', 0.008, 0.008, 0.34, 6, { p: [s * 0.16, 1.76, 0.02] });
  }
  f.cyl('specimen_glass_tank', 'glassSpecimen', 0.21, 0.21, 0.35, 20, { p: [0, 1.765, 0.02] });
  f.cyl('tank_lid', 'gunmetal', 0.225, 0.23, 0.08, 16, { p: [0, 1.97, 0.02] });
  f.cyl('tank_cap', 'titanium', 0.11, 0.14, 0.045, 10, { p: [0, 2.03, 0.02] });
  for (const s of [-1, 1]) {
    f.chamferBox('lid_clamps', 'titanium', 0.06, 0.1, 0.12, 0.008, {
      p: [s * 0.21, 1.96, 0.02],
      r: [0, 0, -s * 0.25],
    });
  }
  f.cyl('tank_antenna', 'titanium', 0.005, 0.008, 0.24, 6, { p: [0.05, 2.15, -0.02] });

  // SHOULDER WORK-LAMP (Right shoulder)
  f.limb('lamp_arm', 'titanium', [-0.25, 1.56, 0.03], [-0.29, 1.76, 0.06], 0.024, 0.02, 6);
  f.chamferBox('lamp_housing', 'gunmetal', 0.11, 0.12, 0.1, 0.01, { p: [-0.29, 1.77, 0.06] });
  f.box('lamp_lens', 'emIce', 0.075, 0.085, 0.025, { p: [-0.29, 1.77, 0.108] });
  for (const bx of [-0.022, 0.022]) {
    f.box('lamp_cage', 'obsidian', 0.01, 0.1, 0.02, { p: [-0.29 + bx, 1.77, 0.122] });
  }

  // 4-PIPE EXHAUST MANIFOLD (Left rear shoulder)
  f.chamferBox('exhaust_manifold', 'gunmetal', 0.16, 0.18, 0.16, 0.012, {
    p: [0.27, 1.56, -0.1],
    r: [-0.2, 0, -0.4],
  });
  for (let p = 0; p < 4; p++) {
    const px = 0.24 + p * 0.036;
    f.limb('exhaust_pipes', 'titanium', [px, 1.58, -0.1], [px + 0.05, 1.72, -0.2], 0.016, 0.016, 6);
  }

  // Heavy industrial arms (joint-to-joint)
  for (const s of [-1, 1]) {
    const sh = [s * 0.3, 1.48, 0];
    const el = [s * 0.36, 1.2, 0.02];
    const wr = [s * 0.34, 1.0, 0.16];
    f.chamferBox('shoulder_pads', 'gunmetal', 0.16, 0.16, 0.2, 0.015, { p: sh });
    f.limb('upper_arms', 'concreteLight', sh, el, 0.075, 0.065, 8);
    f.sphere('elbows', 'obsidian', 0.06, 8, 6, { p: el });
    f.limb('forearms', 'gunmetal', el, wr, 0.068, 0.056, 8);
  }

  return f;
}

// ---------------------------------------------------------------------------
// 5. CYBER-SKULL HUSK (ref-72): Oval glass visor + wired skull + crimson monocle + neck hoses
// ---------------------------------------------------------------------------
function buildCyberSkullHusk() {
  const f = new PartForge('cyber_skull_husk');

  // Lean skeletal-mechanical legs (~1.84m)
  for (const s of [-1, 1]) {
    f.chamferBox('feet', 'obsidian', 0.11, 0.07, 0.24, 0.01, { p: [s * 0.14, 0.035, 0.04] });
    f.limb('shin_struts', 'gunmetal', [s * 0.14, 0.06, 0], [s * 0.14, 0.53, 0.01], 0.035, 0.045, 8);
    f.limb('shin_pistons', 'titanium', [s * 0.16, 0.12, -0.045], [s * 0.16, 0.48, -0.04], 0.016, 0.016, 6);
    f.sphere('knee_rotors', 'titanium', 0.045, 8, 6, { p: [s * 0.14, 0.53, 0.01] });
    f.limb('thigh_struts', 'obsidian', [s * 0.14, 0.53, 0.01], [s * 0.14, 0.96, 0], 0.045, 0.058, 8);
  }

  // Biomechanical skeletal torso & clavicle collar manifold
  f.chamferBox('pelvis', 'obsidian', 0.28, 0.14, 0.18, 0.012, { p: [0, 0.99, 0] });
  f.cyl('spine_column', 'gunmetal', 0.065, 0.055, 0.46, 8, { p: [0, 1.24, -0.03] });
  for (let r = 0; r < 4; r++) {
    f.torus('rib_plates', 'obsidian', 0.13 + r * 0.014, 0.018, 5, 12, {
      p: [0, 1.18 + r * 0.085, 0.01],
      r: [Math.PI / 2, 0, 0],
    });
  }
  f.chamferBox('chest_manifold', 'gunmetal', 0.38, 0.16, 0.22, 0.018, { p: [0, 1.5, 0] });
  for (const s of [-1, 1]) {
    f.chamferBox('clavicle_plates', 'titanium', 0.18, 0.08, 0.14, 0.01, {
      p: [s * 0.16, 1.56, 0.06],
      r: [0.2, 0, -s * 0.24],
    });
    const sh = [s * 0.25, 1.5, 0];
    const el = [s * 0.29, 1.23, 0.02];
    const wr = [s * 0.31, 1.0, 0.15];
    f.sphere('shoulder_sockets', 'titanium', 0.058, 8, 6, { p: sh });
    f.limb('upper_arms', 'obsidian', sh, el, 0.042, 0.036, 8);
    f.sphere('elbows', 'titanium', 0.038, 6, 5, { p: el });
    f.limb('forearms', 'gunmetal', el, wr, 0.038, 0.03, 8);
    f.limb('arm_pistons', 'titanium', [s * 0.31, 1.21, -0.02], [s * 0.32, 1.04, 0.09], 0.013, 0.013, 6);
  }

  // OVAL GLASS VISOR OVER WIRED SKULL + GLOWING CRIMSON MONOCLE (ref-72)
  f.cyl('neck_chassis', 'gunmetal', 0.06, 0.075, 0.14, 8, { p: [0, 1.62, 0] });
  f.sphere('outer_helmet_shell', 'obsidian', 0.148, 12, 10, {
    p: [0, 1.78, -0.02],
    s: [0.92, 1.28, 1.05],
  });
  f.torus('visor_bezel', 'titanium', 0.132, 0.014, 6, 18, {
    p: [0, 1.78, 0.055],
    s: [0.9, 1.25, 1.0],
  });
  f.sphere('oval_glass_visor', 'glassSpecimen', 0.132, 14, 10, {
    p: [0, 1.78, 0.045],
    s: [0.88, 1.24, 0.88],
  });

  // Interior wired bone-ceramic skull
  f.sphere('skull_cranium', 'ivoryCeramic', 0.09, 10, 8, { p: [0, 1.82, 0.02], s: [0.9, 1.05, 1.0] });
  f.chamferBox('skull_cheek_jaw', 'ivoryCeramic', 0.11, 0.11, 0.11, 0.012, { p: [0, 1.71, 0.045] });
  f.box('skull_teeth', 'ivoryCeramic', 0.068, 0.026, 0.04, { p: [0, 1.685, 0.09] });
  f.box('skull_nasal', 'obsidian', 0.022, 0.03, 0.03, { p: [0, 1.735, 0.105] });
  f.sphere('right_socket', 'obsidian', 0.026, 8, 6, { p: [-0.038, 1.78, 0.092] });
  f.tube(
    'skull_wires',
    'copper',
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
  // Glowing crimson monocle on left eye socket
  f.cyl('monocle_barrel', 'titanium', 0.028, 0.03, 0.032, 10, {
    p: [0.038, 1.78, 0.094],
    r: [Math.PI / 2, 0, 0],
  });
  f.sphere('crimson_monocle', 'emCrimson', 0.02, 8, 6, { p: [0.038, 1.78, 0.108] });

  // Trailing umbilical neck hoses
  for (const s of [-1, 1]) {
    f.tube(
      'neck_hoses',
      'rubber',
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
      'titanium',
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
// 6. CHITIN VISOR STALKER (ref-73): Asymmetric chitin visor + cyan mantis blade
// ---------------------------------------------------------------------------
function buildChitinVisorStalker() {
  const f = new PartForge('chitin_visor_stalker');

  // Agile lean striker legs with blade-heel boots (~1.80m)
  for (const s of [-1, 1]) {
    f.chamferBox('striker_boots', 'voidBlack', 0.1, 0.09, 0.22, 0.01, { p: [s * 0.13, 0.045, 0.03] });
    f.box('heel_spurs', 'titanium', 0.03, 0.12, 0.06, { p: [s * 0.13, 0.07, -0.09] });
    f.limb(
      'shins',
      s === -1 ? 'voidBlack' : 'concrete',
      [s * 0.13, 0.08, 0],
      [s * 0.13, 0.53, 0.01],
      0.044,
      0.058,
      8,
    );
    f.limb(
      'thighs',
      s === -1 ? 'obsidian' : 'concrete',
      [s * 0.13, 0.53, 0.01],
      [s * 0.13, 0.94, 0],
      0.058,
      0.075,
      8,
    );
  }

  // Asymmetric biomechanical torso
  f.chamferBox('pelvis', 'obsidian', 0.28, 0.14, 0.18, 0.012, { p: [0, 0.98, 0] });
  f.cyl('torso_core', 'concrete', 0.12, 0.1, 0.44, 8, { p: [0, 1.28, 0] });
  f.chamferBox('chitin_chest_r', 'voidBlack', 0.22, 0.38, 0.24, 0.018, {
    p: [-0.08, 1.36, 0.02],
    r: [0, 0.14, -0.08],
  });
  f.extrude(
    'chitin_shoulder_fin',
    'voidBlack',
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
    f.sphere('chitin_nodes', 'emCyan', 0.014, 6, 5, { p: [-0.16, ny, 0.135] });
  }

  // ASYMMETRIC MATTE-BLACK CHITIN CRANIAL VISOR (ref-73)
  f.cyl('neck', 'concrete', 0.048, 0.058, 0.12, 8, { p: [0, 1.56, 0] });
  f.sphere('head_base', 'ivoryCeramic', 0.102, 10, 8, { p: [0, 1.69, 0.02], s: [0.9, 1.1, 1.0] });
  f.sphere('cyan_eye', 'emCyan', 0.016, 6, 5, { p: [0.038, 1.7, 0.112] });
  for (let i = 0; i < 4; i++) {
    f.extrude(
      'cyan_hair_strands',
      i % 2 === 0 ? 'emCyan' : 'cobalt',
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
  f.chamferBox('chitin_half_visor', 'voidBlack', 0.13, 0.24, 0.22, 0.015, {
    p: [-0.055, 1.7, 0.02],
    r: [0, 0.12, 0.08],
  });
  f.box('visor_shard', 'glassLens', 0.075, 0.065, 0.025, { p: [-0.05, 1.7, 0.128], r: [0, 0.2, -0.25] });
  for (const [fy, fz, len] of [
    [1.82, -0.04, 0.22],
    [1.76, -0.06, 0.26],
    [1.68, -0.05, 0.18],
  ]) {
    f.extrude(
      'chitin_head_fins',
      'voidBlack',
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

  // Left arm: sleek dark synthetic limb
  const lSh = [0.22, 1.46, 0];
  const lEl = [0.26, 1.2, -0.02];
  const lWr = [0.28, 0.96, 0.1];
  f.sphere('shoulder_l', 'concrete', 0.056, 8, 6, { p: lSh });
  f.limb('arm_l', 'concrete', lSh, lEl, 0.044, 0.038, 8);
  f.limb('forearm_l', 'obsidian', lEl, lWr, 0.04, 0.032, 8);

  // CURVED CYAN MANTIS ARM-BLADE (Right/front arm, ref-73)
  const rSh = [-0.23, 1.46, 0.02];
  const rEl = [-0.27, 1.22, 0.08];
  const rWr = [-0.18, 1.18, 0.34];
  f.sphere('chitin_shoulder_r', 'voidBlack', 0.078, 8, 6, { p: rSh });
  f.limb('chitin_upper_arm', 'voidBlack', rSh, rEl, 0.058, 0.048, 8);
  f.limb('mantis_forearm_hub', 'voidBlack', rEl, rWr, 0.062, 0.054, 8);
  f.cyl('mantis_hinge', 'titanium', 0.042, 0.042, 0.1, 8, {
    p: rWr,
    r: [0, 0, Math.PI / 2],
  });

  // Upper & lower sweeping curved mantis crescent claws + cyan energy edges
  f.tube(
    'mantis_upper_claw',
    'voidBlack',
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
    0.011,
    12,
    4,
  );

  f.tube(
    'mantis_lower_claw',
    'gunmetal',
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
    'emIce',
    [
      [-0.16, 1.14, 0.36],
      [-0.1, 0.99, 0.52],
      [0.06, 0.93, 0.64],
      [0.22, 1.05, 0.52],
    ],
    0.009,
    12,
    4,
  );

  return f;
}

// ---------------------------------------------------------------------------
// Catalog & Export Pipeline (Three.js GLTFExporter -> gltf-transform optimize/validate)
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'tesla_zealot', build: buildTeslaZealot },
  { id: 'four_armed_enforcer', build: buildFourArmedEnforcer },
  { id: 'hex_dome_trooper', build: buildHexDomeTrooper },
  { id: 'head_tank_trooper', build: buildHeadTankTrooper },
  { id: 'cyber_skull_husk', build: buildCyberSkullHusk },
  { id: 'chitin_visor_stalker', build: buildChitinVisorStalker },
];

async function exportAndOptimize(entry, exporter, io, tmpDir) {
  const forge = entry.build();
  forge.groundCenter();
  const { parts } = forge.buildParts();

  const scene = new THREE.Scene();
  scene.name = entry.id;
  const rootGroup = new THREE.Group();
  rootGroup.name = entry.id;
  scene.add(rootGroup);

  /** @type {Map<string, THREE.MeshStandardMaterial>} */
  const matCache = new Map();
  function getMaterial(matKey) {
    let m = matCache.get(matKey);
    if (m) return m;
    const spec = MATERIAL_SPECS[matKey];
    m = new THREE.MeshStandardMaterial({
      name: matKey,
      color: new THREE.Color(spec.hex),
      roughness: spec.roughness,
      metalness: spec.metalness,
      emissive: spec.emissive ? new THREE.Color(spec.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: spec.emissiveStrength ?? 1.0,
      transparent: Boolean(spec.transparent),
      opacity: spec.opacity ?? 1.0,
    });
    matCache.set(matKey, m);
    return m;
  }

  for (const part of parts) {
    const mesh = new THREE.Mesh(part.geo, getMaterial(part.mat));
    mesh.name = `${part.name}_${part.mat}`;
    rootGroup.add(mesh);
  }

  const rawGlb = await exporter.parseAsync(scene, { binary: true });
  for (const part of parts) part.geo.dispose();
  for (const m of matCache.values()) m.dispose();

  const rawPath = path.join(tmpDir, `${entry.id}.raw.glb`);
  const outPath = path.join(OUT_DIR, `${entry.id}.glb`);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(rawPath, Buffer.from(rawGlb));

  // Optimize with meshopt while preserving named sub-part nodes and distinct PBR materials
  execFileSync(
    CLI,
    [
      'optimize',
      rawPath,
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

  // Validate with gltf-transform validate (must report 0 errors)
  const valOut = execFileSync(CLI, ['validate', outPath], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const valid = /No errors found/.test(valOut);
  if (!valid) {
    throw new Error(`Validation failed for ${outPath}:\n${valOut}`);
  }

  // Inspect final optimized GLB
  const finalDoc = await io.read(outPath);
  const report = inspect(finalDoc);
  const tris = Math.round(report.scenes.properties.reduce((sum, s) => sum + s.renderVertexCount / 3, 0));
  const materials = report.materials.properties.length;
  const bytes = fs.statSync(outPath).size;
  const minY = report.scenes.properties[0]?.bboxMin?.[1] ?? 0;
  const maxY = report.scenes.properties[0]?.bboxMax?.[1] ?? 0;

  if (tris > TRI_BUDGET) {
    throw new Error(`${entry.id}: ${tris} tris exceeds budget (${TRI_BUDGET})`);
  }
  if (Math.abs(minY) > 0.01) {
    throw new Error(`${entry.id}: ground pivot drift minY=${minY}`);
  }

  return {
    id: entry.id,
    file: path.relative(ROOT, outPath),
    tris,
    materials,
    height: maxY.toFixed(2),
    kb: (bytes / 1024).toFixed(1),
    bytes,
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
const exporter = new GLTFExporter();

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-enemies-b-'));
process.on('exit', () => fs.rmSync(tmpDir, { recursive: true, force: true }));

const results = [];
for (const entry of CATALOG) {
  const res = await exportAndOptimize(entry, exporter, io, tmpDir);
  results.push(res);
  console.log(
    `[forge-b] ${res.file} | ${res.tris}/${TRI_BUDGET} tris | ${res.materials} mats | h=${res.height}m | ${res.kb} KB | valid=${res.valid}`,
  );
}

console.log(`\n[forge-b] Forged and validated ${results.length} enemy GLBs cleanly.`);
