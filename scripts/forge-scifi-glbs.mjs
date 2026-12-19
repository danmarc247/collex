#!/usr/bin/env node
/**
 * Deterministic Hard-Surface Sci-Fi GLB Forge for Collex.
 *
 * Generates 17 multi-part, PBR-authored, meshopt-compressed GLB assets:
 *  - 5 Industrial Weapons   -> public/assets/weapons/*.glb   (<= 2,500 tris each)
 *  - 6 Boss Archetypes      -> public/assets/bosses/*.glb    (<= 6,000 tris each)
 *  - 6 Architectural Landmarks -> public/assets/landmarks/*.glb (<= 3,000 tris each)
 *
 * Every asset binds strictly to DESIGN.md color tokens and MOOD.md art direction
 * (brutalist chiaroscuro, couture-sci-fi silhouettes, zero medieval tropes).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { inspect, weld } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_ROOT = path.join(ROOT, 'public', 'assets');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');

const BUDGETS = {
  weapons: 2500,
  bosses: 6000,
  landmarks: 3000,
};

// ---------------------------------------------------------------------------
// DESIGN.md PBR Material Palette (sRGB hex converted to linear RGB for glTF)
// ---------------------------------------------------------------------------
const MATERIAL_SPECS = {
  voidBlack: { hex: '#040406', roughness: 0.9, metalness: 0.05 },
  obsidian: { hex: '#0A0A0C', roughness: 0.62, metalness: 0.28 },
  rubber: { hex: '#121318', roughness: 0.86, metalness: 0.04 },
  concrete: { hex: '#2A2E33', roughness: 0.84, metalness: 0.05 },
  concreteLight: { hex: '#5D626B', roughness: 0.78, metalness: 0.06 },
  gunmetal: { hex: '#3A3D45', roughness: 0.36, metalness: 0.82 },
  titanium: { hex: '#98A0AC', roughness: 0.22, metalness: 0.9 },
  chrome: { hex: '#E4E8EE', roughness: 0.14, metalness: 0.96 },
  ceramicWhite: { hex: '#F5F5F7', roughness: 0.12, metalness: 0.06 },
  ivoryCeramic: { hex: '#EAE8E1', roughness: 0.18, metalness: 0.04 },
  ochre: { hex: '#C8A258', roughness: 0.28, metalness: 0.84 },
  copper: { hex: '#B0643A', roughness: 0.32, metalness: 0.86 },
  rust: { hex: '#7A361C', roughness: 0.56, metalness: 0.55 },
  cobalt: { hex: '#102854', roughness: 0.32, metalness: 0.74 },
  cobaltBright: { hex: '#2250A8', roughness: 0.26, metalness: 0.8 },
  roseMantle: { hex: '#7A182C', roughness: 0.68, metalness: 0.14 },
  hazardYellow: { hex: '#FFB347', roughness: 0.44, metalness: 0.12 },
  glassLens: { hex: '#0F2530', roughness: 0.08, metalness: 0.2, emissive: '#18E0D0', emissiveStrength: 0.65 },
  emCyan: { hex: '#18E0D0', roughness: 0.25, metalness: 0.1, emissive: '#18E0D0', emissiveStrength: 3.2 },
  emIce: { hex: '#D4F4FF', roughness: 0.2, metalness: 0.05, emissive: '#D4F4FF', emissiveStrength: 2.2 },
  emCrimson: { hex: '#FF2442', roughness: 0.25, metalness: 0.1, emissive: '#FF2442', emissiveStrength: 3.4 },
  emAmber: { hex: '#FFB347', roughness: 0.28, metalness: 0.12, emissive: '#FFB347', emissiveStrength: 2.8 },
  emUv: { hex: '#B088FF', roughness: 0.22, metalness: 0.08, emissive: '#B088FF', emissiveStrength: 2.1 },
  emMagenta: { hex: '#FF2E88', roughness: 0.22, metalness: 0.1, emissive: '#FF2E88', emissiveStrength: 3.6 },
  emEmerald: { hex: '#36D96A', roughness: 0.24, metalness: 0.1, emissive: '#36D96A', emissiveStrength: 3.2 },
};

function hexToLinearRgb(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

// ---------------------------------------------------------------------------
// Deterministic PRNG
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
  // Keep only position, normal, uv so mergeGeometries never fails on mismatched extras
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
      // Handle negative scale determinants by flipping winding if needed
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

  /** Hard-surface 45-degree chamfered plate (octagon/bevel box) centered on origin. */
  chamferBox(part, mat, w, h, d, bevel = 0.015, xform) {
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

  cyl(part, mat, rTop, rBot, h, seg = 12, xform) {
    return this.add(part, mat, new THREE.CylinderGeometry(rTop, rBot, h, seg, 1), xform);
  }

  cone(part, mat, r, h, seg = 12, xform) {
    return this.add(part, mat, new THREE.ConeGeometry(r, h, seg, 1), xform);
  }

  sphere(part, mat, r, wSeg = 12, hSeg = 8, xform) {
    return this.add(part, mat, new THREE.SphereGeometry(r, wSeg, hSeg), xform);
  }

  icosahedron(part, mat, r, detail = 0, xform) {
    return this.add(part, mat, new THREE.IcosahedronGeometry(r, detail), xform);
  }

  torus(part, mat, r, tube, radialSeg = 6, tubularSeg = 16, xform) {
    return this.add(part, mat, new THREE.TorusGeometry(r, tube, radialSeg, tubularSeg), xform);
  }

  lathe(part, mat, pts, seg = 16, xform) {
    const vecs = pts.map(([x, y]) => new THREE.Vector2(x, y));
    return this.add(part, mat, new THREE.LatheGeometry(vecs, seg), xform);
  }

  extrude(part, mat, pts, depth, bevel = 0, holes = [], xform) {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const hPts of holes) {
      if (typeof hPts === 'function') {
        const path = new THREE.Path();
        hPts(path);
        shape.holes.push(path);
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
      curveSegments: 18,
    });
    g.translate(0, 0, -depth / 2);
    return this.add(part, mat, g, xform);
  }

  tube(part, mat, pts, radius, tubularSeg = 16, radialSeg = 6, closed = false, xform) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return this.add(part, mat, new THREE.TubeGeometry(curve, tubularSeg, radius, radialSeg, closed), xform);
  }

  /** Connects 3D point A to point B with a cylinder of radius r. */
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

  /** Merge geometry buckets into cleanly named multi-part entries. */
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
// 1. FIVE INDUSTRIAL WEAPONS (<= 2,500 tris each)
// ---------------------------------------------------------------------------
function buildSonicPoleCannon() {
  const f = new PartForge('sonic_pole_cannon');
  // Twin-rod structural truss frame along +Y (grip at y=0)
  f.cyl('truss_frame', 'gunmetal', 0.018, 0.02, 1.18, 10, { p: [-0.018, 0.42, 0] });
  f.cyl('truss_frame', 'titanium', 0.01, 0.01, 0.98, 8, { p: [0.032, 0.48, 0] });
  for (const y of [-0.08, 0.16, 0.48, 0.78]) {
    f.chamferBox('truss_clamps', 'titanium', 0.072, 0.022, 0.034, 0.004, { p: [0.007, y, 0] });
  }
  for (const y of [0, 0.36]) {
    f.cyl('grip_wraps', 'rubber', 0.025, 0.025, 0.16, 10, { p: [-0.018, y, 0] });
  }

  // Mixer housing at butt (y = -0.27) with tactile fader rails & crimson telemetry LED
  f.chamferBox('mixer_housing', 'obsidian', 0.092, 0.2, 0.098, 0.008, { p: [0.004, -0.28, 0] });
  f.box('mixer_housing', 'ochre', 0.096, 0.032, 0.102, { p: [0.004, -0.17, 0] });
  for (let i = 0; i < 3; i++) {
    const fx = -0.022 + i * 0.022;
    f.box('mixer_faders', 'titanium', 0.007, 0.11, 0.006, { p: [fx, -0.29, 0.05] });
    f.box('mixer_faders', i === 1 ? 'emAmber' : 'chrome', 0.017, 0.014, 0.012, {
      p: [fx, -0.32 + i * 0.028, 0.054],
    });
  }
  f.sphere('mixer_led', 'emCrimson', 0.009, 8, 6, { p: [0.032, -0.21, 0.05] });

  // Central acoustic ochre housing with gunmetal end-caps
  const hy = 1.02;
  f.chamferBox('acoustic_housing', 'ochre', 0.17, 0.29, 0.14, 0.014, { p: [0.02, hy, 0] });
  f.chamferBox('housing_clamps', 'gunmetal', 0.195, 0.044, 0.165, 0.008, { p: [0.02, hy - 0.155, 0] });
  f.chamferBox('housing_clamps', 'gunmetal', 0.195, 0.044, 0.165, 0.008, { p: [0.02, hy + 0.155, 0] });

  // Dual opposing lathe-turned acoustic speaker cones (+Z and -Z)
  const conePts = [
    [0.0, -0.006],
    [0.02, -0.004],
    [0.038, -0.02],
    [0.06, -0.032],
    [0.068, -0.005],
    [0.072, 0.0],
  ];
  for (const z of [-1, 1]) {
    f.lathe('speaker_cones', 'voidBlack', conePts, 16, {
      p: [0.02, hy, z * 0.072],
      r: z > 0 ? [Math.PI / 2, 0, 0] : [-Math.PI / 2, 0, 0],
    });
    f.torus('speaker_rings', 'titanium', 0.068, 0.007, 6, 16, { p: [0.02, hy, z * 0.074] });
    f.sphere('speaker_cones', 'chrome', 0.016, 10, 6, { p: [0.02, hy, z * 0.064] });
  }

  // Cyan arc emitters + side wave guide busbar
  for (const z of [-0.046, 0.046]) {
    f.cyl('arc_emitters', 'emCyan', 0.007, 0.011, 0.17, 8, { p: [0.02, hy + 0.25, z] });
    f.cyl('arc_emitters', 'titanium', 0.015, 0.017, 0.035, 8, { p: [0.02, hy + 0.18, z] });
  }
  f.cyl('arc_emitters', 'emCyan', 0.005, 0.005, 0.66, 6, { p: [-0.036, 0.48, 0] });
  f.box('arc_emitters', 'emCyan', 0.014, 0.22, 0.014, { p: [0.115, hy, 0] });
  return f;
}

function buildArcBaton() {
  const f = new PartForge('arc_baton');
  // Insulated handle with ribbed elastomer collars + chamfered guard
  f.cyl('handle', 'rubber', 0.023, 0.026, 0.24, 12, { p: [0, 0.02, 0] });
  for (let i = 0; i < 4; i++) {
    f.torus('handle_ribs', 'gunmetal', 0.026, 0.004, 6, 12, { p: [0, -0.06 + i * 0.05, 0], r: ALONG_Z });
  }
  f.cyl('pommel', 'titanium', 0.028, 0.022, 0.032, 10, { p: [0, -0.11, 0] });
  f.chamferBox('hand_guard', 'gunmetal', 0.088, 0.032, 0.068, 0.006, { p: [0, 0.15, 0] });

  // Central high-voltage shaft + 6 stacked copper Tesla coils
  f.cyl('shaft', 'titanium', 0.017, 0.019, 0.48, 10, { p: [0, 0.39, 0] });
  for (let i = 0; i < 6; i++) {
    f.torus('copper_coils', 'copper', 0.027, 0.006, 6, 14, { p: [0, 0.24 + i * 0.044, 0], r: ALONG_Z });
  }

  // Twin side cyan busbars + ceramic insulator collar
  for (const x of [-0.026, 0.026]) {
    f.cyl('busbars', 'emCyan', 0.004, 0.004, 0.34, 6, { p: [x, 0.39, 0] });
  }
  f.cyl('insulator_collar', 'ceramicWhite', 0.028, 0.022, 0.05, 12, { p: [0, 0.62, 0] });

  // Exposed cyan plasma core + 3 splayed Tesla emitter prongs
  f.sphere('plasma_core', 'emCyan', 0.028, 12, 8, { p: [0, 0.68, 0] });
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    f.cyl('tesla_prongs', 'chrome', 0.003, 0.006, 0.14, 6, {
      p: [Math.cos(a) * 0.034, 0.7, Math.sin(a) * 0.034],
      r: [Math.sin(a) * 0.26, 0, -Math.cos(a) * 0.26],
    });
  }
  return f;
}

function buildPneumaticShotgun() {
  const f = new PartForge('pneumatic_shotgun');
  // Points along +X, grip at origin
  f.chamferBox('stock', 'obsidian', 0.28, 0.085, 0.048, 0.008, { p: [-0.2, 0.045, 0] });
  f.chamferBox('pistol_grip', 'rubber', 0.055, 0.13, 0.042, 0.007, { p: [-0.01, -0.02, 0], r: [0, 0, 0.24] });

  // Twin-chamber heavy pneumatic receiver
  f.chamferBox('receiver', 'gunmetal', 0.28, 0.098, 0.088, 0.01, { p: [0.08, 0.078, 0] });
  f.box('receiver_rail', 'titanium', 0.24, 0.016, 0.036, { p: [0.09, 0.132, 0] });

  // Twin barrels + slotted vented barrel shroud
  for (const z of [-0.024, 0.024]) {
    f.cyl('barrels', 'titanium', 0.021, 0.021, 0.54, 12, { p: [0.46, 0.1, z], r: ALONG_X });
    f.cyl('muzzle_rings', 'obsidian', 0.025, 0.025, 0.042, 12, { p: [0.72, 0.1, z], r: ALONG_X });
    f.cyl('muzzle_glow', 'emAmber', 0.014, 0.014, 0.006, 10, { p: [0.742, 0.1, z], r: ALONG_X });
  }
  // Vented shroud ribs wrapping the twin barrels
  f.box('barrel_shroud', 'gunmetal', 0.44, 0.014, 0.098, { p: [0.44, 0.13, 0] });
  for (let i = 0; i < 6; i++) {
    f.chamferBox('barrel_shroud', 'obsidian', 0.026, 0.058, 0.104, 0.004, {
      p: [0.26 + i * 0.068, 0.102, 0],
    });
  }

  // Twin underslung copper-rust pressure chambers + ribbed pump fore-grip
  for (const z of [-0.027, 0.027]) {
    f.cyl('pressure_chambers', 'rust', 0.026, 0.026, 0.3, 12, { p: [0.34, 0.038, z], r: ALONG_X });
    f.cyl('pressure_caps', 'copper', 0.028, 0.028, 0.03, 12, { p: [0.49, 0.038, z], r: ALONG_X });
  }
  f.chamferBox('pump_foregrip', 'rubber', 0.14, 0.052, 0.088, 0.008, { p: [0.31, 0.018, 0] });

  // Side pressure gauge with amber dial
  f.cyl('pressure_gauge', 'gunmetal', 0.024, 0.024, 0.018, 12, { p: [0.15, 0.06, 0.048], r: ALONG_Z });
  f.cyl('pressure_dial', 'emAmber', 0.018, 0.018, 0.006, 12, { p: [0.15, 0.06, 0.057], r: ALONG_Z });
  return f;
}

function buildRailRifle() {
  const f = new PartForge('rail_rifle');
  // Points along +X, grip at origin
  f.chamferBox('stock', 'obsidian', 0.32, 0.09, 0.048, 0.008, { p: [-0.21, 0.045, 0] });
  f.chamferBox('pistol_grip', 'rubber', 0.052, 0.12, 0.04, 0.006, { p: [-0.01, -0.02, 0], r: [0, 0, 0.25] });
  f.chamferBox('receiver', 'gunmetal', 0.34, 0.088, 0.068, 0.009, { p: [0.12, 0.068, 0] });
  f.box('safety_trim', 'emCrimson', 0.042, 0.016, 0.072, { p: [0.06, 0.082, 0] });

  // Long split electromagnetic twin rail barrel
  for (const z of [-0.021, 0.021]) {
    f.chamferBox('rail_barrels', 'titanium', 0.76, 0.026, 0.015, 0.004, { p: [0.64, 0.07, z] });
  }
  f.box('rail_core', 'emCyan', 0.72, 0.008, 0.008, { p: [0.64, 0.07, 0] });
  // Magnetic accelerator yoke clamps along the split barrel
  for (let i = 0; i < 4; i++) {
    f.chamferBox('rail_yokes', 'gunmetal', 0.036, 0.052, 0.068, 0.005, { p: [0.36 + i * 0.18, 0.07, 0] });
  }
  f.chamferBox('foregrip', 'rubber', 0.14, 0.045, 0.058, 0.007, { p: [0.27, 0.025, 0] });

  // Dorsal capacitor bank (4 angled cells behind the optic)
  for (let i = 0; i < 4; i++) {
    const cx = -0.03 + i * 0.036;
    f.cyl('capacitor_bank', 'obsidian', 0.013, 0.013, 0.052, 8, { p: [cx, 0.125, 0], r: [0, 0, -0.32] });
    f.cyl('capacitor_glow', 'emCyan', 0.011, 0.011, 0.008, 8, { p: [cx - 0.008, 0.15, 0], r: [0, 0, -0.32] });
  }

  // Telephoto optic scope (lathe-turned stepped hood + glass reticle lens)
  const scopePts = [
    [0.0, 0.0],
    [0.026, 0.0],
    [0.026, 0.1],
    [0.034, 0.11],
    [0.034, 0.27],
    [0.042, 0.29],
    [0.042, 0.4],
    [0.032, 0.41],
    [0.0, 0.41],
  ];
  f.lathe('optic_scope', 'gunmetal', scopePts, 16, { p: [0.06, 0.155, 0], r: ALONG_X });
  f.torus('optic_rings', 'chrome', 0.036, 0.005, 6, 16, { p: [0.28, 0.155, 0], r: [0, Math.PI / 2, 0] });
  f.cyl('optic_lens', 'glassLens', 0.032, 0.032, 0.005, 14, { p: [0.472, 0.155, 0], r: ALONG_X });
  f.cyl('optic_reticle', 'emIce', 0.01, 0.01, 0.006, 10, { p: [0.476, 0.155, 0], r: ALONG_X });
  f.box('optic_mount', 'obsidian', 0.08, 0.042, 0.028, { p: [0.2, 0.125, 0] });
  return f;
}

function buildIndustrialMultitool() {
  const f = new PartForge('industrial_multitool');
  // Heavy rotary plasma cutter / hydraulic clamp head along +Y (grip at y=0)
  f.cyl('grip', 'rubber', 0.026, 0.028, 0.22, 10, { p: [0, 0.0, 0] });
  // D-handle guard cage around hand
  f.chamferBox('d_guard', 'gunmetal', 0.02, 0.24, 0.036, 0.004, { p: [-0.075, 0.0, 0] });
  f.box('d_guard', 'gunmetal', 0.09, 0.022, 0.036, { p: [-0.035, 0.11, 0] });
  f.box('d_guard', 'gunmetal', 0.09, 0.022, 0.036, { p: [-0.035, -0.11, 0] });

  // Heavy ochre industrial motor housing with lateral cooling fins
  f.chamferBox('motor_housing', 'ochre', 0.15, 0.28, 0.12, 0.014, { p: [0, 0.28, 0] });
  for (let i = 0; i < 4; i++) {
    f.box('motor_fins', 'gunmetal', 0.165, 0.016, 0.132, { p: [0, 0.2 + i * 0.052, 0] });
  }
  f.box('telemetry_strip', 'emCyan', 0.014, 0.18, 0.126, { p: [0.072, 0.28, 0] });

  // Twin hydraulic clamp rams & angled steel pinch jaws
  for (const x of [-0.068, 0.068]) {
    const sign = Math.sign(x);
    f.cyl('hydraulic_rams', 'chrome', 0.018, 0.022, 0.22, 10, { p: [x, 0.51, 0], r: [0, 0, -sign * 0.16] });
    f.extrude(
      'clamp_jaws',
      'gunmetal',
      [
        [-0.022, 0],
        [0.022, 0],
        [0.032, 0.18],
        [-0.012, 0.26],
        [-0.038, 0.21],
      ],
      0.044,
      0.005,
      [],
      { p: [x * 1.15, 0.6, 0], r: [0, 0, sign * 0.22] },
    );
  }

  // Recessed rotary plasma-cutter disc + notched teeth + glowing amber plasma rim
  f.cyl('rotary_blade', 'titanium', 0.135, 0.135, 0.016, 20, { p: [0, 0.68, 0], r: ALONG_Z });
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    f.box('rotary_teeth', 'chrome', 0.022, 0.026, 0.018, {
      p: [Math.cos(a) * 0.138, 0.68 + Math.sin(a) * 0.138, 0],
      r: [0, 0, a + 0.35],
    });
  }
  f.torus('plasma_rim', 'emAmber', 0.144, 0.008, 6, 20, { p: [0, 0.68, 0] });
  f.cyl('blade_hub', 'obsidian', 0.046, 0.046, 0.038, 12, { p: [0, 0.68, 0], r: ALONG_Z });
  // Twin hydraulic feed lines from motor housing to clamp jaws
  for (const s of [-1, 1]) {
    f.tube(
      'hydraulic_lines',
      'copper',
      [
        [s * 0.072, 0.34, 0.04],
        [s * 0.105, 0.45, 0.055],
        [s * 0.088, 0.56, 0.02],
      ],
      0.007,
      10,
      5,
    );
  }
  return f;
}

// ---------------------------------------------------------------------------
// 2. SIX BOSS ARCHETYPE TOTEMS / RIGS (<= 6,000 tris each, ground-center pivot)
// ---------------------------------------------------------------------------
function buildBoss01OchreSovereign() {
  const f = new PartForge('boss_01_ochre_sovereign');
  // Monumental biomechanical chitinous gold/obsidian torso (~3.6m)
  for (const s of [-1, 1]) {
    // Articulated lower pylon legs
    f.chamferBox('legs', 'obsidian', 0.34, 0.95, 0.38, 0.03, {
      p: [s * 0.42, 0.48, 0],
      r: [0, 0, -s * 0.12],
    });
    f.chamferBox('legs', 'ochre', 0.26, 0.62, 0.3, 0.025, {
      p: [s * 0.54, 1.16, -0.05],
      r: [0.1, 0, s * 0.16],
    });
    f.chamferBox('feet', 'gunmetal', 0.38, 0.16, 0.54, 0.02, { p: [s * 0.38, 0.08, 0.08] });
  }
  // Layered chitinous abdominal & thoracic plates
  for (let i = 0; i < 4; i++) {
    const y = 1.48 + i * 0.24;
    const w = 0.68 + i * 0.14;
    f.chamferBox('chitin_torso', 'obsidian', w, 0.24, 0.48 + i * 0.06, 0.03, { p: [0, y, 0] });
    f.box('ochre_trim', 'ochre', w + 0.05, 0.05, 0.52 + i * 0.06, { p: [0, y + 0.09, 0.02] });
  }
  f.chamferBox('chest_core', 'ochre', 0.98, 0.56, 0.68, 0.04, { p: [0, 2.38, 0.04] });
  f.sphere('core_reactor', 'emAmber', 0.16, 12, 8, { p: [0, 2.38, 0.34] });

  // Head & horned biomechanical crown
  f.chamferBox('head', 'obsidian', 0.38, 0.44, 0.42, 0.03, { p: [0, 2.95, 0.1] });
  f.box('visor', 'emAmber', 0.28, 0.05, 0.06, { p: [0, 2.98, 0.31] });
  for (const s of [-1, 1]) {
    f.extrude(
      'crown_horns',
      'ochre',
      [
        [0, 0],
        [0.14, 0.04],
        [0.34, 0.56],
        [0.24, 0.62],
        [0.02, 0.18],
      ],
      0.08,
      0.01,
      [],
      { p: [s * 0.14, 3.12, 0.06], s: [s, 1, 1] },
    );
    // Swept dorsal blades (3 tiered pairs behind shoulders)
    for (let b = 0; b < 3; b++) {
      f.extrude(
        'dorsal_blades',
        b === 1 ? 'ochre' : 'obsidian',
        [
          [0, 0],
          [0.26, 0.18],
          [1.25 - b * 0.18, 0.95 - b * 0.14],
          [1.08 - b * 0.18, 1.05 - b * 0.14],
          [0.08, 0.36],
        ],
        0.07,
        0.01,
        [],
        {
          p: [s * 0.38, 2.32 - b * 0.18, -0.26 - b * 0.12],
          r: [-0.22 - b * 0.08, -s * (0.28 + b * 0.12), 0],
          s: [s, 1, 1],
        },
      );
      // Glowing amber dorsal power filaments bridging spine to blade
      f.tube(
        'amber_filaments',
        'emAmber',
        [
          [s * 0.12, 2.15 - b * 0.16, -0.24],
          [s * 0.55, 2.55 - b * 0.18, -0.45],
          [s * (0.95 - b * 0.12), 2.95 - b * 0.22, -0.35],
        ],
        0.022,
        12,
        6,
      );
    }
    // Heavy cybernetic gaunt arms
    f.chamferBox('arms', 'gunmetal', 0.36, 0.92, 0.34, 0.03, {
      p: [s * 0.84, 2.1, 0.06],
      r: [0.15, 0, -s * 0.18],
    });
    f.chamferBox('arms', 'ochre', 0.28, 0.72, 0.28, 0.025, { p: [s * 0.98, 1.38, 0.24], r: [-0.35, 0, 0] });
  }
  return f;
}

function buildBoss02CobaltLeviathan() {
  const f = new PartForge('boss_02_cobalt_leviathan');
  // Mechanical pedestal base + coiled S-curve ribbed cobalt serpent spine (~3.7m)
  f.cyl('pedestal', 'obsidian', 0.92, 1.08, 0.28, 16, { p: [0, 0.14, 0] });
  f.torus('pedestal_ring', 'titanium', 0.96, 0.04, 6, 20, { p: [0, 0.28, 0], r: ALONG_Z });

  const spineSegs = 9;
  for (let i = 0; i < spineSegs; i++) {
    const t = i / (spineSegs - 1);
    const y = 0.42 + t * 2.55;
    const x = Math.sin(t * Math.PI * 1.4) * 0.44;
    const z = Math.cos(t * Math.PI * 1.2) * 0.28 - 0.1;
    const r = 0.42 - t * 0.14;
    f.cyl('serpent_spine', i % 2 === 0 ? 'cobalt' : 'cobaltBright', r, r * 1.08, 0.34, 12, {
      p: [x, y, z],
      r: [0.22 * Math.cos(t * 3), 0, -0.28 * Math.sin(t * 3)],
    });
    f.torus('spine_ribs', 'titanium', r + 0.03, 0.028, 6, 14, {
      p: [x, y + 0.1, z],
      r: [Math.PI / 2 + 0.2 * Math.cos(t * 3), 0, 0],
    });
  }

  // Fierce angular cobalt Leviathan crest / head at apex
  f.chamferBox('leviathan_head', 'cobaltBright', 0.62, 0.54, 0.78, 0.04, {
    p: [0.1, 3.22, 0.22],
    r: [0.15, 0, 0],
  });
  f.extrude(
    'head_crest',
    'titanium',
    [
      [-0.24, 0],
      [0.24, 0],
      [0.14, 0.64],
      [0, 0.78],
      [-0.14, 0.64],
    ],
    0.1,
    0.015,
    [],
    { p: [0.1, 3.38, 0.08], r: [-0.3, 0, 0] },
  );
  for (const s of [-1, 1]) {
    f.box('optic_sensors', 'emCyan', 0.16, 0.06, 0.08, { p: [0.1 + s * 0.18, 3.25, 0.58] });
  }

  // 3 Concentric tilted astrolabe gear rings orbiting the upper spine
  const ringConfigs = [
    { r: 1.25, tilt: [0.42, 0.25, 0.15], mat: 'titanium', teeth: 12 },
    { r: 1.0, tilt: [-0.38, 0.55, -0.2], mat: 'cobaltBright', teeth: 10 },
    { r: 0.76, tilt: [0.85, -0.3, 0.45], mat: 'ochre', teeth: 8 },
  ];
  for (const rc of ringConfigs) {
    f.torus('astrolabe_rings', rc.mat, rc.r, 0.036, 6, 28, { p: [0, 2.15, 0], r: rc.tilt });
    for (let k = 0; k < rc.teeth; k++) {
      const a = (k * Math.PI * 2) / rc.teeth;
      const v = new THREE.Vector3(Math.cos(a) * (rc.r + 0.06), Math.sin(a) * (rc.r + 0.06), 0);
      v.applyEuler(new THREE.Euler(...rc.tilt));
      f.box('astrolabe_teeth', rc.mat, 0.07, 0.07, 0.04, {
        p: [v.x, 2.15 + v.y, v.z],
        r: rc.tilt,
      });
    }
  }
  f.sphere('astrolabe_core', 'emCyan', 0.22, 12, 8, { p: [0, 2.15, 0] });
  return f;
}

function buildBoss03ChromeDreadnought() {
  const f = new PartForge('boss_03_chrome_dreadnought');
  // Heavy hydraulic twin-piston legs + brushed chrome dreadnought hull (~3.9m)
  for (const s of [-1, 1]) {
    f.chamferBox('legs', 'gunmetal', 0.44, 0.92, 0.48, 0.04, { p: [s * 0.48, 0.46, 0] });
    f.cyl('pistons', 'chrome', 0.07, 0.07, 0.85, 8, { p: [s * 0.62, 0.92, -0.18] });
    f.chamferBox('legs', 'chrome', 0.46, 0.66, 0.5, 0.04, { p: [s * 0.5, 1.24, 0.04] });
    f.chamferBox('feet', 'obsidian', 0.52, 0.16, 0.64, 0.025, { p: [s * 0.48, 0.08, 0.08] });
  }
  // Wide brutalist chrome hull & shoulder pauldrons
  f.chamferBox('hull', 'chrome', 1.48, 0.98, 0.88, 0.06, { p: [0, 2.08, 0] });
  f.chamferBox('prow_helm', 'chrome', 0.48, 0.46, 0.52, 0.04, { p: [0, 2.74, 0.14] });
  f.box('visor_slit', 'emCrimson', 0.36, 0.048, 0.06, { p: [0, 2.76, 0.4] });
  for (const s of [-1, 1]) {
    f.chamferBox('pauldrons', 'chrome', 0.58, 0.54, 0.72, 0.05, {
      p: [s * 0.96, 2.42, 0],
      r: [0, 0, -s * 0.2],
    });
    f.chamferBox('arms', 'gunmetal', 0.38, 1.15, 0.38, 0.03, { p: [s * 1.06, 1.56, 0.12] });
  }

  // 4 Towering vertical stabilizer fins rising above the hull
  for (const [fx, fz, h] of [
    [-0.46, -0.34, 1.38],
    [0.46, -0.34, 1.38],
    [-0.22, -0.44, 1.12],
    [0.22, -0.44, 1.12],
  ]) {
    f.extrude(
      'stabilizer_fins',
      'chrome',
      [
        [0, 0],
        [0.42, 0.06],
        [0.22, h],
        [0.02, h * 0.86],
      ],
      0.08,
      0.012,
      [],
      { p: [fx, 2.52, fz], r: [0, Math.PI / 2, 0] },
    );
  }

  // Dorsal/flank turbine exhaust vents glowing arterial crimson
  for (const s of [-1, 1]) {
    for (let v = 0; v < 3; v++) {
      f.cyl('exhaust_cowls', 'gunmetal', 0.13, 0.15, 0.24, 10, {
        p: [s * 0.68, 2.18 - v * 0.24, -0.48],
        r: [Math.PI / 2 - 0.3, 0, 0],
      });
      f.cyl('exhaust_vents', 'emCrimson', 0.095, 0.095, 0.04, 10, {
        p: [s * 0.68, 2.15 - v * 0.24, -0.58],
        r: [Math.PI / 2 - 0.3, 0, 0],
      });
    }
  }
  // Dorsal spine vertebrae + shoulder pistons for silhouette density
  for (let v = 0; v < 5; v++) {
    f.chamferBox('dorsal_spine', 'gunmetal', 0.24, 0.14, 0.26, 0.02, { p: [0, 1.65 + v * 0.22, -0.46] });
  }
  f.box('chest_vent', 'emCrimson', 0.56, 0.12, 0.08, { p: [0, 2.12, 0.44] });
  return f;
}

function buildBoss04InkColossus() {
  const f = new PartForge('boss_04_ink_colossus');
  // Stark pitch-black jagged monolith silhouette + razor magenta/emerald discharge arcs (~3.8m)
  f.chamferBox('base_monolith', 'voidBlack', 1.3, 0.28, 1.1, 0.04, { p: [0, 0.14, 0] });
  for (const s of [-1, 1]) {
    f.extrude(
      'ink_legs',
      'voidBlack',
      [
        [-0.22, 0],
        [0.24, 0],
        [0.3, 1.35],
        [-0.14, 1.48],
      ],
      0.38,
      0.03,
      [],
      { p: [s * 0.4, 0.24, 0], r: [0, 0, s * 0.08] },
    );
  }
  // Towering asymmetrical jagged obsidian monolith torso + shoulder spires
  f.extrude(
    'ink_torso',
    'voidBlack',
    [
      [-0.58, 0],
      [0.58, 0],
      [0.82, 1.15],
      [0.42, 1.72],
      [-0.36, 1.85],
      [-0.86, 1.24],
    ],
    0.58,
    0.04,
    [],
    { p: [0, 1.56, 0] },
  );
  // Jagged floating monolith spires & asymmetric crown
  const shards = [
    { p: [-0.92, 3.05, 0.05], r: [0.1, 0.2, 0.28], s: [0.22, 1.05, 0.22] },
    { p: [0.88, 2.95, -0.05], r: [-0.15, -0.2, -0.32], s: [0.24, 1.18, 0.24] },
    { p: [0.04, 3.46, 0.06], r: [0.08, 0.1, -0.08], s: [0.36, 0.72, 0.34] },
    { p: [-1.18, 2.02, 0.25], r: [0.2, 0, 0.42], s: [0.18, 0.84, 0.18] },
    { p: [1.16, 1.94, 0.2], r: [-0.2, 0, -0.38], s: [0.18, 0.84, 0.18] },
  ];
  for (const sh of shards) {
    f.chamferBox('ink_shards', 'voidBlack', sh.s[0], sh.s[1], sh.s[2], 0.025, { p: sh.p, r: sh.r });
  }
  f.box('edge_trim', 'concrete', 0.18, 0.92, 0.62, { p: [0, 2.38, 0] });

  // Deterministic razor-sharp magenta & emerald discharge arcs bridging the monolith shards
  const arcSpecs = [
    { mat: 'emMagenta', a: [-0.92, 3.4, 0.08], b: [0.88, 3.3, -0.04], amp: 0.22 },
    { mat: 'emEmerald', a: [-0.85, 2.6, 0.32], b: [0.05, 3.4, 0.22], amp: 0.18 },
    { mat: 'emMagenta', a: [0.05, 2.2, 0.34], b: [1.15, 2.3, 0.24], amp: 0.2 },
    { mat: 'emEmerald', a: [-1.12, 1.6, 0.28], b: [-0.45, 0.9, 0.22], amp: 0.16 },
    { mat: 'emMagenta', a: [0.45, 0.9, 0.22], b: [1.1, 1.6, 0.22], amp: 0.16 },
    { mat: 'emEmerald', a: [-0.2, 2.5, -0.35], b: [0.75, 2.9, -0.3], amp: 0.18 },
  ];
  for (const arc of arcSpecs) {
    const pts = [];
    const segs = 6;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const jitter = i === 0 || i === segs ? 0 : 1;
      pts.push([
        arc.a[0] + (arc.b[0] - arc.a[0]) * t + (f.rng() - 0.5) * arc.amp * jitter,
        arc.a[1] + (arc.b[1] - arc.a[1]) * t + (f.rng() - 0.5) * arc.amp * jitter,
        arc.a[2] + (arc.b[2] - arc.a[2]) * t + (f.rng() - 0.5) * arc.amp * jitter,
      ]);
    }
    f.tube('discharge_arcs', arc.mat, pts, 0.024, 14, 5);
  }
  return f;
}

function buildBoss05MaskedWraith() {
  const f = new PartForge('boss_05_masked_wraith');
  // Tall four-armed gaunt chassis + angular porcelain-white mask + single crimson optic (~3.7m)
  for (const s of [-1, 1]) {
    f.cyl('gaunt_legs', 'obsidian', 0.09, 0.07, 1.48, 8, { p: [s * 0.22, 0.74, 0], r: [0, 0, s * 0.04] });
    f.chamferBox('feet', 'obsidian', 0.16, 0.1, 0.34, 0.015, { p: [s * 0.24, 0.05, 0.06] });
  }
  // Elongated gaunt chassis & tattered rose-crimson mantle shoulder plates
  f.chamferBox('gaunt_torso', 'obsidian', 0.44, 1.38, 0.3, 0.03, { p: [0, 2.08, 0] });
  for (const s of [-1, 1]) {
    f.extrude(
      'mantle_plates',
      'roseMantle',
      [
        [0, 0],
        [0.52, -0.14],
        [0.64, -1.12],
        [0.24, -1.42],
        [0.06, -0.82],
      ],
      0.06,
      0.01,
      [],
      { p: [s * 0.2, 2.74, -0.06], r: [0.1, s * 0.15, 0], s: [s, 1, 1] },
    );
    // 4 articulated gaunt arms (upper & lower pairs)
    for (const [ay, az, rotZ] of [
      [2.56, 0.08, 0.55],
      [2.16, 0.14, 1.05],
    ]) {
      f.cyl('gaunt_arms', 'obsidian', 0.048, 0.038, 0.82, 8, {
        p: [s * 0.52, ay - 0.18, az],
        r: [0.22, 0, -s * rotZ],
      });
      f.cyl('gaunt_arms', 'titanium', 0.034, 0.02, 0.72, 8, {
        p: [s * 0.94, ay - 0.46, az + 0.26],
        r: [-0.5, 0, -s * (rotZ * 0.45)],
      });
    }
    // Draped brass/ochre chains hanging from waist & shoulders
    f.tube(
      'hanging_chains',
      'ochre',
      [
        [s * 0.24, 2.48, 0.16],
        [s * 0.36, 1.72, 0.22],
        [s * 0.18, 0.92, 0.12],
      ],
      0.016,
      12,
      5,
    );
  }

  // Stark angular porcelain-white mask + single glowing arterial crimson optic
  f.extrude(
    'porcelain_mask',
    'ceramicWhite',
    [
      [0, -0.34],
      [0.24, -0.14],
      [0.28, 0.22],
      [0.12, 0.4],
      [-0.12, 0.4],
      [-0.28, 0.22],
      [-0.24, -0.14],
    ],
    0.18,
    0.02,
    [],
    { p: [0, 3.18, 0.14] },
  );
  f.sphere('crimson_optic', 'emCrimson', 0.068, 10, 8, { p: [0.09, 3.22, 0.25] });
  f.torus('optic_bezel', 'obsidian', 0.082, 0.012, 6, 14, { p: [0.09, 3.22, 0.25] });
  return f;
}

function buildBoss06PaleSovereign() {
  const f = new PartForge('boss_06_pale_sovereign');
  // Pale cybernetic sovereign + matte-black jawplate + bronze cranial crest + horizontal glowing slit optics (~3.9m)
  for (const s of [-1, 1]) {
    f.chamferBox('legs', 'ivoryCeramic', 0.34, 0.98, 0.38, 0.03, { p: [s * 0.36, 0.49, 0] });
    f.chamferBox('legs', 'gunmetal', 0.32, 0.72, 0.34, 0.025, { p: [s * 0.38, 1.24, 0.02] });
    f.chamferBox('feet', 'obsidian', 0.36, 0.14, 0.5, 0.02, { p: [s * 0.36, 0.07, 0.07] });
  }
  // Pale sculpted cybernetic torso + dark titanium ribs
  f.chamferBox('endoskeleton', 'gunmetal', 0.82, 1.24, 0.52, 0.04, { p: [0, 2.08, 0] });
  for (let i = 0; i < 4; i++) {
    f.box('rib_plates', 'obsidian', 0.78, 0.06, 0.56, { p: [0, 1.62 + i * 0.16, 0.02] });
  }
  f.chamferBox('ceramic_chest', 'ivoryCeramic', 1.04, 0.72, 0.62, 0.045, { p: [0, 2.38, 0.04] });
  for (const s of [-1, 1]) {
    f.chamferBox('shoulder_pylons', 'ivoryCeramic', 0.44, 0.78, 0.54, 0.04, {
      p: [s * 0.76, 2.66, 0],
      r: [0, 0, -s * 0.16],
    });
    f.chamferBox('arms', 'gunmetal', 0.28, 1.1, 0.28, 0.025, { p: [s * 0.82, 1.82, 0.1] });
    f.chamferBox('gauntlets', 'ivoryCeramic', 0.32, 0.46, 0.32, 0.025, { p: [s * 0.84, 1.32, 0.18] });
  }

  // Pale cranium + heavy matte-black jawplate + bronze cranial crest + horizontal glowing slit optics
  f.chamferBox('cranium', 'ivoryCeramic', 0.42, 0.52, 0.44, 0.035, { p: [0, 3.16, 0.08] });
  f.chamferBox('jawplate', 'obsidian', 0.46, 0.24, 0.48, 0.025, { p: [0, 2.94, 0.12] });
  f.extrude(
    'bronze_crest',
    'ochre',
    [
      [-0.22, 0],
      [0.22, 0],
      [0.34, 0.52],
      [0, 0.68],
      [-0.34, 0.52],
    ],
    0.09,
    0.015,
    [],
    { p: [0, 3.38, 0.04], r: [-0.15, 0, 0] },
  );
  // Horizontal glowing slit optics + cold cyan core flare behind head
  f.box('slit_optics', 'emCrimson', 0.34, 0.036, 0.06, { p: [0, 3.16, 0.31] });
  f.box('slit_optics', 'emCrimson', 0.24, 0.022, 0.06, { p: [0, 3.23, 0.3] });
  f.torus('sovereign_halo', 'emIce', 0.68, 0.018, 6, 28, { p: [0, 3.18, -0.24] });
  return f;
}

// ---------------------------------------------------------------------------
// 3. SIX ARCHITECTURAL LANDMARKS (<= 3,000 tris each, ground-center pivot)
// ---------------------------------------------------------------------------
function buildPatchBayConsole() {
  const f = new PartForge('patch_bay_console');
  // Angled modular analog patch-bay rack (~1.8m wide x 1.55m tall)
  f.chamferBox('plinth', 'obsidian', 1.82, 0.14, 0.96, 0.015, { p: [0, 0.07, 0] });
  for (const x of [-0.82, 0.82]) {
    f.chamferBox('side_frames', 'gunmetal', 0.08, 1.08, 0.82, 0.012, { p: [x, 0.66, -0.04] });
  }
  // Canted desk + 3 angled modular patch-bay rack bays
  f.chamferBox('desk_deck', 'obsidian', 1.62, 0.08, 0.48, 0.01, { p: [0, 0.78, 0.22], r: [0.18, 0, 0] });
  f.chamferBox('rack_bay', 'obsidian', 1.6, 0.68, 0.36, 0.012, { p: [0, 1.08, -0.18], r: [-0.36, 0, 0] });

  // 3 modular faceplates with pinpoint LED matrix & rotary knobs
  for (let bay = 0; bay < 3; bay++) {
    const bx = -0.5 + bay * 0.5;
    f.box('faceplates', 'gunmetal', 0.46, 0.56, 0.02, { p: [bx, 1.08, -0.01], r: [-0.36, 0, 0] });
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        const px = bx - 0.15 + col * 0.1;
        const py = 1.24 - row * 0.14;
        const pz = 0.04 - row * 0.05;
        const isLed = (bay + row + col) % 3 === 0;
        const mat = isLed ? (col === 3 ? 'emCrimson' : 'emCyan') : 'titanium';
        f.cyl(isLed ? 'led_matrix' : 'jacks', mat, 0.012, 0.012, 0.02, 6, {
          p: [px, py, pz],
          r: [Math.PI / 2 - 0.36, 0, 0],
        });
      }
    }
  }

  // Deterministic looping patch cables across the front rack
  const cableRoutes = [
    [
      [-0.65, 1.24, 0.05],
      [-0.52, 0.88, 0.26],
      [-0.15, 0.96, 0.14],
    ],
    [
      [-0.45, 1.1, 0.08],
      [-0.1, 0.78, 0.28],
      [0.35, 1.1, 0.08],
    ],
    [
      [0.05, 1.24, 0.05],
      [0.24, 0.86, 0.25],
      [0.55, 0.96, 0.14],
    ],
    [
      [-0.25, 0.96, 0.12],
      [0.08, 0.72, 0.3],
      [0.65, 1.24, 0.05],
    ],
  ];
  for (const pts of cableRoutes) {
    f.tube('patch_cables', 'rubber', pts, 0.013, 14, 5);
  }

  // Articulated gooseneck task lamp arching over the center bay
  f.tube(
    'gooseneck_lamp',
    'titanium',
    [
      [0.42, 1.38, -0.22],
      [0.38, 1.64, -0.04],
      [0.18, 1.68, 0.22],
      [0.04, 1.56, 0.26],
    ],
    0.018,
    12,
    6,
  );
  f.cone('lamp_hood', 'obsidian', 0.09, 0.14, 10, { p: [0.02, 1.54, 0.26], r: [0.2, 0, 0.25] });
  f.sphere('lamp_bulb', 'emAmber', 0.045, 8, 6, { p: [0.01, 1.49, 0.26] });
  return f;
}

function buildTriptychMonolith() {
  const f = new PartForge('triptych_monolith');
  // Giant 3-panel pitch-black mullioned backlit monolith frame (4.8m wide x 4.2m tall)
  f.chamferBox('plinth', 'voidBlack', 5.0, 0.22, 0.72, 0.02, { p: [0, 0.11, 0] });
  f.box('top_beam', 'voidBlack', 4.96, 0.24, 0.56, { p: [0, 4.1, 0] });
  for (const mx of [-2.4, -0.82, 0.82, 2.4]) {
    f.box('mullions', 'voidBlack', 0.16, 4.0, 0.54, { p: [mx, 2.1, 0] });
  }
  // Rear structural truss struts
  for (const rx of [-1.6, 0, 1.6]) {
    f.box('rear_bracing', 'gunmetal', 0.12, 3.8, 0.18, { p: [rx, 2.1, -0.26] });
  }
  // 3 towering luminous ice-white backlit triptych screens with subtle scanline louver bars
  for (const px of [-1.61, 0, 1.61]) {
    f.box('backlit_panels', 'emIce', 1.42, 3.76, 0.12, { p: [px, 2.1, 0] });
    for (let r = 0; r < 5; r++) {
      f.box('scanline_louvers', 'voidBlack', 1.44, 0.032, 0.16, { p: [px, 0.75 + r * 0.68, 0] });
    }
  }
  return f;
}

function buildBloomPanelWall() {
  const f = new PartForge('bloom_panel_wall');
  // Tall thin-mullioned backlit multi-panel gallery wall (4.6m wide x 4.4m tall)
  f.chamferBox('base_shoes', 'gunmetal', 4.72, 0.14, 0.48, 0.015, { p: [0, 0.07, 0] });
  // Thin pitch-black 4x3 grid mullions
  for (let c = 0; c <= 4; c++) {
    f.box('thin_mullions', 'voidBlack', 0.07, 4.3, 0.36, { p: [-2.28 + c * 1.14, 2.24, 0] });
  }
  for (let r = 0; r <= 3; r++) {
    f.box('thin_mullions', 'voidBlack', 4.64, 0.07, 0.36, { p: [0, 0.14 + r * 1.4, 0] });
  }
  // 12 backlit diffuser panels alternating cool lilac-UV and ice-white + geometric blossom nodes
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const px = -1.71 + c * 1.14;
      const py = 0.84 + r * 1.4;
      const isIce = (r + c) % 3 === 1;
      f.box('bloom_panes', isIce ? 'emIce' : 'emUv', 1.07, 1.33, 0.12, { p: [px, py, 0] });
      f.sphere('bloom_clusters', isIce ? 'emUv' : 'emIce', 0.12, 8, 6, { p: [px, py, 0.07] });
    }
  }
  return f;
}

function buildVoronoiCoralColumn() {
  const f = new PartForge('voronoi_coral_column');
  // Perforated ivory-ceramic organic cellular column (~3.8m tall)
  f.chamferBox('plinth', 'concrete', 1.18, 0.2, 1.18, 0.03, { p: [0, 0.1, 0] });
  f.cyl('plinth_collar', 'ivoryCeramic', 0.48, 0.56, 0.14, 14, { p: [0, 0.27, 0] });
  f.cyl('capital_collar', 'ivoryCeramic', 0.56, 0.46, 0.16, 14, { p: [0, 3.68, 0] });
  f.chamferBox('capital', 'concrete', 1.14, 0.16, 1.14, 0.03, { p: [0, 3.84, 0] });

  // Inner dark shadowed structural core
  f.cyl('inner_core', 'voidBlack', 0.16, 0.22, 3.3, 10, { p: [0, 1.98, 0] });
  f.torus('floor_accent', 'emCyan', 0.52, 0.018, 6, 20, { p: [0, 0.21, 0], r: ALONG_Z });

  // Generate organic Voronoi-like lattice rings (5 rings x 6 nodes) and connect neighbors with open-ended struts
  const rings = 5;
  const cols = 6;
  const nodes = [];
  for (let r = 0; r < rings; r++) {
    const t = r / (rings - 1);
    const y = 0.34 + t * 3.28;
    // Subtle organic hyperboloid waist curve
    const rad = 0.32 + Math.abs(t - 0.5) ** 1.5 * 2.8 * 0.16;
    const row = [];
    for (let c = 0; c < cols; c++) {
      const baseAngle = (c * Math.PI * 2) / cols + (r % 2) * (Math.PI / cols);
      const a = baseAngle + (f.rng() - 0.5) * 0.22;
      const py = y + (r === 0 || r === rings - 1 ? 0 : (f.rng() - 0.5) * 0.16);
      const p = [Math.cos(a) * rad, py, Math.sin(a) * rad];
      row.push(p);
      f.icosahedron('ceramic_nodes', 'ivoryCeramic', 0.046, 0, { p });
    }
    nodes.push(row);
  }
  for (let r = 0; r < rings; r++) {
    for (let c = 0; c < cols; c++) {
      const a = nodes[r][c];
      const nextCol = nodes[r][(c + 1) % cols];
      f.strut('ceramic_lattice', 'ivoryCeramic', a, nextCol, 0.032, 6, true);
      if (r < rings - 1) {
        const upA = nodes[r + 1][c];
        const upB = nodes[r + 1][(c + (r % 2 === 0 ? 5 : 1)) % cols];
        f.strut('ceramic_lattice', 'ivoryCeramic', a, upA, 0.034, 6, true);
        f.strut('ceramic_lattice', 'ivoryCeramic', a, upB, 0.03, 6, true);
      }
    }
  }
  return f;
}

function buildSubdeckNumberedColumn() {
  const f = new PartForge('subdeck_numbered_column');
  // Chamfered brutalist parking-deck column with yellow hazard band & exposed conduit pipes (4.0m tall)
  f.chamferBox('footing', 'concrete', 1.12, 0.24, 1.12, 0.04, { p: [0, 0.12, 0] });
  f.chamferBox('concrete_pillar', 'concrete', 0.84, 3.64, 0.84, 0.09, { p: [0, 2.06, 0] });
  f.chamferBox('capital', 'concreteLight', 1.04, 0.22, 1.04, 0.03, { p: [0, 3.98, 0] });

  // Yellow hazard band + dark diagonal hazard chevrons around lower-mid waist
  f.chamferBox('hazard_band', 'hazardYellow', 0.88, 0.44, 0.88, 0.08, { p: [0, 1.24, 0] });
  for (const faceRot of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    for (let i = -1; i <= 1; i++) {
      f.box('hazard_stripes', 'obsidian', 0.07, 0.44, 0.02, {
        p: [
          Math.sin(faceRot) * 0.445 + Math.cos(faceRot) * (i * 0.2),
          1.24,
          Math.cos(faceRot) * 0.445 - Math.sin(faceRot) * (i * 0.2),
        ],
        r: [0, faceRot, 0.42],
      });
    }
  }

  // Exposed vertical steel conduit pipes + mounting brackets
  for (const [px, pz] of [
    [-0.45, 0.16],
    [-0.45, -0.16],
    [0.45, 0.12],
  ]) {
    f.cyl('conduit_pipes', 'titanium', 0.032, 0.032, 3.68, 8, { p: [px, 2.06, pz] });
    for (const by of [0.65, 1.85, 3.1]) {
      f.box('conduit_brackets', 'gunmetal', 0.09, 0.04, 0.09, { p: [px * 0.96, by, pz] });
    }
  }
  // Recessed sub-deck telemetry junction box + cyan indicator strip
  f.chamferBox('junction_box', 'gunmetal', 0.26, 0.34, 0.09, 0.01, { p: [0, 1.72, 0.43] });
  f.box('telemetry_strip', 'emCyan', 0.18, 0.035, 0.02, { p: [0, 1.8, 0.48] });
  return f;
}

function buildFinaleSplitMonolith() {
  const f = new PartForge('finale_split_monolith');
  // Towering split concrete monoliths with concentric crimson-rimmed circular portal cutouts (5.0m tall)
  f.chamferBox('threshold_plinth', 'concrete', 5.6, 0.24, 1.38, 0.03, { p: [0, 0.12, 0] });
  f.box('overhead_lintel', 'concreteLight', 5.2, 0.32, 0.72, { p: [0, 4.84, 0] });

  // Twin split monolith slabs pierced symmetrically by circular portal cutouts
  for (const s of [-1, 1]) {
    const holeX = 0.0;
    const holeY = 2.48;
    const holeR = 0.72;
    f.extrude(
      'split_monoliths',
      'concrete',
      [
        [-1.08, 0],
        [1.08, 0],
        [0.98, 4.5],
        [-1.02, 4.5],
      ],
      0.56,
      0,
      [
        (path) => {
          path.absarc(holeX, holeY, holeR, 0, Math.PI * 2, true);
        },
      ],
      { p: [s * 1.44, 0.22, 0] },
    );

    // Stepped concentric portal trim rings + glowing arterial crimson inner rim
    const portalCenter = [s * 1.44, 0.22 + holeY, 0];
    f.torus('portal_outer_ring', 'concreteLight', holeR + 0.08, 0.055, 5, 22, { p: portalCenter });
    f.torus('portal_inner_frame', 'gunmetal', holeR + 0.01, 0.045, 5, 22, { p: portalCenter });
    for (const zOff of [-0.28, 0.28]) {
      f.torus('crimson_portal_rim', 'emCrimson', holeR - 0.02, 0.032, 5, 22, {
        p: [portalCenter[0], portalCenter[1], zOff],
      });
    }
  }
  // Central threshold telemetry seam
  f.box('threshold_seam', 'emCrimson', 0.14, 0.03, 1.38, { p: [0, 0.24, 0] });
  return f;
}

// ---------------------------------------------------------------------------
// Asset Catalog
// ---------------------------------------------------------------------------
const CATALOG = [
  // 5 Industrial Weapons
  { category: 'weapons', id: 'sonic_pole_cannon', build: buildSonicPoleCannon, standing: false },
  { category: 'weapons', id: 'arc_baton', build: buildArcBaton, standing: false },
  { category: 'weapons', id: 'pneumatic_shotgun', build: buildPneumaticShotgun, standing: false },
  { category: 'weapons', id: 'rail_rifle', build: buildRailRifle, standing: false },
  { category: 'weapons', id: 'industrial_multitool', build: buildIndustrialMultitool, standing: false },
  // 6 Boss Archetypes
  { category: 'bosses', id: 'boss_01_ochre_sovereign', build: buildBoss01OchreSovereign, standing: true },
  { category: 'bosses', id: 'boss_02_cobalt_leviathan', build: buildBoss02CobaltLeviathan, standing: true },
  {
    category: 'bosses',
    id: 'boss_03_chrome_dreadnought',
    build: buildBoss03ChromeDreadnought,
    standing: true,
  },
  { category: 'bosses', id: 'boss_04_ink_colossus', build: buildBoss04InkColossus, standing: true },
  { category: 'bosses', id: 'boss_05_masked_wraith', build: buildBoss05MaskedWraith, standing: true },
  { category: 'bosses', id: 'boss_06_pale_sovereign', build: buildBoss06PaleSovereign, standing: true },
  // 6 Architectural Landmarks
  { category: 'landmarks', id: 'patch_bay_console', build: buildPatchBayConsole, standing: true },
  { category: 'landmarks', id: 'triptych_monolith', build: buildTriptychMonolith, standing: true },
  { category: 'landmarks', id: 'bloom_panel_wall', build: buildBloomPanelWall, standing: true },
  { category: 'landmarks', id: 'voronoi_coral_column', build: buildVoronoiCoralColumn, standing: true },
  { category: 'landmarks', id: 'subdeck_numbered_column', build: buildSubdeckNumberedColumn, standing: true },
  { category: 'landmarks', id: 'finale_split_monolith', build: buildFinaleSplitMonolith, standing: true },
];

// ---------------------------------------------------------------------------
// glTF-Transform Document Export, Optimize & Validate
// ---------------------------------------------------------------------------
async function exportAndOptimize(entry, io, tmpDir) {
  const forge = entry.build();
  if (entry.standing) forge.groundCenter();
  const { parts } = forge.buildParts();

  const { Document } = await import('@gltf-transform/core');
  const doc = new Document();
  const buffer = doc.createBuffer(entry.id);
  const emissiveExt = doc.createExtension(KHRMaterialsEmissiveStrength);
  const scene = doc.createScene(entry.id);
  const rootNode = doc.createNode(entry.id);
  scene.addChild(rootNode);

  /** @type {Map<string, import('@gltf-transform/core').Material>} */
  const matCache = new Map();
  function getMaterial(matKey) {
    let m = matCache.get(matKey);
    if (m) return m;
    const spec = MATERIAL_SPECS[matKey];
    m = doc
      .createMaterial(matKey)
      .setBaseColorFactor([...hexToLinearRgb(spec.hex), 1])
      .setRoughnessFactor(spec.roughness)
      .setMetallicFactor(spec.metalness);
    if (spec.emissive) {
      m.setEmissiveFactor(hexToLinearRgb(spec.emissive));
      if (spec.emissiveStrength && spec.emissiveStrength !== 1) {
        const strength = emissiveExt.createEmissiveStrength().setEmissiveStrength(spec.emissiveStrength);
        m.setExtension('KHR_materials_emissive_strength', strength);
      }
    }
    matCache.set(matKey, m);
    return m;
  }

  /** @type {Map<string, import('@gltf-transform/core').Mesh>} */
  const partMeshes = new Map();
  for (const part of parts) {
    const posArr = new Float32Array(part.geo.attributes.position.array);
    const norArr = new Float32Array(part.geo.attributes.normal.array);
    const uvArr = new Float32Array(part.geo.attributes.uv.array);
    const count = part.geo.attributes.position.count;
    const idxArr = count > 65535 ? new Uint32Array(count) : new Uint16Array(count);
    for (let i = 0; i < count; i++) idxArr[i] = i;

    const posAcc = doc.createAccessor(`${part.name}_pos`).setType('VEC3').setArray(posArr).setBuffer(buffer);
    const norAcc = doc.createAccessor(`${part.name}_nor`).setType('VEC3').setArray(norArr).setBuffer(buffer);
    const uvAcc = doc.createAccessor(`${part.name}_uv`).setType('VEC2').setArray(uvArr).setBuffer(buffer);
    const idxAcc = doc
      .createAccessor(`${part.name}_idx`)
      .setType('SCALAR')
      .setArray(idxArr)
      .setBuffer(buffer);

    const prim = doc
      .createPrimitive()
      .setAttribute('POSITION', posAcc)
      .setAttribute('NORMAL', norAcc)
      .setAttribute('TEXCOORD_0', uvAcc)
      .setIndices(idxAcc)
      .setMaterial(getMaterial(part.mat));

    let mesh = partMeshes.get(part.name);
    if (!mesh) {
      mesh = doc.createMesh(part.name);
      const node = doc.createNode(part.name).setMesh(mesh);
      rootNode.addChild(node);
      partMeshes.set(part.name, mesh);
    }
    mesh.addPrimitive(prim);
    part.geo.dispose();
  }

  // Weld identical vertices before meshopt compression
  await doc.transform(weld());

  const rawPath = path.join(tmpDir, `${entry.id}.raw.glb`);
  const outDir = path.join(OUT_ROOT, entry.category);
  const outPath = path.join(outDir, `${entry.id}.glb`);
  fs.mkdirSync(outDir, { recursive: true });
  await io.write(rawPath, doc);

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

  // Validate with gltf-transform validate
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
  const budget = BUDGETS[entry.category];
  if (tris > budget) {
    throw new Error(`${entry.id}: ${tris} tris exceeds ${entry.category} budget (${budget})`);
  }

  return {
    category: entry.category,
    id: entry.id,
    file: path.relative(ROOT, outPath),
    tris,
    budget,
    materials,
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

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-forge-'));
process.on('exit', () => fs.rmSync(tmpDir, { recursive: true, force: true }));

const results = [];
for (const entry of CATALOG) {
  const res = await exportAndOptimize(entry, io, tmpDir);
  results.push(res);
  console.log(
    `[forge] ${res.file} | ${res.tris}/${res.budget} tris | ${res.materials} mats | ${res.bytes} bytes | valid=${res.valid}`,
  );
}

console.log(`\n[forge] Generated and validated ${results.length} sci-fi GLB assets cleanly.`);
