#!/usr/bin/env node
/**
 * Deterministic Hard-Surface Sci-Fi GLB Forge for Collex.
 *
 * Generates multi-part, PBR-authored, meshopt-compressed GLB assets:
 *  - 3 Architectural Landmarks -> public/assets/landmarks/*.glb (<= 3,000 tris each)
 *
 * Use --only=studies to rebuild two unused landmark studies under assets-src/raw/.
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
import { OPTIC_PALETTE, SURFACE_PALETTE } from './lib/gritty-atlas.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_ROOT = path.join(ROOT, 'public', 'assets');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');

const BUDGETS = {
  landmarks: 3000,
};

// ---------------------------------------------------------------------------
// DESIGN.md PBR Material Palette (sRGB hex converted to linear RGB for glTF)
// ---------------------------------------------------------------------------
const MATERIAL_SPECS = {
  voidBlack: { hex: '#040406', roughness: 0.94, metalness: 0.04 },
  sootStain: { hex: '#08090B', roughness: 0.95, metalness: 0.06 },
  obsidian: { hex: '#0B0B0E', roughness: 0.68, metalness: 0.24 },
  rubber: { hex: '#121318', roughness: 0.9, metalness: 0.04 },
  concrete: { hex: '#282C30', roughness: 0.9, metalness: 0.04 },
  weatheredConcrete: { hex: '#1E2125', roughness: 0.94, metalness: 0.04 },
  concreteLight: { hex: '#5A6069', roughness: 0.86, metalness: 0.05 },
  concretePale: { hex: '#A4AAB4', roughness: 0.84, metalness: 0.04 },
  darkIron: { hex: '#181A1E', roughness: 0.72, metalness: 0.74 },
  gunmetal: { hex: '#34373E', roughness: 0.54, metalness: 0.78 },
  oxidizedSteel: { hex: '#4C5159', roughness: 0.62, metalness: 0.76 },
  titanium: { hex: '#767D87', roughness: 0.44, metalness: 0.84 },
  chrome: { hex: '#C4CAD2', roughness: 0.32, metalness: 0.88 },
  ceramicWhite: { hex: '#DCDCE0', roughness: 0.42, metalness: 0.06 },
  ivoryCeramic: { hex: '#D4CFC3', roughness: 0.54, metalness: 0.04 },
  ochre: { hex: '#A88444', roughness: 0.48, metalness: 0.76 },
  copper: { hex: '#945232', roughness: 0.52, metalness: 0.78 },
  rust: { hex: '#6E3018', roughness: 0.78, metalness: 0.42 },
  cobalt: { hex: '#102854', roughness: 0.44, metalness: 0.56 },
  cobaltBright: { hex: '#1C428A', roughness: 0.42, metalness: 0.62 },
  roseMantle: { hex: '#6E182A', roughness: 0.72, metalness: 0.14 },
  crimsonTrim: { hex: '#9E1A2C', roughness: 0.62, metalness: 0.14 },
  hazardYellow: { hex: '#C88E34', roughness: 0.74, metalness: 0.08 },
  glassLens: {
    hex: '#0D1E26',
    roughness: 0.12,
    metalness: 0.24,
    emissive: '#14A89C',
    emissiveStrength: 0.45,
  },
  frostedIcePane: {
    hex: '#B4C0CC',
    roughness: 0.46,
    metalness: 0.05,
    emissive: '#BCC8D4',
    emissiveStrength: 0.72,
  },
  frostedUvPane: {
    hex: '#6B5894',
    roughness: 0.48,
    metalness: 0.06,
    emissive: '#705A9C',
    emissiveStrength: 0.65,
  },
  emCyan: { hex: '#18C8BA', roughness: 0.3, metalness: 0.1, emissive: '#18C8BA', emissiveStrength: 1.3 },
  emIce: { hex: '#C4D4DF', roughness: 0.36, metalness: 0.06, emissive: '#C4D4DF', emissiveStrength: 1.05 },
  emCrimson: { hex: '#E0223C', roughness: 0.32, metalness: 0.1, emissive: '#E0223C', emissiveStrength: 1.4 },
  emAmber: { hex: '#E59A38', roughness: 0.3, metalness: 0.12, emissive: '#E59A38', emissiveStrength: 1.35 },
  emUv: { hex: '#8664CE', roughness: 0.34, metalness: 0.08, emissive: '#8664CE', emissiveStrength: 1.0 },
  emMagenta: { hex: '#C8286C', roughness: 0.32, metalness: 0.1, emissive: '#C8286C', emissiveStrength: 1.25 },
  emEmerald: { hex: '#2EB45A', roughness: 0.3, metalness: 0.1, emissive: '#2EB45A', emissiveStrength: 1.2 },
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
    if (!MATERIAL_SPECS[mat] && !SURFACE_PALETTE[mat] && !OPTIC_PALETTE[mat]) {
      throw new Error(`Unknown material key: ${mat}`);
    }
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

const ALONG_Z = [Math.PI / 2, 0, 0];

// ---------------------------------------------------------------------------
// 2. SIX ARCHITECTURAL LANDMARKS (<= 3,000 tris each, ground-center pivot)
// ---------------------------------------------------------------------------
function buildPatchBayConsole() {
  const f = new PartForge('patch_bay_console');
  // Weathered concrete sub-pad + soot-stained apron + dark-iron cable tray (~1.8m wide x 1.55m tall)
  f.chamferBox('plinth', 'weatheredConcrete', 1.88, 0.12, 1.02, 0.015, { p: [0, 0.06, 0] });
  f.box('plinth_trim', 'sootStain', 1.82, 0.04, 0.94, { p: [0, 0.13, 0] });
  f.box('cable_tray', 'darkIron', 1.66, 0.04, 0.2, { p: [0, 0.16, 0.34] });
  for (const x of [-0.88, 0.88]) {
    for (const z of [-0.44, 0.44]) {
      f.box('plinth_cleats', 'rust', 0.1, 0.14, 0.1, { p: [x, 0.07, z] });
    }
  }
  for (const x of [-0.82, 0.82]) {
    f.chamferBox('side_frames', 'darkIron', 0.08, 1.08, 0.82, 0.012, { p: [x, 0.68, -0.04] });
  }
  // Rear rusted transformer housing & conduit riser
  f.chamferBox('rear_junction', 'darkIron', 0.56, 0.48, 0.22, 0.012, { p: [-0.42, 0.42, -0.34] });
  f.box('rear_vent', 'rust', 0.42, 0.22, 0.04, { p: [-0.42, 0.44, -0.45] });
  f.cyl('rear_conduit', 'rust', 0.028, 0.028, 0.92, 6, { p: [0.58, 0.6, -0.36] });

  // Canted oxidized-steel desk + 3 angled dark-iron patch-bay rack bays
  f.chamferBox('desk_deck', 'oxidizedSteel', 1.62, 0.08, 0.48, 0.01, { p: [0, 0.78, 0.22], r: [0.18, 0, 0] });
  f.chamferBox('rack_bay', 'darkIron', 1.6, 0.68, 0.36, 0.012, { p: [0, 1.08, -0.18], r: [-0.36, 0, 0] });

  // 3 modular faceplates: physical brass/steel patch jacks & rotary knobs, sparse pinpoint diodes
  for (let bay = 0; bay < 3; bay++) {
    const bx = -0.5 + bay * 0.5;
    f.box('faceplates', 'obsidian', 0.46, 0.56, 0.02, { p: [bx, 1.08, -0.01], r: [-0.36, 0, 0] });
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        const px = bx - 0.15 + col * 0.1;
        const py = 1.24 - row * 0.14;
        const pz = 0.04 - row * 0.05;
        const isLed = row === 0 && (bay + col) % 3 === 0;
        const mat = isLed
          ? col === 3
            ? 'emCrimson'
            : 'emCyan'
          : (row + col) % 2 === 0
            ? 'ochre'
            : 'oxidizedSteel';
        f.cyl(isLed ? 'led_matrix' : 'jacks', mat, isLed ? 0.0085 : 0.013, isLed ? 0.0085 : 0.013, 0.02, 6, {
          p: [px, py, pz],
          r: [Math.PI / 2 - 0.36, 0, 0],
        });
      }
    }
  }

  // Deterministic looping rubber patch cables across the front rack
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

  // Articulated oxidized-steel gooseneck task lamp arching over the center bay
  f.tube(
    'gooseneck_lamp',
    'oxidizedSteel',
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
  f.cone('lamp_hood', 'darkIron', 0.09, 0.14, 10, { p: [0.02, 1.54, 0.26], r: [0.2, 0, 0.25] });
  f.sphere('lamp_bulb', 'emAmber', 0.034, 8, 6, { p: [0.01, 1.49, 0.26] });
  return f;
}

function buildTriptychMonolith() {
  const f = new PartForge('triptych_monolith');
  // Giant 3-panel brutalist mullioned lightbox monolith (5.0m wide x 4.2m tall)
  f.chamferBox('concrete_subbase', 'weatheredConcrete', 5.12, 0.14, 0.86, 0.02, { p: [0, 0.07, 0] });
  f.chamferBox('plinth', 'sootStain', 4.98, 0.12, 0.7, 0.015, { p: [0, 0.18, 0] });
  for (const bx of [-2.44, -0.82, 0.82, 2.44]) {
    f.box('anchor_gussets', 'rust', 0.14, 0.22, 0.76, { p: [bx, 0.18, 0] });
  }
  f.box('top_beam', 'darkIron', 4.96, 0.24, 0.56, { p: [0, 4.1, 0] });
  f.box('top_soot_cap', 'voidBlack', 5.0, 0.06, 0.6, { p: [0, 4.24, 0] });
  for (const mx of [-2.4, -0.82, 0.82, 2.4]) {
    f.box('mullions', 'voidBlack', 0.16, 4.0, 0.54, { p: [mx, 2.1, 0] });
    f.box('mullion_flanges', 'darkIron', 0.2, 0.14, 0.58, { p: [mx, 0.34, 0] });
    f.box('mullion_flanges', 'darkIron', 0.2, 0.14, 0.58, { p: [mx, 3.92, 0] });
  }
  // Rear structural truss struts, cross-bracing & rusted power conduit
  for (const rx of [-1.6, 0, 1.6]) {
    f.box('rear_bracing', 'darkIron', 0.12, 3.8, 0.18, { p: [rx, 2.1, -0.26] });
  }
  for (const [a, b] of [
    [
      [-2.35, 0.35, -0.24],
      [-0.85, 2.1, -0.24],
    ],
    [
      [-0.85, 2.1, -0.24],
      [-2.35, 3.9, -0.24],
    ],
    [
      [2.35, 0.35, -0.24],
      [0.85, 2.1, -0.24],
    ],
    [
      [0.85, 2.1, -0.24],
      [2.35, 3.9, -0.24],
    ],
  ]) {
    f.strut('rear_crossbrace', 'oxidizedSteel', a, b, 0.025, 4);
  }
  f.chamferBox('ballast_box', 'darkIron', 0.84, 0.64, 0.28, 0.015, { p: [-1.61, 0.56, -0.34] });
  f.cyl('rear_conduit', 'rust', 0.036, 0.036, 3.6, 6, { p: [-1.26, 2.1, -0.32] });

  // 3 recessed frosted-ice backlit triptych screens with heavy steel scanline louver slats
  for (const px of [-1.61, 0, 1.61]) {
    f.box('panel_recess', 'sootStain', 1.46, 3.78, 0.16, { p: [px, 2.1, -0.02] });
    f.box('backlit_panels', 'frostedIcePane', 1.4, 3.72, 0.1, { p: [px, 2.1, 0.01] });
    for (let r = 0; r < 6; r++) {
      f.box('scanline_louvers', 'voidBlack', 1.44, 0.042, 0.16, { p: [px, 0.62 + r * 0.58, 0.01] });
    }
  }
  return f;
}

function buildBloomPanelWall() {
  const f = new PartForge('bloom_panel_wall');
  // Tall thin-mullioned brutalist multi-panel gallery wall (4.6m wide x 4.4m tall), zero neon spheres
  f.chamferBox('concrete_pad', 'weatheredConcrete', 4.86, 0.1, 0.64, 0.015, { p: [0, 0.05, 0] });
  f.chamferBox('base_shoes', 'darkIron', 4.72, 0.12, 0.48, 0.015, { p: [0, 0.15, 0] });
  for (const gx of [-2.28, 0, 2.28]) {
    f.box('base_gussets', 'rust', 0.12, 0.24, 0.54, { p: [gx, 0.22, 0] });
  }
  // Thin pitch-black 4x3 grid mullions + top soot-stained steel cap
  for (let c = 0; c <= 4; c++) {
    f.box('thin_mullions', 'voidBlack', 0.075, 4.3, 0.36, { p: [-2.28 + c * 1.14, 2.28, 0] });
  }
  for (let r = 0; r <= 3; r++) {
    f.box('thin_mullions', 'voidBlack', 4.64, 0.075, 0.36, { p: [0, 0.18 + r * 1.4, 0] });
  }
  // Rear oxidized-steel cross-bracing, rusted feeder conduit & ballast cabinet
  for (const [a, b] of [
    [
      [-2.24, 0.3, -0.2],
      [-0.04, 2.9, -0.2],
    ],
    [
      [2.24, 0.3, -0.2],
      [0.04, 2.9, -0.2],
    ],
  ]) {
    f.strut('rear_crossbrace', 'oxidizedSteel', a, b, 0.024, 4);
  }
  f.chamferBox('ballast_cabinet', 'darkIron', 0.88, 0.72, 0.28, 0.015, { p: [1.52, 0.56, -0.28] });
  f.cyl('rear_conduit', 'rust', 0.032, 0.032, 4.0, 6, { p: [1.14, 2.2, -0.22] });

  // 12 recessed frosted-diffuser gallery panes (muted lilac-UV and frosted ice, stripped of protruding spheres)
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const px = -1.71 + c * 1.14;
      const py = 0.88 + r * 1.4;
      const isIce = (r + c) % 3 === 1;
      f.box('bloom_panes', isIce ? 'frostedIcePane' : 'frostedUvPane', 1.06, 1.32, 0.1, { p: [px, py, 0] });
      f.box('pane_louvers', 'darkIron', 1.06, 0.028, 0.14, { p: [px, py, 0.01] });
    }
  }
  return f;
}

function buildVoronoiCoralColumn() {
  const f = new PartForge('voronoi_coral_column');
  // Perforated weathered bone-ceramic cellular column (~3.8m tall), zero glowing floor ring
  f.chamferBox('plinth', 'weatheredConcrete', 1.2, 0.2, 1.2, 0.03, { p: [0, 0.1, 0] });
  for (const cx of [-0.54, 0.54]) {
    for (const cz of [-0.54, 0.54]) {
      f.box('plinth_cleats', 'darkIron', 0.12, 0.22, 0.12, { p: [cx, 0.11, cz] });
    }
  }
  f.torus('base_iron_collar', 'darkIron', 0.54, 0.032, 6, 16, { p: [0, 0.21, 0], r: ALONG_Z });
  f.cyl('plinth_collar', 'ivoryCeramic', 0.48, 0.56, 0.14, 14, { p: [0, 0.28, 0] });
  f.cyl('capital_collar', 'ivoryCeramic', 0.56, 0.46, 0.16, 14, { p: [0, 3.68, 0] });
  f.torus('capital_iron_collar', 'rust', 0.54, 0.026, 6, 16, { p: [0, 3.74, 0], r: ALONG_Z });
  f.chamferBox('capital', 'weatheredConcrete', 1.14, 0.16, 1.14, 0.03, { p: [0, 3.84, 0] });

  // Inner soot-shadowed structural core & mid-span iron tie-collar
  f.cyl('inner_core', 'voidBlack', 0.16, 0.22, 3.3, 10, { p: [0, 1.98, 0] });
  f.torus('waist_tie_collar', 'oxidizedSteel', 0.34, 0.022, 6, 14, { p: [0, 1.98, 0], r: ALONG_Z });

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
  // Chamfered brutalist parking-deck column with weathered hazard band, soot base & rusted conduits (4.0m tall)
  f.chamferBox('footing', 'weatheredConcrete', 1.16, 0.24, 1.16, 0.04, { p: [0, 0.12, 0] });
  f.chamferBox('oil_stain_skirt', 'sootStain', 0.94, 0.36, 0.94, 0.04, { p: [0, 0.4, 0] });
  for (const cx of [-0.46, 0.46]) {
    for (const cz of [-0.46, 0.46]) {
      f.box('impact_bumpers', 'rust', 0.14, 0.52, 0.14, { p: [cx, 0.36, cz] });
    }
  }
  f.chamferBox('concrete_pillar', 'concrete', 0.84, 3.64, 0.84, 0.09, { p: [0, 2.06, 0] });
  f.box('capital_soot_collar', 'sootStain', 0.88, 0.14, 0.88, { p: [0, 3.82, 0] });
  f.chamferBox('capital', 'concreteLight', 1.04, 0.22, 1.04, 0.03, { p: [0, 3.98, 0] });

  // Weathered chalky yellow hazard band + soot-black diagonal chevrons around lower-mid waist
  f.chamferBox('hazard_band', 'hazardYellow', 0.88, 0.44, 0.88, 0.08, { p: [0, 1.24, 0] });
  for (const faceRot of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    for (let i = -1; i <= 1; i++) {
      f.box('hazard_stripes', 'sootStain', 0.07, 0.44, 0.02, {
        p: [
          Math.sin(faceRot) * 0.445 + Math.cos(faceRot) * (i * 0.2),
          1.24,
          Math.cos(faceRot) * 0.445 - Math.sin(faceRot) * (i * 0.2),
        ],
        r: [0, faceRot, 0.42],
      });
    }
  }

  // Exposed rusted & oxidized steel conduit pipes + dark-iron mounting brackets
  for (const [px, pz, mat] of [
    [-0.45, 0.16, 'rust'],
    [-0.45, -0.16, 'oxidizedSteel'],
    [0.45, 0.12, 'rust'],
  ]) {
    f.cyl('conduit_pipes', mat, 0.032, 0.032, 3.68, 8, { p: [px, 2.06, pz] });
    for (const by of [0.65, 1.85, 3.1]) {
      f.box('conduit_brackets', 'darkIron', 0.09, 0.04, 0.09, { p: [px * 0.96, by, pz] });
    }
  }
  // Recessed dark-iron sub-deck junction box + restrained pinpoint cyan telemetry slit
  f.chamferBox('junction_box', 'darkIron', 0.28, 0.36, 0.1, 0.01, { p: [0, 1.72, 0.43] });
  f.box('junction_bezel', 'sootStain', 0.18, 0.06, 0.02, { p: [0, 1.8, 0.48] });
  f.box('telemetry_strip', 'emCyan', 0.1, 0.02, 0.02, { p: [0, 1.8, 0.49] });
  return f;
}

// ---------------------------------------------------------------------------
// Asset Catalog
// ---------------------------------------------------------------------------
const CATALOG = [
  // 6 Boss Archetypes (consolidated <= 2 PBR atlas materials, <= 4,000 tris)
  // Three packaged landmarks and two authoring studies
  {
    category: 'landmarks',
    id: 'patch_bay_console',
    study: true,
    build: buildPatchBayConsole,
    standing: true,
  },
  { category: 'landmarks', id: 'triptych_monolith', build: buildTriptychMonolith, standing: true },
  { category: 'landmarks', id: 'bloom_panel_wall', study: true, build: buildBloomPanelWall, standing: true },
  { category: 'landmarks', id: 'voronoi_coral_column', build: buildVoronoiCoralColumn, standing: true },
  { category: 'landmarks', id: 'subdeck_numbered_column', build: buildSubdeckNumberedColumn, standing: true },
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
  const outDir = entry.study
    ? path.join(ROOT, 'assets-src', 'raw', 'studies')
    : path.join(OUT_ROOT, entry.category);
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

const onlyArg = process.argv.find((a) => a.startsWith('--only='))?.split('=')[1];
const onlyIdx = process.argv.indexOf('--only');
const onlyCat = onlyArg ?? (onlyIdx !== -1 ? process.argv[onlyIdx + 1] : null);
const targets = CATALOG.filter((entry) =>
  entry.study ? onlyCat === 'studies' : !onlyCat || entry.category === onlyCat,
);
if (onlyCat && targets.length === 0) {
  throw new Error(`No catalog entries matched --only=${onlyCat}`);
}

const results = [];
for (const entry of targets) {
  const res = await exportAndOptimize(entry, io, tmpDir);
  results.push(res);
  console.log(
    `[forge] ${res.file} | ${res.tris}/${res.budget} tris | ${res.materials} mats | ${res.bytes} bytes | valid=${res.valid}`,
  );
}

console.log(`\n[forge] Generated and validated ${results.length} sci-fi GLB assets cleanly.`);
