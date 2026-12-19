#!/usr/bin/env node
/**
 * Deterministic Installment IV-V & Outpost Hub Landmark GLB Forge for Collex.
 *
 * Generates 8 validated, Meshopt-compressed architectural landmark GLBs
 * (<= 3,000 tris each, ground-centered pivot) using Three.js GLTFExporter
 * and gltf-transform optimize + validate:
 *  - biome_vellum_totem.glb         (ref-28: pure-white drafting monolith + black/crimson/cyan compass rings)
 *  - biome_frost_gold_spire.glb     (ref-40: pale frosted stone monolith cracked open with molten-gold seams)
 *  - biome_tensile_web_pylon.glb    (ref-14/23: charcoal brutalist pylon + taut white tensile wireframe struts)
 *  - biome_astrolabe_arch.glb       (ref-25/63: obsidian polygonal arch + concentric hairline white rings)
 *  - biome_synaptic_node_pylon.glb  (ref-27: glossy dark folded organic spire + warm gold node beacons)
 *  - biome_finale_water_curb.glb    (ref-71: crisp brutalist stepped concrete water-channel curb & crimson trim)
 *  - biome_hub_projection_frame.glb (ref-16: tall thin-mullioned Outpost-04 projection wall frame)
 *  - biome_hub_terminal_bank.glb    (ref-15: multi-bay modular technician console rack + cyan/white LEDs)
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

// Polyfill FileReader for Three.js GLTFExporter running in Node.js
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class NodeFileReader {
    result = null;
    onloadend = null;
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = buf;
        this.onloadend?.();
      });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        const b64 = Buffer.from(buf).toString('base64');
        this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
        this.onloadend?.();
      });
    }
  };
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'landmarks');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');
const TRI_BUDGET = 3000;

// ---------------------------------------------------------------------------
// DESIGN.md & MOOD.md PBR Material Palette
// ---------------------------------------------------------------------------
const MATERIAL_SPECS = {
  voidBlack: { hex: '#040406', roughness: 0.94, metalness: 0.04 },
  sootStain: { hex: '#08090B', roughness: 0.95, metalness: 0.06 },
  obsidian: { hex: '#0B0B0E', roughness: 0.68, metalness: 0.24 },
  obsidianGloss: { hex: '#0A0A0D', roughness: 0.22, metalness: 0.34 },
  rubber: { hex: '#121318', roughness: 0.9, metalness: 0.04 },
  concrete: { hex: '#282C30', roughness: 0.9, metalness: 0.04 },
  weatheredConcrete: { hex: '#1E2125', roughness: 0.94, metalness: 0.04 },
  concreteLight: { hex: '#5A6069', roughness: 0.86, metalness: 0.05 },
  concretePale: { hex: '#A4AAB4', roughness: 0.84, metalness: 0.04 },
  darkIron: { hex: '#181A1E', roughness: 0.72, metalness: 0.74 },
  gunmetal: { hex: '#34373E', roughness: 0.54, metalness: 0.78 },
  oxidizedSteel: { hex: '#4C5159', roughness: 0.62, metalness: 0.76 },
  titanium: { hex: '#767D87', roughness: 0.44, metalness: 0.84 },
  rust: { hex: '#6E3018', roughness: 0.78, metalness: 0.42 },
  chalkWhite: { hex: '#D8DEE6', roughness: 0.88, metalness: 0.04 },
  vellumWhite: { hex: '#EAEAE6', roughness: 0.88, metalness: 0.02 },
  frostStone: { hex: '#C2C8D1', roughness: 0.92, metalness: 0.04 },
  frostCrystal: { hex: '#DFE5EE', roughness: 0.32, metalness: 0.08 },
  ceramicWhite: { hex: '#DCDCE0', roughness: 0.42, metalness: 0.06 },
  goldTrim: { hex: '#A88444', roughness: 0.44, metalness: 0.8 },
  crimsonTrim: { hex: '#9E1A2C', roughness: 0.62, metalness: 0.14 },
  cyanPaint: { hex: '#187B74', roughness: 0.64, metalness: 0.14 },
  waterGlass: { hex: '#10242D', roughness: 0.08, metalness: 0.24 },
  emCyan: { hex: '#18C8BA', roughness: 0.3, metalness: 0.1, emissive: '#18C8BA', emissiveIntensity: 1.35 },
  emIce: { hex: '#C8DCE8', roughness: 0.32, metalness: 0.06, emissive: '#C8DCE8', emissiveIntensity: 1.2 },
  emWhite: { hex: '#E4E6EA', roughness: 0.28, metalness: 0.05, emissive: '#E4E6EA', emissiveIntensity: 1.3 },
  emCrimson: {
    hex: '#E0223C',
    roughness: 0.32,
    metalness: 0.1,
    emissive: '#E0223C',
    emissiveIntensity: 1.45,
  },
  emAmber: { hex: '#E59A38', roughness: 0.3, metalness: 0.12, emissive: '#E59A38', emissiveIntensity: 1.4 },
  emGold: { hex: '#D8A240', roughness: 0.28, metalness: 0.18, emissive: '#D89E38', emissiveIntensity: 1.45 },
  emMagenta: {
    hex: '#C8286C',
    roughness: 0.32,
    metalness: 0.1,
    emissive: '#C8286C',
    emissiveIntensity: 1.25,
  },
  emEmerald: { hex: '#2EB45A', roughness: 0.3, metalness: 0.1, emissive: '#2EB45A', emissiveIntensity: 1.2 },
};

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

  cyl(part, mat, rTop, rBot, h, seg = 10, xform) {
    return this.add(part, mat, new THREE.CylinderGeometry(rTop, rBot, h, seg, 1), xform);
  }

  cone(part, mat, r, h, seg = 8, xform) {
    return this.add(part, mat, new THREE.ConeGeometry(r, h, seg, 1), xform);
  }

  sphere(part, mat, r, wSeg = 8, hSeg = 6, xform) {
    return this.add(part, mat, new THREE.SphereGeometry(r, wSeg, hSeg), xform);
  }

  torus(part, mat, r, tube, radialSeg = 5, tubularSeg = 22, arc = Math.PI * 2, xform) {
    return this.add(part, mat, new THREE.TorusGeometry(r, tube, radialSeg, tubularSeg, arc), xform);
  }

  extrude(part, mat, pts, depth, bevel = 0, holes = [], curveSegments = 16, xform) {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const hPts of holes) {
      if (typeof hPts === 'function') {
        const holePath = new THREE.Path();
        hPts(holePath);
        shape.holes.push(holePath);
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
      curveSegments,
    });
    g.translate(0, 0, -depth / 2);
    return this.add(part, mat, g, xform);
  }

  tube(part, mat, pts, radius, tubularSeg = 14, radialSeg = 5, closed = false, xform) {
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

  buildGroup(matCache) {
    const group = new THREE.Group();
    group.name = this.id;
    let idx = 0;
    for (const { part, mat, geos } of this.buckets.values()) {
      const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (geos.length > 1) for (const g of geos) g.dispose();
      const mesh = new THREE.Mesh(geo, matCache.get(mat));
      mesh.name = `${part}_${idx++}`;
      group.add(mesh);
    }
    return group;
  }
}

// ---------------------------------------------------------------------------
// 1. biome_vellum_totem (ref-28: pure-white architectural drafting monolith + black/crimson/cyan compass rings)
// ---------------------------------------------------------------------------
function buildVellumTotem() {
  const f = new PartForge('biome_vellum_totem');
  // Stepped raw plaster-vellum drafting plinth with weathered concrete sub-base & iron corner cleats
  f.chamferBox('concrete_subbase', 'concreteLight', 2.46, 0.08, 1.38, 0.015, { p: [0, 0.04, 0] });
  f.chamferBox('plinth', 'vellumWhite', 2.36, 0.14, 1.28, 0.02, { p: [0, 0.15, 0] });
  f.box('plinth_ink_rule', 'voidBlack', 2.4, 0.025, 1.32, { p: [0, 0.215, 0] });
  for (const bx of [-1.14, 1.14]) {
    for (const bz of [-0.6, 0.6]) {
      f.box('plinth_cleats', 'darkIron', 0.12, 0.18, 0.12, { p: [bx, 0.13, bz] });
    }
  }

  // Tall architectural drafting monolith slab pierced by a circular compass aperture
  const cy = 2.15;
  f.extrude(
    'vellum_monolith',
    'vellumWhite',
    [
      [-0.78, 0.22],
      [0.78, 0.22],
      [0.78, 3.35],
      [0.44, 3.85],
      [-0.78, 3.85],
    ],
    0.34,
    0.015,
    [
      (hole) => {
        hole.absarc(0, cy, 0.44, 0, Math.PI * 2, true);
      },
    ],
    16,
  );
  // Crisp black-ink architectural framing rails & iron anchor shoes
  for (const x of [-0.79, 0.79]) {
    f.box('ink_frame_rails', 'voidBlack', 0.028, 3.2, 0.38, { p: [x, 1.82, 0] });
    f.box('base_brackets', 'darkIron', 0.14, 0.28, 0.42, { p: [x * 0.94, 0.34, 0] });
  }
  f.box('ink_crown_rule', 'voidBlack', 1.24, 0.028, 0.38, { p: [-0.17, 3.86, 0] });
  f.strut('ink_slope_rule', 'voidBlack', [0.44, 3.86, 0], [0.79, 3.35, 0], 0.015, 4);
  for (const y of [0.85, 1.35, 2.95]) {
    f.box('ink_datum_lines', 'voidBlack', 1.56, 0.016, 0.365, { p: [0, y, 0] });
  }
  for (const x of [-0.36, 0.36]) {
    f.box('ink_datum_lines', 'voidBlack', 0.016, 1.16, 0.365, { p: [x, 0.76, 0] });
  }

  // Concentric matte inked drafting rings (crimsonPaint & cyanPaint, non-neon)
  f.torus('compass_ink_outer', 'voidBlack', 1.06, 0.018, 5, 28, Math.PI * 2, { p: [0, cy, 0] });
  f.torus('compass_ink_inner', 'voidBlack', 0.47, 0.016, 5, 24, Math.PI * 2, { p: [0, cy, 0] });
  f.torus('compass_crimson_arc_a', 'crimsonTrim', 0.88, 0.015, 5, 24, Math.PI * 1.38, {
    p: [0, cy, 0.04],
    r: [0, 0, 0.35],
  });
  f.torus('compass_crimson_arc_b', 'crimsonTrim', 0.64, 0.013, 5, 20, Math.PI * 1.25, {
    p: [0, cy, -0.04],
    r: [0, 0, -2.1],
  });
  f.torus('compass_cyan_arc_a', 'cyanPaint', 0.76, 0.014, 5, 22, Math.PI * 1.42, {
    p: [0, cy, -0.03],
    r: [0, 0, 1.45],
  });
  f.torus('compass_cyan_tilt', 'oxidizedSteel', 0.96, 0.012, 5, 24, Math.PI * 1.18, {
    p: [0, cy, 0],
    r: [0.42, 0.36, 0.4],
  });

  // Radial drafting projection rays & pinpoint datum nodes
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI * 2) / 10 + 0.15;
    const r0 = 0.24;
    const r1 = i % 2 === 0 ? 1.18 : 0.92;
    const zOff = i % 2 === 0 ? 0.03 : -0.03;
    f.strut(
      'projection_rays',
      i % 3 === 0 ? 'cyanPaint' : 'voidBlack',
      [Math.cos(a) * r0, cy + Math.sin(a) * r0, zOff],
      [Math.cos(a) * r1, cy + Math.sin(a) * r1, zOff],
      0.008,
      4,
    );
    f.sphere('datum_nodes', i % 5 === 0 ? 'emCrimson' : 'darkIron', 0.024, 6, 5, {
      p: [Math.cos(a) * r1, cy + Math.sin(a) * r1, zOff],
    });
  }
  f.strut('crosshair', 'voidBlack', [-0.46, cy, 0], [0.46, cy, 0], 0.009, 4);
  f.strut('crosshair', 'voidBlack', [0, cy - 0.46, 0], [0, cy + 0.46, 0], 0.009, 4);
  f.sphere('compass_hub', 'voidBlack', 0.045, 8, 6, { p: [0, cy, 0] });
  return f;
}

// ---------------------------------------------------------------------------
// 2. biome_frost_gold_spire (ref-40: pale frosted stone monolith cracked open with molten-gold seams)
// ---------------------------------------------------------------------------
function buildFrostGoldSpire() {
  const f = new PartForge('biome_frost_gold_spire');
  // Frosted pale stone plinth + fractured perimeter blocks + dark iron rebar ties
  f.chamferBox('stone_plinth', 'frostStone', 2.28, 0.24, 2.12, 0.04, { p: [0, 0.12, 0] });
  f.chamferBox('stone_step', 'concretePale', 1.56, 0.22, 1.46, 0.035, { p: [0.04, 0.34, -0.03] });

  // Soot-charred inner fracture cavity + thin recessed molten-gold core veins
  f.cyl('char_cavity', 'sootStain', 0.24, 0.34, 3.25, 8, { p: [0, 2.04, 0] });
  f.cyl('molten_core', 'emGold', 0.12, 0.2, 3.15, 8, { p: [0, 2.04, 0] });
  f.box('circuit_spine_x', 'goldTrim', 0.84, 3.1, 0.055, { p: [0, 2.05, 0] });
  f.box('circuit_spine_z', 'goldTrim', 0.055, 2.95, 0.84, { p: [0, 1.98, 0] });

  // 4 split frosted-stone monolith quadrants separated by fracture gaps & iron tie clamps
  const quadrants = [
    { px: -0.31, pz: 0.29, h: 3.45, rx: 0.025, rz: 0.035, w: 0.44, d: 0.42 },
    { px: 0.32, pz: 0.28, h: 3.1, rx: 0.03, rz: -0.04, w: 0.42, d: 0.44 },
    { px: -0.29, pz: -0.31, h: 2.78, rx: -0.035, rz: 0.025, w: 0.42, d: 0.4 },
    { px: 0.3, pz: -0.3, h: 3.68, rx: -0.02, rz: -0.03, w: 0.44, d: 0.44 },
  ];
  for (const q of quadrants) {
    f.chamferBox('monolith_shards', 'frostStone', q.w, q.h, q.d, 0.045, {
      p: [q.px, 0.42 + q.h * 0.5, q.pz],
      r: [q.rx, 0.08, q.rz],
    });
    f.box('gold_circuit_trim', 'goldTrim', q.w * 0.92, 0.045, q.d * 0.92, {
      p: [q.px, 0.42 + q.h * 0.46, q.pz],
      r: [q.rx, 0.08, q.rz],
    });
  }
  // Exposed dark-iron structural rebar tie-bars spanning the fractured waist
  for (const ry of [1.1, 2.48]) {
    f.box('rebar_ties', 'darkIron', 1.06, 0.038, 0.04, { p: [0, ry, 0.32] });
    f.box('rebar_ties', 'darkIron', 1.06, 0.038, 0.04, { p: [0, ry, -0.32] });
  }

  // Thin hairline molten-gold fracture seams
  const circuitBars = [
    { p: [0, 1.25, 0.52], s: [0.64, 0.022, 0.032], r: [0, 0, 0.22] },
    { p: [0, 2.35, 0.5], s: [0.54, 0.022, 0.032], r: [0, 0, -0.32] },
    { p: [0, 1.75, -0.5], s: [0.62, 0.022, 0.032], r: [0, 0, 0.28] },
    { p: [0.51, 1.95, 0], s: [0.032, 0.022, 0.6], r: [0.3, 0, 0] },
    { p: [-0.51, 1.48, 0], s: [0.032, 0.022, 0.6], r: [-0.24, 0, 0] },
    { p: [0.32, 0.26, 0.68], s: [0.42, 0.02, 0.03], r: [0, 0.35, 0] },
    { p: [-0.42, 0.26, -0.62], s: [0.48, 0.02, 0.03], r: [0, -0.42, 0] },
  ];
  for (const b of circuitBars) {
    f.box('circuit_seams', 'emGold', b.s[0], b.s[1], b.s[2], { p: b.p, r: b.r });
  }

  // Crystalline frost spires clustering around the base and shoulder
  const crystals = [
    { p: [-0.82, 0.72, 0.64], r: 0.14, h: 1.08, tilt: [0.22, 0.3, 0.26] },
    { p: [-0.94, 0.54, 0.38], r: 0.1, h: 0.72, tilt: [0.14, 0.6, 0.38] },
    { p: [0.84, 0.78, 0.58], r: 0.15, h: 1.18, tilt: [0.2, -0.4, -0.24] },
    { p: [0.76, 0.62, -0.68], r: 0.13, h: 0.94, tilt: [-0.24, 0.2, -0.28] },
    { p: [-0.74, 0.68, -0.66], r: 0.14, h: 1.02, tilt: [-0.22, -0.3, 0.22] },
    { p: [0.24, 3.82, 0.18], r: 0.11, h: 0.88, tilt: [0.12, 0.4, -0.14] },
    { p: [-0.22, 3.64, -0.16], r: 0.1, h: 0.76, tilt: [-0.14, 0.1, 0.16] },
    { p: [0.96, 0.52, -0.16], r: 0.09, h: 0.66, tilt: [0.08, 0.2, -0.36] },
    { p: [-0.96, 0.5, 0.04], r: 0.095, h: 0.68, tilt: [-0.06, -0.2, 0.34] },
  ];
  for (const c of crystals) {
    f.cone('frost_crystals', 'frostCrystal', c.r, c.h, 5, { p: c.p, r: c.tilt });
  }
  for (const [bx, bz, bw, bh, bd, ry] of [
    [-0.92, -0.78, 0.46, 0.52, 0.42, 0.18],
    [0.94, 0.72, 0.48, 0.48, 0.4, -0.22],
    [0.88, -0.82, 0.42, 0.64, 0.42, 0.12],
  ]) {
    f.chamferBox('ruin_blocks', 'frostStone', bw, bh, bd, 0.03, {
      p: [bx, 0.22 + bh * 0.5, bz],
      r: [0, ry, 0],
    });
  }
  return f;
}

// ---------------------------------------------------------------------------
// 3. biome_tensile_web_pylon (ref-14/23: brutalist concrete pylon + taut steel/tensile web)
// ---------------------------------------------------------------------------
function buildTensileWebPylon() {
  const f = new PartForge('biome_tensile_web_pylon');
  // Stepped weathered concrete plinth & 4 rusted iron floor anchor cleats
  f.chamferBox('plinth', 'weatheredConcrete', 2.4, 0.22, 2.4, 0.03, { p: [0, 0.11, 0] });
  const anchorPts = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const ax = Math.cos(a) * 1.48;
    const az = Math.sin(a) * 1.48;
    f.chamferBox('anchor_cleats', 'darkIron', 0.42, 0.26, 0.42, 0.02, {
      p: [ax, 0.13, az],
      r: [0, a, 0],
    });
    f.box('cleat_turnbuckle', 'rust', 0.14, 0.18, 0.14, { p: [ax, 0.28, az], r: [0, a, 0] });
    anchorPts.push([ax, 0.34, az]);
  }

  // Stepped cantilevered brutalist concrete & dark iron pylon core (ref-14)
  const tiers = [
    { y: 0.56, w: 1.12, h: 0.68, d: 1.12, ox: 0 },
    { y: 1.24, w: 0.94, h: 0.68, d: 0.94, ox: 0.08 },
    { y: 1.94, w: 0.78, h: 0.72, d: 0.78, ox: 0.16 },
    { y: 2.68, w: 0.64, h: 0.76, d: 0.64, ox: 0.1 },
    { y: 3.44, w: 0.48, h: 0.76, d: 0.48, ox: 0.02 },
  ];
  for (const t of tiers) {
    f.box('pylon_tiers', 'concrete', t.w, t.h, t.d, { p: [t.ox, t.y, 0] });
    // Non-emissive dark steel & chalk-edged brutalist corner angles
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        f.strut(
          'cad_ribs',
          'oxidizedSteel',
          [t.ox + sx * (t.w / 2), t.y - t.h / 2, sz * (t.d / 2)],
          [t.ox + sx * (t.w / 2), t.y + t.h / 2, sz * (t.d / 2)],
          0.014,
          4,
        );
      }
    }
    f.box('cad_ledge_ribs', 'chalkWhite', t.w + 0.03, 0.016, t.d + 0.03, {
      p: [t.ox, t.y + t.h / 2, 0],
    });
  }

  // Mid-height splintered Voronoi collar nodes + taut tensile filaments (matte steel + crisp white core web)
  const webNodes = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8 + (i % 2 === 0 ? 0.08 : -0.1);
    const rad = i % 2 === 0 ? 1.18 : 0.92;
    const py = i % 2 === 0 ? 1.85 : 2.38;
    const p = [Math.cos(a) * rad + 0.08, py, Math.sin(a) * rad];
    webNodes.push(p);
    f.sphere('web_nodes', i % 2 === 0 ? 'emWhite' : 'darkIron', 0.032, 6, 5, { p });
  }
  const crownPts = [
    [-0.22, 3.82, 0.24],
    [0.26, 3.82, 0.24],
    [0.26, 3.82, -0.24],
    [-0.22, 3.82, -0.24],
  ];
  for (let i = 0; i < 8; i++) {
    const cur = webNodes[i];
    const nxt = webNodes[(i + 1) % 8];
    const skip = webNodes[(i + 2) % 8];
    f.strut('tensile_web', i % 2 === 0 ? 'emWhite' : 'chalkWhite', cur, nxt, 0.009, 4);
    if (i % 2 === 0) f.strut('tensile_web', 'chalkWhite', cur, skip, 0.008, 4);
    f.strut('tensile_filaments', 'oxidizedSteel', cur, crownPts[Math.floor(i / 2)], 0.009, 4);
    f.strut('tensile_filaments', 'oxidizedSteel', cur, anchorPts[Math.floor(i / 2)], 0.011, 4);
  }
  // Heavy galvanized steel guy-wires from crown to anchor turnbuckles
  for (let i = 0; i < 4; i++) {
    f.strut('outer_guy_wires', 'chalkWhite', crownPts[i], anchorPts[i], 0.01, 4);
  }
  return f;
}

// ---------------------------------------------------------------------------
// 4. biome_astrolabe_arch (ref-25/63: iron-clad brutalist arch + solid survey rings)
// ---------------------------------------------------------------------------
function buildAstrolabeArch() {
  const f = new PartForge('biome_astrolabe_arch');
  // Twin weathered concrete & rusted iron pier footings
  for (const s of [-1, 1]) {
    f.chamferBox('pier_footings', 'weatheredConcrete', 0.96, 0.24, 1.1, 0.03, { p: [s * 1.62, 0.12, 0] });
    f.box('pier_rust_shoes', 'rust', 0.72, 0.16, 0.78, { p: [s * 1.62, 0.26, 0] });
  }
  // Polygonal brutalist dark-iron/concrete arch frame
  f.extrude(
    'obsidian_arch',
    'darkIron',
    [
      [-1.96, 0.22],
      [-1.32, 0.22],
      [-1.5, 2.25],
      [-0.78, 3.52],
      [0, 3.88],
      [0.78, 3.52],
      [1.5, 2.25],
      [1.32, 0.22],
      [1.96, 0.22],
      [2.1, 2.48],
      [1.12, 4.05],
      [0, 4.44],
      [-1.12, 4.05],
      [-2.1, 2.48],
    ],
    0.58,
    0.025,
    [],
    1,
  );
  // Chamfered oxidized steel keystone crown & pier ribs
  f.chamferBox('keystone', 'oxidizedSteel', 0.62, 0.44, 0.68, 0.03, { p: [0, 4.18, 0] });

  // Solid machined steel & chalk-white survey rings (no neon tube overload)
  const cy = 2.15;
  const ringSpecs = [
    { r: 1.54, tube: 0.022, mat: 'oxidizedSteel', z: 0.14, rot: [0, 0, 0] },
    { r: 1.24, tube: 0.016, mat: 'chalkWhite', z: -0.1, rot: [0.06, 0.08, 0] },
    { r: 0.92, tube: 0.018, mat: 'darkIron', z: 0.04, rot: [-0.08, 0.12, 0] },
    { r: 0.56, tube: 0.012, mat: 'chalkWhite', z: 0, rot: [0.15, -0.18, 0] },
  ];
  for (const rs of ringSpecs) {
    f.torus('astrolabe_rings', rs.mat, rs.r, rs.tube, 5, 30, Math.PI * 2, {
      p: [0, cy, rs.z],
      r: rs.rot,
    });
  }

  // Thin recessed teal/cyan telemetry arc segments (ref-63)
  f.torus('telemetry_arcs', 'emCyan', 1.38, 0.011, 5, 24, Math.PI * 0.62, {
    p: [0, cy, 0.18],
    r: [0, 0, 0.35],
  });
  f.torus('telemetry_arcs', 'emCyan', 1.38, 0.011, 5, 24, Math.PI * 0.62, {
    p: [0, cy, 0.18],
    r: [0, 0, Math.PI + 0.35],
  });

  // Radial oxidized steel triangulation struts & sparse pinpoint calibration nodes
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    const pOuter = [Math.cos(a) * 1.54, cy + Math.sin(a) * 1.54, 0.14];
    const pInner = [Math.cos(a) * 0.92, cy + Math.sin(a) * 0.92, 0.04];
    f.strut('triangulation_rays', 'oxidizedSteel', pOuter, pInner, 0.008, 4);
    if (i % 3 === 0) {
      const aNext = ((i + 1) * Math.PI * 2) / 12;
      f.strut(
        'triangulation_rays',
        'chalkWhite',
        pOuter,
        [Math.cos(aNext) * 0.92, cy + Math.sin(aNext) * 0.92, 0.04],
        0.007,
        4,
      );
      f.sphere('constellation_nodes', i % 6 === 0 ? 'emCyan' : 'emIce', 0.024, 6, 5, { p: pInner });
    }
  }
  return f;
}

// ---------------------------------------------------------------------------
// 5. biome_synaptic_node_pylon (ref-27: dark basalt folded spire + warm gold micro-sparks)
// ---------------------------------------------------------------------------
function buildSynapticNodePylon() {
  const f = new PartForge('biome_synaptic_node_pylon');
  // Weathered concrete & dark-iron root plinth + exposed rubber feeder conduits
  f.chamferBox('root_plinth', 'weatheredConcrete', 1.92, 0.2, 1.92, 0.04, { p: [0, 0.1, 0] });
  f.cyl('plinth_collar', 'darkIron', 0.64, 0.8, 0.2, 10, { p: [0, 0.28, 0] });
  for (const cx of [-0.72, 0.72]) {
    f.tube(
      'root_conduits',
      'rubber',
      [
        [cx * 1.15, 0.08, 0.3],
        [cx * 0.88, 0.24, 0.16],
        [cx * 0.56, 0.52, 0.06],
      ],
      0.032,
      8,
      5,
    );
  }

  // Central dark folded basalt/obsidian spire
  f.cyl('spire_core', 'obsidianGloss', 0.12, 0.42, 3.55, 8, { p: [0, 2.08, 0] });
  const finCount = 5;
  for (let i = 0; i < finCount; i++) {
    const a = (i * Math.PI * 2) / finCount;
    f.extrude(
      'folded_ridges',
      'obsidianGloss',
      [
        [0.08, 0],
        [0.64, 0.12],
        [0.44, 1.18],
        [0.52, 2.15],
        [0.24, 3.25],
        [0.05, 3.65],
      ],
      0.11,
      0.02,
      [],
      1,
      { p: [0, 0.34, 0], r: [0.04, a, 0.08] },
    );
  }

  // Oxidized-steel structural cage + strictly warm gold micro-spark junctions (ref-27; zero rainbow orbs)
  const tiers = [
    { y: 1.05, r: 0.76, count: 6, rot: 0.1 },
    { y: 2.05, r: 0.62, count: 6, rot: 0.62 },
    { y: 3.05, r: 0.44, count: 6, rot: 1.1 },
  ];
  const nodeRings = [];
  for (const tier of tiers) {
    const ring = [];
    for (let i = 0; i < tier.count; i++) {
      const a = (i * Math.PI * 2) / tier.count + tier.rot;
      const dy = (i % 2 === 0 ? 1 : -1) * 0.12;
      const p = [Math.cos(a) * tier.r, tier.y + dy, Math.sin(a) * tier.r];
      ring.push(p);
      f.sphere('gold_node_beacons', i % 2 === 0 ? 'emGold' : 'goldTrim', i % 2 === 0 ? 0.036 : 0.026, 8, 6, {
        p,
      });
    }
    nodeRings.push(ring);
  }

  for (let t = 0; t < nodeRings.length; t++) {
    const ring = nodeRings[t];
    for (let i = 0; i < ring.length; i++) {
      f.strut('synaptic_edges', 'oxidizedSteel', ring[i], ring[(i + 1) % ring.length], 0.008, 4);
      if (t < nodeRings.length - 1) {
        const up = nodeRings[t + 1];
        f.strut('synaptic_edges', 'oxidizedSteel', ring[i], up[i], 0.009, 4);
        if (i % 2 === 0) {
          f.strut('synaptic_edges', 'emWhite', ring[i], up[(i + 1) % up.length], 0.006, 4);
        }
      }
    }
  }
  f.sphere('apex_beacon', 'emGold', 0.052, 8, 6, { p: [0, 3.96, 0] });
  return f;
}

// ---------------------------------------------------------------------------
// 6. biome_finale_water_curb (ref-71: brutalist stepped concrete water-channel curb & steel grate)
// ---------------------------------------------------------------------------
function buildFinaleWaterCurb() {
  const f = new PartForge('biome_finale_water_curb');
  // Recessed wet stained concrete channel base slab + calm reflective water ribbon + iron drainage grates
  f.box('channel_bed', 'weatheredConcrete', 4.2, 0.14, 2.2, { p: [0, 0.07, 0] });
  f.box('water_channel', 'waterGlass', 3.96, 0.04, 0.72, { p: [0, 0.16, 0] });
  f.box('waterline_grime', 'sootStain', 3.98, 0.03, 0.78, { p: [0, 0.145, 0] });
  for (const gx of [-1.4, -0.7, 0.7, 1.4]) {
    f.box('drain_grate_bars', 'darkIron', 0.045, 0.03, 0.74, { p: [gx, 0.18, 0] });
  }

  // Stepped brutalist concrete interlocking curb walls flanking the water channel (ref-71)
  for (const sz of [-1, 1]) {
    f.chamferBox('curb_outer', 'concretePale', 4.2, 0.38, 0.62, 0.015, { p: [0, 0.33, sz * 0.78] });
    f.chamferBox('curb_inner_step', 'concreteLight', 3.6, 0.22, 0.32, 0.012, { p: [0, 0.25, sz * 0.44] });
    f.box('curb_bay_blocks', 'concretePale', 0.96, 0.56, 0.52, { p: [-1.52, 0.42, sz * 0.78] });
    f.box('curb_bay_blocks', 'concretePale', 0.96, 0.56, 0.52, { p: [1.52, 0.42, sz * 0.78] });
    // Matte architectural crimson reveal trim (replaces long glowing neon bar)
    f.box('crimson_channel_trim', 'crimsonTrim', 3.92, 0.036, 0.04, { p: [0, 0.355, sz * 0.36] });
    f.box('crimson_step_trim', 'crimsonTrim', 0.98, 0.035, 0.54, { p: [-1.52, 0.69, sz * 0.78] });
    f.box('crimson_step_trim', 'crimsonTrim', 0.98, 0.035, 0.54, { p: [1.52, 0.69, sz * 0.78] });
  }

  // Twin low brutalist concrete channel piers with recessed crimson threshold slits
  for (const sx of [-1.05, 1.05]) {
    f.chamferBox('channel_piers', 'concretePale', 0.36, 0.88, 0.36, 0.018, { p: [sx, 0.58, -0.78] });
    f.box('pier_crimson_inlay', 'emCrimson', 0.28, 0.032, 0.38, { p: [sx, 0.86, -0.78] });
  }
  f.box('channel_bridge_step', 'concreteLight', 0.68, 0.18, 0.92, { p: [0, 0.21, 0] });
  f.box('bridge_crimson_seam', 'crimsonTrim', 0.05, 0.025, 0.92, { p: [0, 0.305, 0] });
  return f;
}

// ---------------------------------------------------------------------------
// 7. biome_hub_projection_frame (ref-16: heavy dark-steel Outpost-04 projection rig, zero neon ribbons)
// ---------------------------------------------------------------------------
function buildHubProjectionFrame() {
  const f = new PartForge('biome_hub_projection_frame');
  // Weathered concrete floor pad + dark-iron sill & top gantry
  f.chamferBox('concrete_pad', 'weatheredConcrete', 4.46, 0.08, 0.66, 0.015, { p: [0, 0.04, 0] });
  f.chamferBox('base_sill', 'darkIron', 4.36, 0.14, 0.52, 0.015, { p: [0, 0.13, 0] });
  f.chamferBox('top_gantry', 'voidBlack', 4.36, 0.22, 0.52, 0.015, { p: [0, 4.3, 0] });

  // Overhead Outpost-04 caged projector emitter pods mounted along the gantry
  for (const px of [-1.5, -0.5, 0.5, 1.5]) {
    f.cyl('projector_pods', 'oxidizedSteel', 0.065, 0.08, 0.24, 8, { p: [px, 4.18, 0.24], r: [0.45, 0, 0] });
    f.sphere('projector_lenses', 'emCyan', 0.032, 6, 5, { p: [px, 4.12, 0.3] });
  }

  // Tall thin-mullioned 5-bay pitch-black steel grid frame + rear power conduit risers
  for (let c = 0; c <= 5; c++) {
    const mx = -2.1 + c * 0.84;
    f.box('thin_mullions', 'voidBlack', 0.075, 4.14, 0.36, { p: [mx, 2.18, 0] });
    if (c === 1 || c === 4) {
      f.cyl('rear_conduits', 'rust', 0.035, 0.035, 4.0, 6, { p: [mx, 2.18, -0.22] });
    }
  }
  for (let r = 0; r <= 3; r++) {
    f.box('thin_mullions', 'voidBlack', 4.26, 0.065, 0.36, { p: [0, 0.19 + r * 1.32, 0] });
  }

  // Rear heavy transformer cabinet & armored feeder snake
  f.chamferBox('transformer_box', 'darkIron', 0.96, 0.88, 0.36, 0.02, { p: [-1.45, 0.62, -0.34] });
  f.box('transformer_vent', 'oxidizedSteel', 0.72, 0.32, 0.04, { p: [-1.45, 0.68, -0.53] });

  // Recessed matte dark projection wall backing + horizontal steel louver ribs
  f.box('projection_backing', 'obsidian', 4.14, 3.96, 0.08, { p: [0, 2.18, -0.04] });

  // Restrained vertical telemetry scanline slits inside the 5 bays (no waving neon ribbons or blobs)
  for (let b = 0; b < 5; b++) {
    const bx = -1.68 + b * 0.84;
    f.box('waterfall_streams', b % 2 === 0 ? 'emCyan' : 'emIce', 0.028, 3.64, 0.03, {
      p: [bx - 0.16, 2.18, 0.02],
    });
    f.box('bay_louvers', 'darkIron', 0.74, 0.03, 0.08, { p: [bx, 1.51, 0.03] });
    f.box('bay_louvers', 'darkIron', 0.74, 0.03, 0.08, { p: [bx, 2.83, 0.03] });
  }
  // Structural diagonal steel cross-bracing across the back of the frame
  for (const [a, b] of [
    [
      [-2.08, 0.25, -0.14],
      [-0.42, 1.5, -0.14],
    ],
    [
      [2.08, 0.25, -0.14],
      [0.42, 1.5, -0.14],
    ],
    [
      [-2.08, 2.85, -0.14],
      [0.42, 4.1, -0.14],
    ],
    [
      [2.08, 2.85, -0.14],
      [-0.42, 4.1, -0.14],
    ],
  ]) {
    f.strut('rear_crossbrace', 'oxidizedSteel', a, b, 0.022, 4);
  }
  return f;
}

// ---------------------------------------------------------------------------
// 8. biome_hub_terminal_bank (ref-15: heavy modular technician console rack)
// ---------------------------------------------------------------------------
function buildHubTerminalBank() {
  const f = new PartForge('biome_hub_terminal_bank');
  // Weathered concrete sub-pad + dark-iron base plinth + bolted floor cable tray
  f.chamferBox('plinth', 'weatheredConcrete', 2.98, 0.14, 1.2, 0.02, { p: [0, 0.07, 0] });
  f.box('cable_tray', 'darkIron', 2.64, 0.045, 0.24, { p: [0, 0.16, 0.36] });

  // 4-bay modular angled technician console bank
  const bays = [
    { x: -1.04, z: 0.04, yaw: 0.26 },
    { x: -0.35, z: -0.08, yaw: 0 },
    { x: 0.35, z: -0.08, yaw: 0 },
    { x: 1.04, z: 0.04, yaw: -0.26 },
  ];

  for (let b = 0; b < bays.length; b++) {
    const bay = bays[b];
    const cosY = Math.cos(bay.yaw);
    const sinY = Math.sin(bay.yaw);
    const toWorld = (lx, ly, lz) => [bay.x + lx * cosY + lz * sinY, ly, bay.z - lx * sinY + lz * cosY];

    f.chamferBox('rack_cabinets', 'darkIron', 0.64, 1.24, 0.44, 0.012, {
      p: [bay.x, 0.76, bay.z],
      r: [0, bay.yaw, 0],
    });
    f.chamferBox('desk_shelves', 'oxidizedSteel', 0.64, 0.06, 0.42, 0.008, {
      p: toWorld(0, 0.76, 0.28),
      r: [0.16, bay.yaw, 0],
    });
    f.box('faceplates', 'obsidian', 0.56, 0.66, 0.04, {
      p: toWorld(0, 1.16, 0.12),
      r: [-0.28, bay.yaw, 0],
    });

    // Mostly physical brass/steel patch jacks & rotary knobs, with sparse pinpoint status diodes
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const lx = -0.18 + col * 0.12;
        const ly = 1.38 - row * 0.14;
        const lz = 0.08 + row * 0.04;
        const isLed = row === 0 && (b + col) % 3 === 0;
        const mat = isLed
          ? col === 3
            ? 'emAmber'
            : 'emCyan'
          : (row + col) % 2 === 0
            ? 'goldTrim'
            : 'oxidizedSteel';
        f.cyl(
          isLed ? 'led_matrix' : 'rotary_dials',
          mat,
          isLed ? 0.009 : 0.015,
          isLed ? 0.009 : 0.015,
          0.025,
          6,
          {
            p: toWorld(lx, ly, lz),
            r: [Math.PI / 2 - 0.28, bay.yaw, 0],
          },
        );
      }
    }
  }

  // Deterministic looping rubber patch-cable bundles across the multi-bay faceplates
  const cableRoutes = [
    [
      [-1.12, 1.24, 0.22],
      [-0.86, 0.88, 0.38],
      [-0.45, 1.1, 0.14],
    ],
    [
      [-0.42, 1.38, 0.1],
      [-0.02, 0.84, 0.34],
      [0.32, 1.24, 0.12],
    ],
    [
      [0.24, 1.1, 0.16],
      [0.64, 0.82, 0.36],
      [1.08, 1.38, 0.18],
    ],
    [
      [-0.95, 1.0, 0.28],
      [-0.18, 0.78, 0.36],
      [0.48, 1.0, 0.16],
    ],
    [
      [-0.2, 1.24, 0.12],
      [0.45, 0.84, 0.34],
      [0.95, 1.1, 0.24],
    ],
  ];
  for (const pts of cableRoutes) {
    f.tube('patch_cables', 'rubber', pts, 0.013, 14, 5);
  }

  // Twin cantilevered oxidized-steel gooseneck task lamps
  for (const sx of [-1, 1]) {
    f.tube(
      'gooseneck_lamps',
      'oxidizedSteel',
      [
        [sx * 0.68, 1.44, -0.14],
        [sx * 0.64, 1.72, 0.04],
        [sx * 0.44, 1.74, 0.26],
        [sx * 0.36, 1.62, 0.3],
      ],
      0.016,
      12,
      5,
    );
    f.cone('lamp_hoods', 'darkIron', 0.08, 0.12, 8, {
      p: [sx * 0.35, 1.59, 0.3],
      r: [0.22, 0, sx * -0.22],
    });
    f.sphere('lamp_bulbs', 'emAmber', 0.036, 6, 5, { p: [sx * 0.34, 1.54, 0.3] });
  }
  return f;
}

// ---------------------------------------------------------------------------
// Catalog & Export Pipeline (Three.js GLTFExporter + gltf-transform optimize/validate)
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'biome_vellum_totem', build: buildVellumTotem },
  { id: 'biome_frost_gold_spire', build: buildFrostGoldSpire },
  { id: 'biome_tensile_web_pylon', build: buildTensileWebPylon },
  { id: 'biome_astrolabe_arch', build: buildAstrolabeArch },
  { id: 'biome_synaptic_node_pylon', build: buildSynapticNodePylon },
  { id: 'biome_finale_water_curb', build: buildFinaleWaterCurb },
  { id: 'biome_hub_projection_frame', build: buildHubProjectionFrame },
  { id: 'biome_hub_terminal_bank', build: buildHubTerminalBank },
];

function createMaterialCache() {
  const cache = new Map();
  for (const [key, spec] of Object.entries(MATERIAL_SPECS)) {
    const opts = {
      name: key,
      color: new THREE.Color(spec.hex),
      roughness: spec.roughness,
      metalness: spec.metalness,
    };
    if (spec.emissive) {
      opts.emissive = new THREE.Color(spec.emissive);
      opts.emissiveIntensity = spec.emissiveIntensity ?? 1.0;
    }
    cache.set(key, new THREE.MeshStandardMaterial(opts));
  }
  return cache;
}

async function exportAndOptimize(entry, exporter, matCache, io, tmpDir) {
  const forge = entry.build();
  forge.groundCenter();
  const group = forge.buildGroup(matCache);

  const glbBuffer = await exporter.parseAsync(group, { binary: true });
  group.traverse((obj) => {
    if (obj.isMesh && obj.geometry) obj.geometry.dispose();
  });

  const rawPath = path.join(tmpDir, `${entry.id}.raw.glb`);
  const outPath = path.join(OUT_DIR, `${entry.id}.glb`);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(rawPath, Buffer.from(glbBuffer));

  // Meshopt compression while preserving named sub-part nodes & distinct PBR materials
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

  const finalDoc = await io.read(outPath);
  const report = inspect(finalDoc);
  const tris = Math.round(report.scenes.properties.reduce((sum, s) => sum + s.renderVertexCount / 3, 0));
  const materials = report.materials.properties.length;
  const bytes = fs.statSync(outPath).size;
  const sceneProps = report.scenes.properties[0];
  const minY = sceneProps ? sceneProps.bboxMin[1] : 0;

  if (tris > TRI_BUDGET) {
    throw new Error(`${entry.id}: ${tris} tris exceeds budget (${TRI_BUDGET})`);
  }
  if (Math.abs(minY) > 0.05) {
    throw new Error(`${entry.id}: pivot not ground-centered (minY = ${minY.toFixed(3)})`);
  }

  return {
    id: entry.id,
    file: path.relative(ROOT, outPath),
    tris,
    materials,
    bytes,
    kb: (bytes / 1024).toFixed(1),
    valid,
  };
}

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const exporter = new GLTFExporter();
const matCache = createMaterialCache();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-biomes-b-'));
process.on('exit', () => fs.rmSync(tmpDir, { recursive: true, force: true }));

const results = [];
for (const entry of CATALOG) {
  const res = await exportAndOptimize(entry, exporter, matCache, io, tmpDir);
  results.push(res);
  console.log(
    `[forge-biomes-b] ${res.file} | ${res.tris}/${TRI_BUDGET} tris | ${res.materials} mats | ${res.kb} KB | valid=${res.valid}`,
  );
}

for (const mat of matCache.values()) mat.dispose();
console.log(`\n[forge-biomes-b] Generated and validated ${results.length} landmark GLBs cleanly.`);
