#!/usr/bin/env node
/**
 * Deterministic Gritty Brutalist / Biomechanical Enemy GLB Forge (Batch 3: Collex-2hx).
 *
 * Generates 4 validated, Meshopt-compressed enemy GLBs under public/assets/enemies/:
 *  - grit_b3_rivet_hound.glb    (fast low-slung quadrupedal scrap-iron hunter, pneumatic forelegs, crimson slit)
 *  - grit_b3_ash_stalker.glb    (tall gaunt soot-cloaked humanoid, fractured porcelain face-plate, rebar lance)
 *  - grit_b3_furnace_warden.glb (heavy wide-shouldered oxidized boiler-plate bruiser, chest furnace, pauldrons)
 *  - grit_b3_wire_swarm.glb     (knotted cluster of rusted wire-frame struts & optical nodes over dark iron core)
 *
 * Strictly <= 3,500 tris each, <= 2 PBR atlas materials, +Y up, +Z front, ground pivot minY = 0.
 * Pipeline: Three.js BufferGeometry -> gritty-atlas PBR/normal/emissive injection
 *        -> gltf-transform optimize --compress meshopt -> validate (0 errors) -> asset-lint character.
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
const MAX_TRIS = 3500;

// ---------------------------------------------------------------------------
// Deterministic Hard-Surface & Shroud Geometry Builder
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
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2).fill(0.5), 2));
  }
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') {
      g.deleteAttribute(name);
    }
  }
  return g;
}

class GritBatch3Forge {
  constructor(id) {
    this.id = id;
    /** @type {Map<string, { part: string, mat: string, geos: THREE.BufferGeometry[] }>} */
    this.buckets = new Map();
  }

  add(part, mat, rawGeo, xform) {
    if (!SURFACE_PALETTE[mat] && !OPTIC_PALETTE[mat] && !GLASS_PALETTE[mat]) {
      throw new Error(`Unknown material key '${mat}' in ${this.id}`);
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

  cyl(part, mat, rTop, rBot, h, seg = 10, xform) {
    return this.add(part, mat, new THREE.CylinderGeometry(rTop, rBot, h, seg, 1), xform);
  }

  cone(part, mat, r, h, seg = 8, xform) {
    return this.add(part, mat, new THREE.ConeGeometry(r, h, seg, 1), xform);
  }

  icosahedron(part, mat, r, detail = 0, xform) {
    return this.add(part, mat, new THREE.IcosahedronGeometry(r, detail), xform);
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
      curveSegments: 2,
    });
    g.translate(0, 0, -depth / 2);
    return this.add(part, mat, g, xform);
  }

  tube(part, mat, pts, radius, tubularSeg = 10, radialSeg = 5, closed = false, xform) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return this.add(part, mat, new THREE.TubeGeometry(curve, tubularSeg, radius, radialSeg, closed), xform);
  }

  strut(part, mat, a, b, r, seg = 5) {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const len = dir.length();
    if (len < 1e-5) return this;
    const mid = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const g = new THREE.CylinderGeometry(r, r, len, seg, 1);
    g.applyQuaternion(q);
    g.translate(mid.x, mid.y, mid.z);
    return this.add(part, mat, g);
  }

  /** Solid double-sided parametric sheet (outer + inner + stitched rim) for shrouds & ragged cloth. */
  thickSheet(part, mat, cols, rows, at, thick = 0.012, xform) {
    const pts = [];
    const uvGrid = [];
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const v = r / rows;
        const [x, y, z] = at(u, v);
        pts.push(new THREE.Vector3(x, y, z));
        uvGrid.push([u, v]);
      }
    }
    const stride = cols + 1;
    const nrm = [];
    const du = new THREE.Vector3();
    const dv = new THREE.Vector3();
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const c0 = Math.max(0, c - 1);
        const c1 = Math.min(cols, c + 1);
        const r0 = Math.max(0, r - 1);
        const r1 = Math.min(rows, r + 1);
        du.subVectors(pts[r * stride + c1], pts[r * stride + c0]);
        dv.subVectors(pts[r1 * stride + c], pts[r0 * stride + c]);
        const n = new THREE.Vector3().crossVectors(du, dv);
        if (n.lengthSq() < 1e-10) n.set(0, 0, 1);
        else n.normalize();
        nrm.push(n);
      }
    }

    const pos = [];
    const uvs = [];
    const innerOffset = pts.length;
    for (let i = 0; i < pts.length; i++) {
      pos.push(pts[i].x, pts[i].y, pts[i].z);
      uvs.push(uvGrid[i][0], uvGrid[i][1]);
    }
    for (let i = 0; i < pts.length; i++) {
      pos.push(pts[i].x - nrm[i].x * thick, pts[i].y - nrm[i].y * thick, pts[i].z - nrm[i].z * thick);
      uvs.push(uvGrid[i][0], uvGrid[i][1]);
    }

    const idx = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * stride + c;
        const b = a + 1;
        const d = a + stride;
        const e = d + 1;
        idx.push(a, b, d, b, e, d);
        const ia = innerOffset + a;
        const ib = innerOffset + b;
        const id = innerOffset + d;
        const ie = innerOffset + e;
        idx.push(ia, id, ib, ib, id, ie);
      }
    }

    const loop = [];
    for (let c = 0; c <= cols; c++) loop.push(c);
    for (let r = 1; r <= rows; r++) loop.push(r * stride + cols);
    for (let c = cols - 1; c >= 0; c--) loop.push(rows * stride + c);
    for (let r = rows - 1; r >= 1; r--) loop.push(r * stride);
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i];
      const b = loop[(i + 1) % loop.length];
      const ia = innerOffset + a;
      const ib = innerOffset + b;
      idx.push(a, ia, b, b, ia, ib);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return this.add(part, mat, g, xform);
  }

  /** Center X/Z at 0 and place lowest vertex at y = 0. */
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
// 1. grit_b3_rivet_hound — Fast low-slung quadrupedal scrap-iron hunter
// ---------------------------------------------------------------------------
function buildGritB3RivetHound() {
  const f = new GritBatch3Forge('grit_b3_rivet_hound');

  // Low-slung scrap-iron ribcage & arched spine beam (pitched forward +Z)
  f.chamferBox('chassis_core', 'oxidizedIron', 0.26, 0.16, 0.68, 0.014, {
    p: [0, 0.36, -0.02],
    r: [0.06, 0, 0],
  });
  f.box('underbelly_keel', 'rubberGrime', 0.18, 0.08, 0.62, {
    p: [0, 0.27, -0.02],
    r: [0.06, 0, 0],
  });

  // Overlapping riveted scrap-iron dorsal armor plates along spine
  const backPlates = [
    { w: 0.36, h: 0.12, d: 0.24, y: 0.45, z: 0.22, rx: 0.18, mat: 'oxidizedIron' },
    { w: 0.32, h: 0.1, d: 0.22, y: 0.47, z: 0.02, rx: 0.04, mat: 'burntRust' },
    { w: 0.28, h: 0.09, d: 0.2, y: 0.45, z: -0.17, rx: -0.12, mat: 'scarredSteel' },
    { w: 0.24, h: 0.08, d: 0.18, y: 0.41, z: -0.34, rx: -0.22, mat: 'oxidizedIron' },
  ];
  for (const bp of backPlates) {
    f.chamferBox('dorsal_plates', bp.mat, bp.w, bp.h, bp.d, 0.012, {
      p: [0, bp.y, bp.z],
      r: [bp.rx, 0, 0],
    });
    for (const s of [-1, 1]) {
      f.box('plate_rivets', 'scarredSteel', 0.024, 0.024, 0.024, {
        p: [s * (bp.w * 0.4), bp.y + bp.h * 0.45, bp.z],
        r: [bp.rx, 0, 0],
      });
    }
  }

  // Asymmetric bolted flank skirt plates + dorsal manifold pipe
  for (const s of [-1, 1]) {
    f.chamferBox('flank_skirts', 'burntRust', 0.06, 0.16, 0.48, 0.008, {
      p: [s * 0.17, 0.37, 0.0],
      r: [0.06, 0, -s * 0.22],
    });
  }
  f.tube(
    'spine_conduit',
    'corrodedCopper',
    [
      [0.06, 0.48, -0.34],
      [0.08, 0.53, -0.08],
      [0.05, 0.51, 0.24],
    ],
    0.017,
    8,
    4,
  );

  // Low wedged scrap-iron skull cowl & dim crimson sensor slit (+Z)
  const hx = 0;
  const hy = 0.44;
  const hz = 0.48;
  f.chamferBox('head_housing', 'oxidizedIron', 0.22, 0.15, 0.26, 0.014, {
    p: [hx, hy, hz],
    r: [0.18, 0, 0],
  });
  f.extrude(
    'head_snout_armor',
    'scarredSteel',
    [
      [-0.11, -0.06],
      [0.11, -0.06],
      [0.09, 0.07],
      [-0.09, 0.07],
    ],
    0.16,
    0.008,
    { p: [hx, hy - 0.01, hz + 0.1], r: [0.22, 0, 0] },
  );
  f.box('head_brow_plate', 'burntRust', 0.24, 0.042, 0.15, {
    p: [hx, hy + 0.065, hz + 0.07],
    r: [0.24, 0, 0],
  });
  f.box('sensor_recess', 'darkGlass', 0.17, 0.034, 0.03, {
    p: [hx, hy + 0.01, hz + 0.17],
    r: [0.22, 0, 0],
  });
  f.box('sensor_slit', 'emCrimson', 0.145, 0.016, 0.02, {
    p: [hx, hy + 0.01, hz + 0.182],
    r: [0.22, 0, 0],
  });
  // Lower serrated jaw clamp & twin swept sensor antennae
  f.box('lower_jaw', 'oxidizedIron', 0.16, 0.045, 0.18, {
    p: [hx, hy - 0.07, hz + 0.08],
    r: [0.08, 0, 0],
  });
  for (const s of [-1, 1]) {
    f.strut(
      'head_antennae',
      'scarredSteel',
      [s * 0.09, hy + 0.07, hz - 0.04],
      [s * 0.14, hy + 0.2, hz - 0.22],
      0.008,
      4,
    );
  }

  // Heavy Pneumatic Forelegs (broad shoulder drums, dual piston rams, spiked steel paws)
  for (const s of [-1, 1]) {
    const sh = [s * 0.24, 0.42, 0.24];
    const el = [s * 0.3, 0.26, 0.14];
    const wr = [s * 0.27, 0.09, 0.34];
    const paw = [s * 0.27, 0.03, 0.39];

    f.cyl('shoulder_drums', 'burntRust', 0.088, 0.088, 0.12, 8, { p: sh, r: [0, 0, Math.PI / 2] });
    f.chamferBox('shoulder_guards', 'oxidizedIron', 0.11, 0.18, 0.2, 0.012, {
      p: [s * 0.27, 0.46, 0.24],
      r: [0.16, 0, -s * 0.2],
    });
    // Upper structural strut + external copper pneumatic barrel
    f.strut('foreleg_upper', 'scarredSteel', sh, el, 0.032, 6);
    f.cyl('pneumatic_barrels', 'corrodedCopper', 0.04, 0.04, 0.2, 7, {
      p: [s * 0.33, 0.34, 0.21],
      r: [-0.45, 0, -s * 0.16],
    });
    f.strut('pneumatic_rods', 'tarnishedTitanium', [s * 0.32, 0.27, 0.18], [s * 0.31, 0.13, 0.32], 0.016, 5);
    f.tube(
      'foreleg_hoses',
      'rubberGrime',
      [
        [s * 0.21, 0.44, 0.18],
        [s * 0.34, 0.32, 0.08],
        [s * 0.29, 0.15, 0.24],
      ],
      0.014,
      7,
      4,
    );
    // Armored pneumatic forearm shield & splayed talons
    f.chamferBox('foreleg_guards', 'scarredSteel', 0.095, 0.22, 0.1, 0.01, {
      p: [(el[0] + wr[0]) * 0.5, 0.18, (el[2] + wr[2]) * 0.5 + 0.02],
      r: [0.72, 0, 0],
    });
    f.icosahedron('fore_elbows', 'oxidizedIron', 0.048, 0, { p: el });
    f.chamferBox('fore_paws', 'oxidizedIron', 0.11, 0.06, 0.14, 0.008, { p: paw });
    for (const c of [-1, 1]) {
      f.cone('fore_claws', 'scarredSteel', 0.015, 0.08, 4, {
        p: [paw[0] + c * 0.032, 0.02, paw[2] + 0.09],
        r: [Math.PI / 2 + 0.2, 0, 0],
      });
    }
  }

  // Coiled Digitigrade Hindquarters (minY = 0)
  for (const s of [-1, 1]) {
    const hip = [s * 0.19, 0.36, -0.3];
    const knee = [s * 0.24, 0.27, -0.18];
    const hock = [s * 0.23, 0.16, -0.38];
    const foot = [s * 0.22, 0.028, -0.27];

    f.cyl('hip_drums', 'oxidizedIron', 0.065, 0.065, 0.1, 8, { p: hip, r: [0, 0, Math.PI / 2] });
    f.chamferBox('hind_thighs', 'burntRust', 0.085, 0.17, 0.1, 0.01, {
      p: [(hip[0] + knee[0]) * 0.5, 0.32, (hip[2] + knee[2]) * 0.5],
      r: [0.85, 0, 0],
    });
    f.strut('hind_shins', 'scarredSteel', knee, hock, 0.022, 5);
    f.strut('hind_paws_stalk', 'oxidizedIron', hock, foot, 0.02, 5);
    f.strut('hind_dampers', 'corrodedCopper', hip, hock, 0.013, 5);
    f.chamferBox('hind_paws', 'oxidizedIron', 0.095, 0.055, 0.12, 0.008, { p: foot });
    f.cone('hind_claws', 'scarredSteel', 0.014, 0.065, 4, {
      p: [foot[0], 0.018, foot[2] + 0.08],
      r: [Math.PI / 2 + 0.15, 0, 0],
    });
  }

  // Whip-tail of riveted scrap vertebrae (-Z)
  const tailPts = [
    [0, 0.38, -0.4],
    [0.02, 0.44, -0.56],
    [-0.02, 0.52, -0.72],
    [0, 0.46, -0.86],
  ];
  f.tube('tail_spine', 'rubberGrime', tailPts, 0.018, 8, 4);
  for (let i = 1; i < tailPts.length; i++) {
    f.box('tail_rings', 'scarredSteel', 0.05, 0.05, 0.03, { p: tailPts[i], r: [0.2 * i, 0, 0] });
  }
  f.cone('tail_stinger', 'burntRust', 0.028, 0.12, 5, { p: [0, 0.44, -0.92], r: [-Math.PI / 2 - 0.3, 0, 0] });

  return f;
}

// ---------------------------------------------------------------------------
// 2. grit_b3_ash_stalker — Tall gaunt soot-cloaked humanoid, porcelain face, rebar lance
// ---------------------------------------------------------------------------
function buildGritB3AshStalker() {
  const f = new GritBatch3Forge('grit_b3_ash_stalker');

  // Tall gaunt rebar & soot-wrapped legs (height ~2.12m)
  for (const s of [-1, 1]) {
    const fx = s * 0.17;
    const fz = s > 0 ? 0.07 : -0.05;
    f.chamferBox('stalker_boots', 'oxidizedIron', 0.11, 0.07, 0.23, 0.01, { p: [fx, 0.035, fz + 0.04] });
    f.box('boot_toes', 'scarredSteel', 0.1, 0.05, 0.07, { p: [fx, 0.025, fz + 0.14] });

    const ankle = [fx, 0.07, fz];
    const knee = [fx * 1.02, 0.62, fz + 0.05];
    const hip = [s * 0.13, 1.12, -0.02];

    f.strut('leg_rebar_core', 'scarredSteel', ankle, knee, 0.022, 6);
    f.strut('leg_rebar_core', 'scarredSteel', knee, hip, 0.025, 6);
    f.cyl('shin_wraps', 'voidSoot', 0.046, 0.036, 0.44, 7, {
      p: [fx, 0.34, fz + 0.02],
      r: [0.09, 0, 0],
    });
    f.icosahedron('knee_joints', 'burntRust', 0.044, 0, { p: knee });
    f.cyl('thigh_wraps', 'charredObsidian', 0.055, 0.045, 0.42, 7, {
      p: [(knee[0] + hip[0]) * 0.5, 0.87, (knee[2] + hip[2]) * 0.5],
      r: [-0.14, 0, 0],
    });
  }

  // Gaunt skeletal pelvis & soot-dark ribcage torso
  f.chamferBox('pelvis_frame', 'oxidizedIron', 0.3, 0.12, 0.18, 0.012, { p: [0, 1.15, -0.02] });
  f.chamferBox('torso_core', 'voidSoot', 0.26, 0.52, 0.18, 0.014, { p: [0, 1.46, 0.0], r: [0.08, 0, 0] });
  for (let r = 0; r < 4; r++) {
    f.box('torso_rebar_ribs', 'oxidizedIron', 0.29, 0.026, 0.2, {
      p: [0, 1.32 + r * 0.1, 0.01 + r * 0.008],
      r: [0.08, 0, 0],
    });
  }

  // Soot-cloaked high collar, shoulder mantle & tattered trailing cloak (thickSheet)
  f.thickSheet(
    'soot_cowl',
    'voidSoot',
    6,
    5,
    (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.48;
      const rad = 0.09 + v * 0.13;
      const x = Math.sin(ang) * rad;
      const y = 2.12 - v * 0.32 - Math.cos(ang) * 0.02;
      const z = 0.04 + Math.cos(ang) * rad * 0.95 - (1 - v) * 0.04;
      return [x, y, z];
    },
    0.012,
  );
  f.thickSheet(
    'soot_cloak_back',
    'charredObsidian',
    6,
    7,
    (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.36;
      const rad = 0.21 + v * 0.14 + Math.sin(u * Math.PI * 3) * 0.022;
      const x = Math.sin(ang) * rad;
      const z = -Math.cos(ang) * rad * 0.85 - 0.03;
      const jagged = Math.sin(u * Math.PI * 7) * 0.09 * v;
      const y = 1.78 - v * 1.36 - jagged;
      return [x, y, z];
    },
    0.013,
  );
  // Asymmetric soot shoulder drape across chest & left flank
  f.thickSheet(
    'soot_shawl',
    'rubberGrime',
    4,
    5,
    (u, v) => {
      const x = -0.26 + u * 0.44 - v * 0.08;
      const y = 1.76 - v * 0.48 - Math.sin(u * Math.PI) * 0.06;
      const z = 0.06 + Math.sin(u * Math.PI) * 0.14 - v * 0.04;
      return [x, y, z];
    },
    0.011,
  );

  // Head core & Fractured Porcelain Face-Plate (+Z)
  const hx = 0;
  const hy = 1.92;
  const hz = 0.07;
  f.chamferBox('head_skull_core', 'oxidizedIron', 0.15, 0.21, 0.17, 0.014, { p: [hx, hy, hz - 0.01] });
  f.box('head_cavity', 'darkGlass', 0.12, 0.16, 0.04, { p: [hx, hy, hz + 0.065] });
  // Asymmetric recessed crimson optic glint visible inside the fracture crack
  f.box('fracture_optic', 'emCrimson', 0.036, 0.018, 0.025, {
    p: [hx + 0.022, hy + 0.018, hz + 0.084],
    r: [0, 0, -0.18],
  });

  // Left & Right split fractured bonePorcelain mask shards + chin shard
  f.extrude(
    'porcelain_shard_left',
    'bonePorcelain',
    [
      [-0.085, -0.05],
      [-0.008, -0.08],
      [-0.018, 0.02],
      [0.004, 0.09],
      [-0.065, 0.11],
      [-0.095, 0.04],
    ],
    0.026,
    0.003,
    { p: [hx - 0.008, hy + 0.01, hz + 0.095], r: [0.06, -0.14, 0.05] },
  );
  f.extrude(
    'porcelain_shard_right',
    'bonePorcelain',
    [
      [0.014, -0.09],
      [0.085, -0.04],
      [0.095, 0.05],
      [0.06, 0.11],
      [0.018, 0.08],
      [0.006, 0.0],
    ],
    0.026,
    0.003,
    { p: [hx + 0.01, hy - 0.005, hz + 0.098], r: [0.04, 0.16, -0.06] },
  );
  f.extrude(
    'porcelain_chin_shard',
    'bonePorcelain',
    [
      [-0.045, -0.055],
      [0.042, -0.05],
      [0.028, 0.01],
      [-0.032, 0.015],
    ],
    0.024,
    0.002,
    { p: [hx, hy - 0.075, hz + 0.086], r: [0.12, 0, 0.04] },
  );
  // Rusted iron temple clamp holding mask shards
  f.box('mask_iron_clamp', 'burntRust', 0.19, 0.024, 0.06, { p: [hx, hy + 0.06, hz + 0.06] });

  // Gaunt left arm with long clawed fingers
  const lSh = [-0.24, 1.7, 0.02];
  const lEl = [-0.3, 1.32, -0.04];
  const lWr = [-0.26, 0.94, 0.12];
  f.icosahedron('shoulder_caps', 'oxidizedIron', 0.056, 0, { p: lSh });
  f.strut('left_arm', 'scarredSteel', lSh, lEl, 0.02, 5);
  f.icosahedron('elbow_caps', 'burntRust', 0.038, 0, { p: lEl });
  f.strut('left_arm', 'scarredSteel', lEl, lWr, 0.017, 5);
  for (const c of [-1, 0, 1]) {
    f.cone('left_claws', 'scarredSteel', 0.011, 0.16, 4, {
      p: [lWr[0] + c * 0.022, lWr[1] - 0.08, lWr[2] + 0.04],
      r: [Math.PI - 0.35, 0, c * 0.1],
    });
  }

  // Right arm gripping forward-angled brutalist Rebar Lance (+Z)
  const rSh = [0.25, 1.7, 0.03];
  const rEl = [0.33, 1.36, -0.06];
  const rWr = [0.32, 1.18, 0.24];
  f.icosahedron('shoulder_caps', 'oxidizedIron', 0.06, 0, { p: rSh });
  f.strut('right_arm', 'scarredSteel', rSh, rEl, 0.022, 5);
  f.icosahedron('elbow_caps', 'burntRust', 0.04, 0, { p: rEl });
  f.strut('right_arm', 'scarredSteel', rEl, rWr, 0.02, 5);
  f.box('lance_grip_clamp', 'oxidizedIron', 0.06, 0.07, 0.08, { p: rWr });

  // Rebar Lance: long ribbed rebar shaft, concrete counterweight butt, welded collar & jagged tip (+Z)
  const lanceA = [0.32, 1.06, -0.78];
  const lanceB = [0.32, 1.36, 1.18];
  f.strut('rebar_lance_shaft', 'scarredSteel', lanceA, lanceB, 0.022, 6);
  // Concrete chunk counterweight at aft butt
  f.chamferBox('lance_counterweight', 'weatheredConcrete', 0.09, 0.09, 0.14, 0.01, {
    p: [0.32, 1.05, -0.82],
    r: [-0.15, 0, 0],
  });
  // Spiral/ringed rebar ribs & copper wire wrap near spearhead
  for (let i = 0; i < 6; i++) {
    const t = 0.2 + i * 0.12;
    const pz = lanceA[2] + (lanceB[2] - lanceA[2]) * t;
    const py = lanceA[1] + (lanceB[1] - lanceA[1]) * t;
    f.torus('rebar_ribs', 'burntRust', 0.026, 0.007, 4, 8, { p: [0.32, py, pz], r: [-0.15, 0, 0] });
  }
  // Welded collar flange + twin rebar prongs + central rusted spearhead (+Z)
  f.cyl('lance_collar', 'corrodedCopper', 0.044, 0.036, 0.12, 7, {
    p: [0.32, 1.31, 0.88],
    r: [Math.PI / 2 - 0.15, 0, 0],
  });
  f.cone('lance_spearhead', 'tarnishedTitanium', 0.036, 0.36, 5, {
    p: [0.32, 1.38, 1.32],
    r: [Math.PI / 2 - 0.15, 0, 0],
  });
  for (const s of [-1, 1]) {
    f.cone('lance_side_prongs', 'burntRust', 0.014, 0.18, 4, {
      p: [0.32 + s * 0.045, 1.33, 1.04],
      r: [Math.PI / 2 - 0.15, 0, -s * 0.24],
    });
  }

  return f;
}

// ---------------------------------------------------------------------------
// 3. grit_b3_furnace_warden — Heavy oxidized boiler-plate bruiser, chest furnace, pauldrons
// ---------------------------------------------------------------------------
function buildGritB3FurnaceWarden() {
  const f = new GritBatch3Forge('grit_b3_furnace_warden');

  // Heavy wide-stanced industrial boots & boiler-plate shin greaves (minY = 0)
  for (const s of [-1, 1]) {
    const fx = s * 0.24;
    const fz = s > 0 ? 0.06 : -0.04;
    f.box('warden_soles', 'rubberGrime', 0.2, 0.035, 0.3, { p: [fx, 0.018, fz + 0.03] });
    f.chamferBox('warden_boots', 'oxidizedIron', 0.19, 0.11, 0.28, 0.015, { p: [fx, 0.075, fz + 0.03] });
    f.box('boot_toe_plates', 'scarredSteel', 0.2, 0.07, 0.11, { p: [fx, 0.06, fz + 0.14] });

    const knee = [fx * 1.04, 0.5, fz + 0.07];
    const hip = [s * 0.2, 0.88, -0.02];

    f.chamferBox('shin_greaves', 'burntRust', 0.18, 0.36, 0.18, 0.016, {
      p: [fx, 0.31, fz + 0.04],
      r: [0.16, 0, 0],
    });
    f.strut('calf_pistons', 'scarredSteel', [fx, 0.14, fz - 0.07], [knee[0], 0.48, knee[2] - 0.08], 0.026, 6);
    f.cyl('knee_drums', 'oxidizedIron', 0.085, 0.085, 0.18, 8, { p: knee, r: [0, 0, Math.PI / 2] });
    f.chamferBox('thigh_plates', 'oxidizedIron', 0.2, 0.34, 0.22, 0.018, {
      p: [(knee[0] + hip[0]) * 0.5, 0.69, (knee[2] + hip[2]) * 0.5],
      r: [-0.2, 0, 0],
    });
  }

  // Heavy pelvis girdle & barrel-chested boiler hull
  f.chamferBox('pelvis_girdle', 'oxidizedIron', 0.54, 0.2, 0.36, 0.02, { p: [0, 0.92, 0] });
  f.chamferBox('boiler_torso', 'oxidizedIron', 0.66, 0.6, 0.46, 0.028, {
    p: [0, 1.32, 0.02],
    r: [0.12, 0, 0],
  });
  f.chamferBox('belly_baffle', 'burntRust', 0.46, 0.22, 0.1, 0.014, { p: [0, 1.07, 0.24], r: [0.06, 0, 0] });

  // Vented Chest Furnace Slit (+Z): armored furnace frame, glowing amber grate, vertical iron louver bars
  f.chamferBox('furnace_frame', 'scarredSteel', 0.42, 0.32, 0.1, 0.014, {
    p: [0, 1.37, 0.26],
    r: [0.12, 0, 0],
  });
  f.box('furnace_recess', 'voidSoot', 0.32, 0.2, 0.04, {
    p: [0, 1.37, 0.296],
    r: [0.12, 0, 0],
  });
  f.box('furnace_slit_glow', 'emAmber', 0.28, 0.12, 0.024, {
    p: [0, 1.37, 0.308],
    r: [0.12, 0, 0],
  });
  // 4 vertical cast-iron furnace vent bars over the ember slit
  for (let i = 0; i < 4; i++) {
    const bx = -0.105 + i * 0.07;
    f.box('furnace_grate_bars', 'oxidizedIron', 0.022, 0.22, 0.036, {
      p: [bx, 1.37, 0.318],
      r: [0.12, 0, 0],
    });
  }
  // Upper boiler pressure manifold & gauge
  f.tube(
    'chest_manifold',
    'corrodedCopper',
    [
      [-0.24, 1.54, 0.24],
      [0, 1.59, 0.28],
      [0.24, 1.54, 0.24],
    ],
    0.02,
    8,
    5,
  );

  // Dorsal Boiler Furnace Backpack & Twin Smokestack Chimneys (-Z)
  f.chamferBox('dorsal_boiler', 'burntRust', 0.48, 0.48, 0.24, 0.02, {
    p: [0, 1.36, -0.26],
    r: [0.1, 0, 0],
  });
  for (const s of [-1, 1]) {
    f.cyl('smokestacks', 'oxidizedIron', 0.068, 0.082, 0.44, 8, {
      p: [s * 0.17, 1.72, -0.28],
      r: [-0.18, 0, -s * 0.08],
    });
    f.cyl('smokestack_caps', 'scarredSteel', 0.088, 0.072, 0.06, 8, {
      p: [s * 0.19, 1.94, -0.32],
      r: [-0.18, 0, -s * 0.08],
    });
  }

  // Wide Riveted Shoulder Pauldrons (layered heavy boiler plates + prominent rim rivets)
  for (const s of [-1, 1]) {
    const px = s * 0.48;
    const py = 1.56;
    const pz = 0.03;
    f.chamferBox('pauldron_main', 'burntRust', 0.34, 0.24, 0.4, 0.022, {
      p: [px, py, pz],
      r: [0.1, 0, -s * 0.28],
    });
    f.chamferBox('pauldron_trim', 'oxidizedIron', 0.36, 0.09, 0.42, 0.014, {
      p: [px + s * 0.03, py - 0.08, pz],
      r: [0.1, 0, -s * 0.34],
    });
    f.box('pauldron_crest_strap', 'scarredSteel', 0.3, 0.045, 0.08, {
      p: [px - s * 0.02, py + 0.11, pz],
      r: [0.1, 0, -s * 0.28],
    });
    // Prominent rivets along front, top, and rear edges of pauldron
    for (let r = -1; r <= 1; r++) {
      f.cyl('pauldron_rivets', 'scarredSteel', 0.018, 0.018, 0.024, 6, {
        p: [px + s * 0.14, py + 0.02, pz + r * 0.13],
        r: [0, 0, Math.PI / 2 - s * 0.28],
      });
      f.cyl('pauldron_rivets', 'tarnishedTitanium', 0.018, 0.018, 0.024, 6, {
        p: [px + r * 0.09, py + 0.12, pz + 0.16],
        r: [0.1, 0, -s * 0.28],
      });
    }
  }

  // Sunken Boiler Collar & Narrow Visor Helmet (+Z)
  f.cyl('neck_gorget', 'scarredSteel', 0.18, 0.21, 0.1, 10, { p: [0, 1.65, 0.07] });
  f.chamferBox('warden_helmet', 'oxidizedIron', 0.24, 0.22, 0.24, 0.02, { p: [0, 1.77, 0.09] });
  f.box('helmet_brow', 'scarredSteel', 0.26, 0.06, 0.14, { p: [0, 1.83, 0.16], r: [0.16, 0, 0] });
  f.box('helmet_visor_recess', 'darkGlass', 0.18, 0.036, 0.03, { p: [0, 1.77, 0.205] });
  f.box('helmet_optic_slit', 'emCrimson', 0.15, 0.018, 0.02, { p: [0, 1.77, 0.218] });

  // Heavy Piston Arms & Bolted Hydraulic Ram Gauntlets
  for (const s of [-1, 1]) {
    f.cyl('upper_arms', 'oxidizedIron', 0.095, 0.088, 0.34, 8, {
      p: [s * 0.5, 1.28, 0.04],
      r: [0.14, 0, s * 0.12],
    });
    f.chamferBox('forearm_rams', 'scarredSteel', 0.2, 0.34, 0.22, 0.018, {
      p: [s * 0.53, 0.94, 0.16],
      r: [-0.42, 0, s * 0.04],
    });
    f.cyl('arm_pistons', 'corrodedCopper', 0.034, 0.034, 0.26, 6, {
      p: [s * 0.62, 1.04, 0.08],
      r: [-0.24, 0, s * 0.08],
    });
    f.chamferBox('fist_plates', 'burntRust', 0.17, 0.16, 0.18, 0.014, {
      p: [s * 0.54, 0.74, 0.26],
      r: [-0.42, 0, 0],
    });
  }

  return f;
}

// ---------------------------------------------------------------------------
// 4. grit_b3_wire_swarm — Knotted rusted wire-frame struts & tiny optical nodes over dark iron core
// ---------------------------------------------------------------------------
function buildGritB3WireSwarm() {
  const f = new GritBatch3Forge('grit_b3_wire_swarm');

  // Grounded Dark Iron Core (heavy brutalist ballast anchor at y = 0..0.44)
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const cx = Math.cos(ang) * 0.25;
    const cz = Math.sin(ang) * 0.25;
    f.chamferBox('core_feet', 'oxidizedIron', 0.11, 0.08, 0.16, 0.01, {
      p: [cx, 0.04, cz],
      r: [0, -ang + Math.PI / 2, 0],
    });
    f.strut(
      'core_anchor_struts',
      'scarredSteel',
      [cx * 0.85, 0.06, cz * 0.85],
      [cx * 0.48, 0.28, cz * 0.48],
      0.02,
      5,
    );
  }
  f.cyl('iron_core_base', 'charredObsidian', 0.22, 0.26, 0.14, 8, { p: [0, 0.16, 0] });
  f.icosahedron('iron_core_body', 'charredObsidian', 0.22, 1, { p: [0, 0.28, 0], s: [1.05, 0.78, 1.05] });
  f.torus('iron_core_collar', 'oxidizedIron', 0.21, 0.024, 5, 12, {
    p: [0, 0.34, 0],
    r: [Math.PI / 2, 0, 0],
  });
  f.cyl('core_emitter_cup', 'corrodedCopper', 0.11, 0.15, 0.07, 8, { p: [0, 0.41, 0] });
  f.box('core_pilot_ring', 'emAmber', 0.1, 0.022, 0.1, { p: [0, 0.445, 0] });

  // Hovering Knotted Cluster of Rusted Wire-Frame Struts (y = 0.62..1.58, clear air gap above iron core)
  const centerY = 1.08;
  const ringNodes = [
    [-0.36, centerY + 0.06, 0.28],
    [0.34, centerY + 0.12, 0.24],
    [0.42, centerY - 0.14, -0.18],
    [0.14, centerY + 0.42, -0.14],
    [-0.28, centerY + 0.38, -0.22],
    [-0.4, centerY - 0.18, -0.12],
    [-0.12, centerY - 0.42, 0.22],
    [0.24, centerY - 0.38, 0.18],
    [0.02, centerY + 0.18, 0.42],
    [-0.18, centerY + 0.02, -0.4],
    [0.22, centerY + 0.22, 0.32],
    [-0.24, centerY - 0.24, -0.34],
    [0.04, centerY + 0.48, 0.1],
    [0.0, centerY - 0.44, -0.06],
  ];

  // Cross-knotted rusted wire-frame struts spanning irregular chords across the cluster
  const edges = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 0],
    [0, 8],
    [1, 8],
    [8, 10],
    [10, 12],
    [12, 4],
    [4, 9],
    [9, 11],
    [11, 5],
    [5, 13],
    [13, 7],
    [7, 2],
    [2, 9],
    [3, 10],
    [10, 1],
    [6, 8],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
    [8, 13],
    [9, 12],
    [11, 13],
    [0, 12],
    [1, 11],
  ];
  for (let i = 0; i < edges.length; i++) {
    const [aIdx, bIdx] = edges[i];
    const mat = i % 3 === 0 ? 'scarredSteel' : i % 3 === 1 ? 'burntRust' : 'oxidizedIron';
    const radius = i % 4 === 0 ? 0.015 : 0.011;
    f.strut('wire_frame_struts', mat, ringNodes[aIdx], ringNodes[bIdx], radius, 4);
  }

  // Swept bent rusted wire-loops wrapping the knot
  const wireArcs = [
    {
      mat: 'burntRust',
      pts: [
        [-0.38, centerY - 0.12, 0.24],
        [-0.18, centerY + 0.36, 0.32],
        [0.32, centerY + 0.26, -0.08],
        [0.24, centerY - 0.3, -0.28],
      ],
    },
    {
      mat: 'scarredSteel',
      pts: [
        [0.38, centerY - 0.08, 0.22],
        [0.14, centerY - 0.38, 0.08],
        [-0.32, centerY - 0.22, -0.24],
        [-0.22, centerY + 0.34, 0.06],
      ],
    },
    {
      mat: 'corrodedCopper',
      pts: [
        [-0.08, centerY + 0.44, 0.14],
        [0.36, centerY + 0.04, 0.24],
        [0.06, centerY - 0.42, -0.14],
        [-0.36, centerY + 0.04, -0.16],
      ],
    },
  ];
  for (const arc of wireArcs) {
    f.tube('wire_knot_loops', arc.mat, arc.pts, 0.012, 10, 4, true);
  }

  // Inner hovering jagged iron gyro-ring inside the wire knot
  f.torus('inner_knot_ring', 'oxidizedIron', 0.17, 0.022, 5, 10, {
    p: [0, centerY, 0.02],
    r: [0.55, 0.35, 0.2],
  });

  // Tiny Optical Nodes embedded across the wire cluster (with forward +Z bias on main cluster)
  const opticNodes = [
    { p: [0.02, centerY + 0.18, 0.43], s: 1.35 },
    { p: [-0.22, centerY + 0.08, 0.34], s: 1.05 },
    { p: [0.24, centerY + 0.2, 0.32], s: 1.05 },
    { p: [-0.36, centerY + 0.06, 0.28], s: 0.9 },
    { p: [0.34, centerY + 0.12, 0.24], s: 0.9 },
    { p: [-0.12, centerY - 0.42, 0.22], s: 0.85 },
    { p: [0.24, centerY - 0.38, 0.18], s: 0.85 },
    { p: [0.04, centerY + 0.48, 0.1], s: 0.95 },
    { p: [-0.28, centerY + 0.38, -0.22], s: 0.85 },
    { p: [0.42, centerY - 0.14, -0.18], s: 0.85 },
    { p: [-0.4, centerY - 0.18, -0.12], s: 0.85 },
    { p: [-0.18, centerY + 0.02, -0.4], s: 0.8 },
  ];
  for (const node of opticNodes) {
    const [nx, ny, nz] = node.p;
    f.icosahedron('optical_node_housings', 'oxidizedIron', 0.046 * node.s, 0, { p: node.p });
    f.box('optical_node_rims', 'darkGlass', 0.056 * node.s, 0.03 * node.s, 0.04 * node.s, {
      p: [nx, ny, nz + 0.028 * node.s],
    });
    f.icosahedron('optical_nodes', 'emCrimson', 0.026 * node.s, 0, {
      p: [nx, ny, nz + 0.042 * node.s],
    });
  }

  return f;
}

// ---------------------------------------------------------------------------
// Catalog & Export Pipeline (2-Material PBR Atlas -> Meshopt -> Validate + Lint)
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'grit_b3_rivet_hound', build: buildGritB3RivetHound },
  { id: 'grit_b3_ash_stalker', build: buildGritB3AshStalker },
  { id: 'grit_b3_furnace_warden', build: buildGritB3FurnaceWarden },
  { id: 'grit_b3_wire_swarm', build: buildGritB3WireSwarm },
];

async function main() {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-enemies-grit-b3-'));

  try {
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
        maxTris: MAX_TRIS,
        roughnessFactor: 1.0,
        metallicFactor: 1.0,
      });
      results.push({
        id: entry.id,
        file: path.relative(ROOT, outPath),
        tris: res.tris,
        materials: res.materials,
        kb: res.kb,
        minY: res.minY,
        valid: res.valid,
      });
      console.log(
        `[forge-enemies-grit-b3] ${entry.id}.glb | ${res.tris}/${MAX_TRIS} tris | ${res.materials} mats | ${res.kb} KB | minY=${res.minY} | valid=${res.valid}`,
      );
    }

    console.log('\nSummary:');
    console.table(results);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

await main();
