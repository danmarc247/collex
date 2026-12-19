#!/usr/bin/env node
/**
 * Deterministic Gritty Brutalist / Biomechanical Enemy GLB Forge (Batch 2: Collex-2hx).
 *
 * Generates 4 validated, Meshopt-compressed enemy GLBs under public/assets/enemies/:
 *  - grit_b2_welder_husk.glb     (hunched arc-welder automaton, battered iron hood, gas tank backpack, slag torso)
 *  - grit_b2_boiler_drone.glb    (floating riveted cast-iron pressure-vessel drone, rusted vents, crimson slit)
 *  - grit_b2_iron_leech.glb      (low-profile segmented corroded-steel crawler swarm unit, hydraulic pincers)
 *  - grit_b2_cinder_sentinel.glb (tall gaunt concrete-and-rebar stalker, matte charcoal shroud, hooded sensor)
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

class GritBatch2Forge {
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

  lathe(part, mat, pts, seg = 14, xform) {
    const vecs = pts.map(([x, y]) => new THREE.Vector2(x, y));
    return this.add(part, mat, new THREE.LatheGeometry(vecs, seg), xform);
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
// 1. grit_b2_welder_husk — Hunched arc-welder automaton, iron hood, gas backpack
// ---------------------------------------------------------------------------
function buildGritB2WelderHusk() {
  const f = new GritBatch2Forge('grit_b2_welder_husk');

  // Heavy industrial boots & hydraulic shins (y = 0, slight forward-braced stance)
  for (const s of [-1, 1]) {
    const fx = s * 0.2;
    const fz = s > 0 ? 0.08 : -0.06;
    f.chamferBox('work_boots', 'oxidizedIron', 0.16, 0.1, 0.27, 0.014, { p: [fx, 0.06, fz + 0.03] });
    f.box('boot_soles', 'rubberGrime', 0.17, 0.03, 0.28, { p: [fx, 0.015, fz + 0.03] });
    f.box('toe_caps', 'scarredSteel', 0.165, 0.065, 0.09, { p: [fx, 0.055, fz + 0.13] });

    const ankle = [fx, 0.11, fz];
    const knee = [fx * 1.04, 0.48, fz + 0.1];
    const hip = [s * 0.16, 0.86, -0.04];

    f.chamferBox('shin_guards', 'wetConcrete', 0.13, 0.34, 0.14, 0.012, {
      p: [fx, 0.3, fz + 0.05],
      r: [0.22, 0, 0],
    });
    f.strut(
      'shin_pistons',
      'scarredSteel',
      [fx - s * 0.04, 0.12, fz - 0.05],
      [knee[0] - s * 0.04, 0.46, knee[2] - 0.05],
      0.02,
      6,
    );
    f.cyl('knee_drums', 'burntRust', 0.068, 0.068, 0.14, 8, { p: knee, r: [0, 0, Math.PI / 2] });

    f.chamferBox('thigh_armor', 'oxidizedIron', 0.15, 0.34, 0.17, 0.015, {
      p: [(knee[0] + hip[0]) * 0.5, 0.68, (knee[2] + hip[2]) * 0.5],
      r: [-0.32, 0, 0],
    });
    f.tube(
      'leg_hoses',
      'rubberGrime',
      [
        [hip[0] + s * 0.06, 0.84, hip[2] - 0.05],
        [knee[0] + s * 0.08, 0.48, knee[2] - 0.04],
        [ankle[0] + s * 0.05, 0.16, ankle[2] - 0.04],
      ],
      0.016,
      8,
      4,
    );
  }

  // Pelvis & ribbed waist bellows
  f.chamferBox('pelvis_chassis', 'oxidizedIron', 0.4, 0.16, 0.28, 0.018, { p: [0, 0.9, -0.04] });
  f.cyl('waist_bellows', 'rubberGrime', 0.14, 0.16, 0.16, 8, { p: [0, 1.02, -0.02], r: [0.22, 0, 0] });

  // Hunched slag-scarred torso (pitched forward +Z)
  f.chamferBox('torso_core', 'oxidizedIron', 0.48, 0.44, 0.36, 0.022, {
    p: [0, 1.24, 0.05],
    r: [0.34, 0, 0],
  });
  // Bolted asymmetric chest armor + slag-scarred furnace seam
  f.chamferBox('chest_plate_left', 'scarredSteel', 0.23, 0.32, 0.1, 0.014, {
    p: [-0.12, 1.28, 0.22],
    r: [0.34, 0.1, -0.05],
  });
  f.chamferBox('chest_plate_right', 'burntRust', 0.24, 0.28, 0.09, 0.014, {
    p: [0.13, 1.23, 0.21],
    r: [0.36, -0.12, 0.08],
  });
  // Diagonal slag scar & glowing ember seam across chest
  f.box('slag_scar_ridge', 'corrodedCopper', 0.26, 0.045, 0.05, {
    p: [0.06, 1.24, 0.25],
    r: [0.34, 0, -0.48],
  });
  f.box('slag_scar_ember', 'emAmber', 0.18, 0.018, 0.026, {
    p: [0.06, 1.24, 0.27],
    r: [0.34, 0, -0.48],
  });

  // Heavy hunched shoulder pauldrons
  f.chamferBox('pauldron_left', 'oxidizedIron', 0.24, 0.18, 0.28, 0.016, {
    p: [-0.31, 1.44, 0.08],
    r: [0.24, 0.1, 0.24],
  });
  f.chamferBox('pauldron_right', 'burntRust', 0.26, 0.2, 0.3, 0.016, {
    p: [0.31, 1.45, 0.1],
    r: [0.26, -0.1, -0.22],
  });
  f.box('pauldron_weld_strip', 'scarredSteel', 0.22, 0.036, 0.24, {
    p: [0.32, 1.54, 0.11],
    r: [0.26, -0.1, -0.22],
  });

  // Pressurized Gas Tank Backpack (-Z, tilted forward with torso hunch)
  f.chamferBox('backpack_frame', 'scarredSteel', 0.42, 0.36, 0.1, 0.01, {
    p: [0, 1.28, -0.15],
    r: [0.34, 0, 0],
  });
  const tankSpecs = [
    { x: -0.12, y: 1.33, z: -0.26, r: 0.095, h: 0.4, mat: 'corrodedOchre', collar: 'corrodedCopper' },
    { x: 0.12, y: 1.29, z: -0.24, r: 0.105, h: 0.36, mat: 'burntRust', collar: 'oxidizedIron' },
  ];
  for (const tk of tankSpecs) {
    f.cyl('gas_tanks', tk.mat, tk.r, tk.r, tk.h, 10, { p: [tk.x, tk.y, tk.z], r: [0.34, 0, 0] });
    f.icosahedron('tank_domes', tk.mat, tk.r * 0.96, 1, {
      p: [tk.x, tk.y + Math.cos(0.34) * tk.h * 0.5, tk.z + Math.sin(0.34) * tk.h * 0.5],
      s: [1, 0.65, 1],
      r: [0.34, 0, 0],
    });
    f.cyl('tank_collars', tk.collar, tk.r * 0.42, tk.r * 0.42, 0.07, 8, {
      p: [tk.x, tk.y + Math.cos(0.34) * (tk.h * 0.5 + 0.06), tk.z + Math.sin(0.34) * (tk.h * 0.5 + 0.06)],
      r: [0.34, 0, 0],
    });
    f.torus('tank_straps', 'scarredSteel', tk.r + 0.008, 0.012, 5, 12, {
      p: [tk.x, tk.y, tk.z],
      r: [Math.PI / 2 + 0.34, 0, 0],
    });
  }
  // Copper manifold pipe & shoulder regulator hoses
  f.strut('tank_manifold', 'corrodedCopper', [-0.12, 1.54, -0.18], [0.12, 1.49, -0.16], 0.018, 6);
  f.cyl('pressure_gauge', 'tarnishedTitanium', 0.045, 0.045, 0.03, 8, {
    p: [0.12, 1.52, -0.13],
    r: [0.34, 0, 0],
  });
  f.tube(
    'regulator_hoses',
    'rubberGrime',
    [
      [-0.12, 1.55, -0.17],
      [-0.22, 1.62, -0.02],
      [-0.18, 1.44, 0.16],
      [-0.08, 1.28, 0.22],
    ],
    0.018,
    9,
    5,
  );
  f.tube(
    'regulator_hoses',
    'rubberGrime',
    [
      [0.12, 1.5, -0.15],
      [0.34, 1.58, 0.02],
      [0.42, 1.24, 0.12],
      [0.38, 0.96, 0.28],
    ],
    0.02,
    10,
    5,
  );

  // Battered Iron Welding Hood (+Z, low hunched forward)
  const hx = 0;
  const hy = 1.48;
  const hz = 0.26;
  f.chamferBox('hood_cowl', 'oxidizedIron', 0.24, 0.26, 0.26, 0.02, {
    p: [hx, hy, hz],
    r: [0.18, 0, 0],
  });
  // Angled battered welding visor shield plate + brow ridge
  f.extrude(
    'hood_visor_shield',
    'scarredSteel',
    [
      [-0.13, -0.13],
      [0.13, -0.13],
      [0.15, 0.04],
      [0.1, 0.15],
      [-0.1, 0.15],
      [-0.15, 0.04],
    ],
    0.06,
    0.008,
    { p: [hx, hy - 0.01, hz + 0.12], r: [0.16, 0, 0] },
  );
  f.box('hood_brow_guard', 'burntRust', 0.28, 0.055, 0.14, {
    p: [hx, hy + 0.09, hz + 0.09],
    r: [0.22, 0, 0],
  });
  // Recessed dark visor slot + arterial crimson slit optic
  f.box('hood_visor_recess', 'darkGlass', 0.2, 0.046, 0.03, {
    p: [hx, hy + 0.02, hz + 0.142],
    r: [0.16, 0, 0],
  });
  f.box('hood_optic_slit', 'emCrimson', 0.16, 0.022, 0.02, {
    p: [hx, hy + 0.02, hz + 0.156],
    r: [0.16, 0, 0],
  });

  // Left Arm: heavy industrial clamp claw
  f.cyl('arm_left_upper', 'oxidizedIron', 0.075, 0.068, 0.34, 8, {
    p: [-0.34, 1.24, 0.12],
    r: [0.18, 0, 0.16],
  });
  f.chamferBox('arm_left_forearm', 'scarredSteel', 0.13, 0.32, 0.14, 0.014, {
    p: [-0.36, 0.94, 0.24],
    r: [-0.46, 0, 0.06],
  });
  for (const j of [-1, 1]) {
    f.box('clamp_jaws', 'oxidizedIron', 0.036, 0.15, 0.07, {
      p: [-0.37 + j * 0.04, 0.75, 0.34],
      r: [-0.5, 0, -j * 0.14],
    });
  }

  // Right Arm: heavy industrial arc-welder lance & nozzle
  f.cyl('arm_right_upper', 'oxidizedIron', 0.08, 0.072, 0.34, 8, {
    p: [0.35, 1.25, 0.13],
    r: [0.16, 0, -0.14],
  });
  f.chamferBox('welder_housing', 'scarredSteel', 0.16, 0.3, 0.2, 0.016, {
    p: [0.38, 0.96, 0.26],
    r: [-0.62, 0, -0.04],
  });
  f.cyl('welder_barrel', 'corrodedCopper', 0.052, 0.062, 0.28, 8, {
    p: [0.38, 0.84, 0.44],
    r: [1.05, 0, 0],
  });
  f.cyl('welder_nozzle', 'tarnishedTitanium', 0.024, 0.045, 0.14, 8, {
    p: [0.38, 0.73, 0.62],
    r: [1.05, 0, 0],
  });
  f.box('welder_pilot_tip', 'emAmber', 0.024, 0.024, 0.04, {
    p: [0.38, 0.69, 0.69],
    r: [1.05, 0, 0],
  });

  return f;
}

// ---------------------------------------------------------------------------
// 2. grit_b2_boiler_drone — Floating riveted cast-iron pressure-vessel drone
// ---------------------------------------------------------------------------
function buildGritB2BoilerDrone() {
  const f = new GritBatch2Forge('grit_b2_boiler_drone');

  const bodyY = 1.06;

  // Main riveted cast-iron pressure-vessel drum (horizontal along Z, pitched slightly nose-down)
  const vesselPts = [
    [0.01, -0.36],
    [0.2, -0.34],
    [0.31, -0.25],
    [0.34, -0.1],
    [0.34, 0.14],
    [0.3, 0.28],
    [0.18, 0.36],
    [0.01, 0.38],
  ];
  f.lathe('boiler_drum', 'oxidizedIron', vesselPts, 14, {
    p: [0, bodyY, 0],
    r: [Math.PI / 2 + 0.1, 0, 0],
  });

  // Twin heavy welded steel flange bands + perimeter rivets
  for (const bandZ of [-0.15, 0.15]) {
    f.torus('flange_bands', 'scarredSteel', 0.345, 0.024, 6, 14, {
      p: [0, bodyY - Math.sin(0.1) * bandZ, bandZ],
      r: [0.1, 0, 0],
    });
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI * 2) / 10;
      const rx = Math.cos(ang) * 0.362;
      const ry = Math.sin(ang) * 0.362;
      f.box('boiler_rivets', 'burntRust', 0.028, 0.028, 0.028, {
        p: [rx, bodyY - Math.sin(0.1) * bandZ + ry, bandZ],
        r: [0.1, 0, ang],
      });
    }
  }

  // Asymmetric bolted side hull armor fins + rusted intake cowls
  for (const s of [-1, 1]) {
    f.chamferBox('side_baffles', 'burntRust', 0.1, 0.24, 0.42, 0.014, {
      p: [s * 0.35, bodyY + 0.02, -0.02],
      r: [0.1, 0, -s * 0.18],
    });
    f.box('side_vent_slats', 'emAmber', 0.025, 0.12, 0.18, {
      p: [s * 0.4, bodyY + 0.01, -0.06],
      r: [0.1, 0, -s * 0.18],
    });
  }

  // Front armored brow cowling + dim arterial-crimson slit optic (+Z)
  f.chamferBox('visor_cowl', 'oxidizedIron', 0.38, 0.17, 0.2, 0.016, {
    p: [0, bodyY - 0.02, 0.34],
    r: [0.14, 0, 0],
  });
  f.box('visor_brow_lip', 'scarredSteel', 0.4, 0.05, 0.14, {
    p: [0, bodyY + 0.05, 0.38],
    r: [0.18, 0, 0],
  });
  f.box('visor_recess', 'darkGlass', 0.3, 0.058, 0.04, {
    p: [0, bodyY - 0.02, 0.43],
    r: [0.14, 0, 0],
  });
  f.box('optic_slit', 'emCrimson', 0.24, 0.026, 0.024, {
    p: [0, bodyY - 0.02, 0.448],
    r: [0.14, 0, 0],
  });

  // Top pressure-relief dome, gauge & copper steam manifold
  f.cyl('relief_dome', 'scarredSteel', 0.1, 0.13, 0.12, 10, { p: [0, bodyY + 0.35, 0.02] });
  f.cyl('relief_cap', 'corrodedCopper', 0.075, 0.085, 0.06, 8, { p: [0, bodyY + 0.43, 0.02] });
  f.tube(
    'steam_manifold',
    'corrodedCopper',
    [
      [-0.08, bodyY + 0.36, 0.02],
      [-0.22, bodyY + 0.38, -0.14],
      [-0.14, bodyY + 0.24, -0.3],
    ],
    0.022,
    8,
    5,
  );
  f.cyl('boiler_gauge', 'tarnishedTitanium', 0.052, 0.052, 0.032, 8, {
    p: [0.18, bodyY + 0.3, 0.12],
    r: [0.4, -0.4, 0],
  });

  // 4 Rusted Exhaust Vent Stacks sweeping up & aft (-Z)
  const exhausts = [
    { x: -0.18, y: bodyY + 0.32, z: -0.18, rx: -0.58, rz: 0.22, h: 0.32 },
    { x: 0.18, y: bodyY + 0.32, z: -0.18, rx: -0.58, rz: -0.22, h: 0.32 },
    { x: -0.24, y: bodyY + 0.18, z: -0.28, rx: -0.82, rz: 0.32, h: 0.26 },
    { x: 0.24, y: bodyY + 0.18, z: -0.28, rx: -0.82, rz: -0.32, h: 0.26 },
  ];
  for (const ex of exhausts) {
    f.cyl('exhaust_pipes', 'burntRust', 0.055, 0.045, ex.h, 8, {
      p: [ex.x, ex.y, ex.z],
      r: [ex.rx, 0, ex.rz],
    });
    f.cyl('exhaust_cowls', 'oxidizedIron', 0.072, 0.058, 0.07, 8, {
      p: [
        ex.x - Math.sin(ex.rz) * (ex.h * 0.45),
        ex.y + Math.cos(ex.rx) * (ex.h * 0.45),
        ex.z + Math.sin(ex.rx) * (ex.h * 0.45),
      ],
      r: [ex.rx, 0, ex.rz],
    });
  }
  // Rear boiler furnace vent grille
  f.chamferBox('rear_vent_housing', 'scarredSteel', 0.28, 0.2, 0.1, 0.012, {
    p: [0, bodyY - 0.02, -0.35],
    r: [0.1, 0, 0],
  });
  f.box('rear_furnace_ember', 'emAmber', 0.18, 0.08, 0.025, {
    p: [0, bodyY - 0.02, -0.395],
    r: [0.1, 0, 0],
  });

  // Ventral thruster bell & dangling severed conduit cables grounding at y = 0
  f.cyl('ventral_thruster', 'oxidizedIron', 0.18, 0.24, 0.14, 10, { p: [0, bodyY - 0.34, -0.02] });
  f.box('ventral_ember', 'emAmber', 0.16, 0.03, 0.16, { p: [0, bodyY - 0.38, -0.02] });

  const cables = [
    {
      pts: [
        [-0.14, bodyY - 0.34, 0.06],
        [-0.2, 0.46, 0.1],
        [-0.12, 0.2, 0.02],
        [-0.16, 0.01, 0.05],
      ],
      r: 0.017,
      mat: 'rubberGrime',
    },
    {
      pts: [
        [0.14, bodyY - 0.34, 0.04],
        [0.2, 0.48, -0.02],
        [0.12, 0.22, 0.08],
        [0.16, 0.01, 0.03],
      ],
      r: 0.016,
      mat: 'rubberGrime',
    },
    {
      pts: [
        [0.02, bodyY - 0.35, -0.14],
        [-0.04, 0.44, -0.18],
        [0.05, 0.18, -0.12],
        [0.01, 0.01, -0.16],
      ],
      r: 0.014,
      mat: 'scarredSteel',
    },
    {
      pts: [
        [-0.08, bodyY - 0.32, -0.08],
        [-0.12, 0.5, -0.05],
        [-0.06, 0.28, -0.12],
      ],
      r: 0.013,
      mat: 'burntRust',
    },
  ];
  for (const cb of cables) {
    f.tube('dangling_cables', cb.mat, cb.pts, cb.r, 8, 4);
  }

  return f;
}

// ---------------------------------------------------------------------------
// 3. grit_b2_iron_leech — Low-profile segmented corroded-steel crawler + pincers
// ---------------------------------------------------------------------------
function buildGritB2IronLeech() {
  const f = new GritBatch2Forge('grit_b2_iron_leech');

  // 4 overlapping corroded-steel dorsal armor segments tapering toward rear (-Z)
  const segments = [
    { w: 0.44, h: 0.12, d: 0.24, y: 0.26, z: 0.2, rx: 0.14, mat: 'scarredSteel', rib: 'burntRust' },
    { w: 0.48, h: 0.13, d: 0.24, y: 0.29, z: 0.0, rx: 0.06, mat: 'burntRust', rib: 'oxidizedIron' },
    { w: 0.4, h: 0.11, d: 0.22, y: 0.27, z: -0.19, rx: -0.1, mat: 'scarredSteel', rib: 'burntRust' },
    { w: 0.28, h: 0.09, d: 0.2, y: 0.23, z: -0.36, rx: -0.22, mat: 'oxidizedIron', rib: 'burntRust' },
  ];
  for (const seg of segments) {
    f.chamferBox('body_segments', seg.mat, seg.w, seg.h, seg.d, 0.014, {
      p: [0, seg.y, seg.z],
      r: [seg.rx, 0, 0],
    });
    f.box('spine_ribs', seg.rib, seg.w * 0.72, 0.035, 0.032, {
      p: [0, seg.y + seg.h * 0.52, seg.z],
      r: [seg.rx, 0, 0],
    });
  }
  // Low under-chassis & rear exhaust stinger
  f.chamferBox('under_chassis', 'oxidizedIron', 0.34, 0.1, 0.64, 0.014, { p: [0, 0.19, -0.06] });
  f.cone('tail_stinger', 'burntRust', 0.055, 0.18, 6, { p: [0, 0.2, -0.5], r: [-Math.PI / 2 - 0.15, 0, 0] });

  // Front prow & dim arterial-crimson slit optic (+Z)
  f.chamferBox('prow_housing', 'oxidizedIron', 0.3, 0.11, 0.14, 0.012, { p: [0, 0.23, 0.33] });
  f.box('prow_visor_recess', 'darkGlass', 0.22, 0.038, 0.03, { p: [0, 0.23, 0.39] });
  f.box('prow_optic_slit', 'emCrimson', 0.17, 0.02, 0.02, { p: [0, 0.23, 0.404] });

  // Jagged Hydraulic Pincers (+Z front)
  for (const s of [-1, 1]) {
    // Pincer pivot drum & external copper hydraulic actuator cylinder
    f.cyl('pincer_pivots', 'burntRust', 0.056, 0.056, 0.095, 8, { p: [s * 0.19, 0.2, 0.3] });
    f.cyl('hydraulic_barrels', 'corrodedCopper', 0.032, 0.032, 0.18, 7, {
      p: [s * 0.27, 0.23, 0.18],
      r: [Math.PI / 2 - 0.08, 0, -s * 0.22],
    });
    f.strut('hydraulic_rods', 'scarredSteel', [s * 0.25, 0.22, 0.26], [s * 0.24, 0.21, 0.42], 0.013, 5);
    f.tube(
      'pincer_hoses',
      'rubberGrime',
      [
        [s * 0.18, 0.29, 0.08],
        [s * 0.3, 0.28, 0.14],
        [s * 0.26, 0.24, 0.26],
      ],
      0.015,
      7,
      4,
    );

    // Jagged serrated steel pincer jaw
    f.extrude(
      'hydraulic_pincers',
      'scarredSteel',
      [
        [0, -0.04],
        [0.08, -0.02],
        [0.11, 0.16],
        [0.04, 0.36],
        [-0.08, 0.44],
        [-0.03, 0.35],
        [-0.07, 0.28],
        [-0.01, 0.23],
        [-0.06, 0.16],
        [0.01, 0.1],
        [-0.02, 0.03],
      ],
      0.046,
      0.005,
      { p: [s * 0.2, 0.2, 0.32], r: [Math.PI / 2, 0, -s * 0.22], s: [s, 1, 1] },
    );
  }

  // 6 Splayed Corroded-Steel Crawler Legs (grounded at y = 0)
  const legPairs = [
    { x0: 0.18, z0: 0.18, kx: 0.4, ky: 0.28, kz: 0.28, fx: 0.46, fz: 0.34 },
    { x0: 0.2, z0: 0.0, kx: 0.44, ky: 0.28, kz: -0.02, fx: 0.5, fz: -0.04 },
    { x0: 0.17, z0: -0.2, kx: 0.38, ky: 0.25, kz: -0.34, fx: 0.44, fz: -0.44 },
  ];
  for (const s of [-1, 1]) {
    for (const lg of legPairs) {
      const hip = [s * lg.x0, 0.2, lg.z0];
      const knee = [s * lg.kx, lg.ky, lg.kz];
      const foot = [s * lg.fx, 0.02, lg.fz];
      f.strut('crawler_femurs', 'scarredSteel', hip, knee, 0.022, 5);
      f.icosahedron('crawler_joints', 'burntRust', 0.038, 0, { p: knee });
      f.strut('crawler_tibias', 'oxidizedIron', knee, foot, 0.019, 5);
      f.cone('crawler_spikes', 'scarredSteel', 0.026, 0.06, 5, {
        p: [foot[0], 0.03, foot[2]],
        r: [Math.PI, 0, 0],
      });
    }
  }

  return f;
}

// ---------------------------------------------------------------------------
// 4. grit_b2_cinder_sentinel — Tall gaunt concrete-and-rebar stalker + shroud
// ---------------------------------------------------------------------------
function buildGritB2CinderSentinel() {
  const f = new GritBatch2Forge('grit_b2_cinder_sentinel');

  // Tall gaunt concrete & exposed rebar legs (minY = 0, total height ~2.12m)
  for (const s of [-1, 1]) {
    const fx = s * 0.19;
    const fz = s > 0 ? 0.06 : -0.05;
    f.chamferBox('concrete_feet', 'wetConcrete', 0.13, 0.075, 0.24, 0.01, { p: [fx, 0.038, fz + 0.04] });
    f.cone('heel_spurs', 'scarredSteel', 0.02, 0.12, 5, { p: [fx, 0.08, fz - 0.1], r: [-1.15, 0, 0] });

    const ankle = [fx, 0.08, fz];
    const knee = [fx * 1.04, 0.64, fz + 0.06];
    const hip = [s * 0.14, 1.14, -0.02];

    // Inner concrete shin beam + flanking exposed rebar rods
    f.chamferBox('shin_concrete', 'weatheredConcrete', 0.08, 0.52, 0.09, 0.008, {
      p: [fx, 0.36, fz + 0.03],
      r: [0.1, 0, 0],
    });
    for (const rx of [-0.052, 0.052]) {
      f.strut(
        'leg_rebar',
        'scarredSteel',
        [ankle[0] + rx, ankle[1], ankle[2]],
        [knee[0] + rx, knee[1], knee[2]],
        0.013,
        5,
      );
      f.strut(
        'leg_rebar',
        'scarredSteel',
        [knee[0] + rx, knee[1], knee[2]],
        [hip[0] + rx, hip[1], hip[2]],
        0.015,
        5,
      );
    }
    f.cyl('knee_clamps', 'oxidizedIron', 0.052, 0.052, 0.14, 7, { p: knee, r: [0, 0, Math.PI / 2] });
    f.chamferBox('thigh_concrete', 'weatheredConcrete', 0.1, 0.44, 0.12, 0.01, {
      p: [(knee[0] + hip[0]) * 0.5, 0.89, (knee[2] + hip[2]) * 0.5],
      r: [-0.14, 0, 0],
    });
  }

  // Narrow concrete pelvis & gaunt concrete-and-rebar chest monolith
  f.chamferBox('pelvis_block', 'wetConcrete', 0.34, 0.14, 0.22, 0.014, { p: [0, 1.18, -0.02] });
  f.box('torso_spine_core', 'oxidizedIron', 0.14, 0.52, 0.16, { p: [0, 1.5, -0.04] });

  // Split spalled concrete chest slabs flanking an exposed rebar ribcage
  for (const s of [-1, 1]) {
    f.chamferBox('chest_slabs', 'weatheredConcrete', 0.14, 0.46, 0.22, 0.014, {
      p: [s * 0.14, 1.52, 0.02],
      r: [0.06, s * -0.08, s * 0.04],
    });
  }
  for (let i = -1; i <= 1; i++) {
    f.strut('chest_rebar', 'scarredSteel', [i * 0.045, 1.25, 0.11], [i * 0.045, 1.78, 0.13], 0.012, 5);
  }
  for (let r = 0; r < 4; r++) {
    const ry = 1.32 + r * 0.12;
    f.strut(
      'chest_rebar_ties',
      'burntRust',
      [-0.18, ry, 0.11],
      [0.18, ry + (r % 2 === 0 ? 0.02 : -0.02), 0.11],
      0.011,
      5,
    );
  }

  // Brutalist concrete shoulder monoliths + jutting rusted rebar spikes
  for (const s of [-1, 1]) {
    const px = s * 0.26;
    const py = 1.78;
    f.chamferBox('shoulder_monoliths', 'weatheredConcrete', 0.18, 0.14, 0.24, 0.014, {
      p: [px, py, 0.02],
      r: [0.08, 0, -s * 0.14],
    });
    f.strut(
      'shoulder_rebar',
      'burntRust',
      [px - s * 0.03, py + 0.04, -0.04],
      [px + s * 0.04, py + 0.24, -0.08],
      0.012,
      5,
    );
    f.strut(
      'shoulder_rebar',
      'scarredSteel',
      [px + s * 0.04, py + 0.04, 0.05],
      [px + s * 0.12, py + 0.2, 0.03],
      0.011,
      5,
    );
  }

  // Gaunt elongated rebar arms & multi-prong claws
  for (const s of [-1, 1]) {
    const sh = [s * 0.28, 1.72, 0.02];
    const el = [s * 0.34, 1.28, -0.04];
    const wr = [s * 0.28, 0.82, 0.16];
    f.strut('arm_rebar', 'scarredSteel', sh, el, 0.017, 5);
    f.icosahedron('elbow_clamps', 'oxidizedIron', 0.038, 0, { p: el });
    f.strut('arm_rebar', 'scarredSteel', el, wr, 0.014, 5);
    f.tube('arm_tendons', 'rubberGrime', [sh, [s * 0.36, 1.32, 0.03], wr], 0.011, 7, 4);
    for (const c of [-1, 0, 1]) {
      f.cone('claw_prongs', 'scarredSteel', 0.011, 0.2, 4, {
        p: [wr[0] + c * 0.026, wr[1] - 0.1, wr[2] + 0.05],
        r: [Math.PI - 0.38, 0, c * 0.12],
      });
    }
  }

  // Neck rebar stalk & Hooded Optical Sensor (+Z)
  f.strut('neck_rebar', 'scarredSteel', [0, 1.74, 0.02], [0, 1.94, 0.08], 0.024, 6);
  f.chamferBox('sensor_pod', 'oxidizedIron', 0.16, 0.18, 0.2, 0.015, { p: [0, 1.94, 0.1] });
  f.cyl('sensor_barrel', 'scarredSteel', 0.058, 0.064, 0.12, 8, {
    p: [0, 1.94, 0.19],
    r: [Math.PI / 2, 0, 0],
  });
  f.cyl('sensor_lens', 'darkGlass', 0.045, 0.045, 0.02, 8, {
    p: [0, 1.94, 0.246],
    r: [Math.PI / 2, 0, 0],
  });
  f.box('sensor_optic_core', 'emCrimson', 0.072, 0.022, 0.022, { p: [0, 1.94, 0.256] });

  // Weathered Matte Charcoal Shroud (rubberGrime + charredObsidian solid thickSheet)
  // 1. Deep pointed overhanging cowl hood
  f.thickSheet(
    'shroud_hood',
    'rubberGrime',
    6,
    5,
    (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.45;
      const rad = 0.08 + v * 0.15;
      const x = Math.sin(ang) * rad;
      const y = 2.15 - v * 0.34 - Math.cos(ang) * 0.02;
      const z = 0.06 + Math.cos(ang) * rad * 1.05 - (1 - v) * 0.04;
      return [x, y, z];
    },
    0.013,
  );

  // 2. Draped weathered charcoal shoulder-and-back cloak mantle
  f.thickSheet(
    'shroud_mantle',
    'charredObsidian',
    6,
    6,
    (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.38;
      const rad = 0.22 + v * 0.14 + Math.sin(u * Math.PI * 3) * 0.025;
      const x = Math.sin(ang) * rad;
      const z = -Math.cos(ang) * rad * 0.86 - 0.03;
      const ragged = Math.sin(u * Math.PI * 6) * 0.08 * v;
      const y = 1.84 - v * 0.96 - ragged;
      return [x, y, z];
    },
    0.014,
  );

  // 3. Long tattered lower charcoal shroud tails hanging along flanks
  for (const s of [-1, 1]) {
    f.thickSheet(
      'shroud_tails',
      'rubberGrime',
      3,
      6,
      (u, v) => {
        const w = 0.18 * (1 - v * 0.32);
        const x = s * 0.23 + (u - 0.5) * w + s * Math.sin(v * Math.PI * 1.5) * 0.04;
        const y = 1.24 - v * 1.04 + (s > 0 && v > 0.75 ? 0.12 : 0);
        const z = -0.05 + Math.sin(v * Math.PI * 2) * 0.05 + (u - 0.5) * 0.06;
        return [x, y, z];
      },
      0.012,
    );
  }

  return f;
}

// ---------------------------------------------------------------------------
// Catalog & Export Pipeline (2-Material PBR Atlas -> Meshopt -> Validate + Lint)
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'grit_b2_welder_husk', build: buildGritB2WelderHusk },
  { id: 'grit_b2_boiler_drone', build: buildGritB2BoilerDrone },
  { id: 'grit_b2_iron_leech', build: buildGritB2IronLeech },
  { id: 'grit_b2_cinder_sentinel', build: buildGritB2CinderSentinel },
];

async function main() {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-enemies-grit-b2-'));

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
        `[forge-enemies-grit-b2] ${entry.id}.glb | ${res.tris}/${MAX_TRIS} tris | ${res.materials} mats | ${res.kb} KB | minY=${res.minY} | valid=${res.valid}`,
      );
    }

    console.log('\nSummary:');
    console.table(results);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

await main();
