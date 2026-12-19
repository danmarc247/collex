#!/usr/bin/env node
/**
 * Deterministic Sci-Fi Enemy GLB Forge (Batch C) for Collex (`Collex-dgt.13`–`17`).
 *
 * Generates 5 multi-part, PBR-authored, meshopt-compressed GLB enemy assets (<= 4,000 tris each):
 *  - porcelain_android.glb        (ref-74: sleek gloss-white ceramic plates, roughness 0.1)
 *  - crimson_thread_mannequin.glb (ref-75: suspended mannequin + crimson coral wisps + pearl orbs)
 *  - bio_plated_berserker.glb     (ref-76: mottled teal/violet bio-armor + industrial maul + amber optics)
 *  - uv_gallery_performer.glb     (ref-41: agile stark-white dancer + ultraviolet emissive rim glyphs)
 *  - shadow_double_walker.glb     (ref-46: pitch-black monolithic stride + white geometric projection bands)
 *
 * Pipeline: Three.js GLTFExporter -> gltf-transform optimize (--compress meshopt) -> gltf-transform validate.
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
// Procedural Enemy Geometry Forge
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

class EnemyForge {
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

  chamferBox(part, mat, w, h, d, bevel = 0.01, xform) {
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

  sphere(part, mat, r, wSeg = 10, hSeg = 7, xform) {
    return this.add(part, mat, new THREE.SphereGeometry(r, wSeg, hSeg), xform);
  }

  torus(part, mat, r, tube, radialSeg = 5, tubularSeg = 14, xform) {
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
      curveSegments: 12,
    });
    g.translate(0, 0, -depth / 2);
    return this.add(part, mat, g, xform);
  }

  tube(part, mat, pts, radius, tubularSeg = 14, radialSeg = 5, closed = false, xform) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return this.add(part, mat, new THREE.TubeGeometry(curve, tubularSeg, radius, radialSeg, closed), xform);
  }

  /** Connects point A to B with a cylinder of radius r. */
  limb(part, mat, a, b, rTop, rBot, seg = 8) {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const len = dir.length();
    if (len < 1e-5) return this;
    const mid = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const g = new THREE.CylinderGeometry(rTop, rBot, len, seg, 1);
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
}

// ---------------------------------------------------------------------------
// 1. PORCELAIN ANDROID (ref-74): Distressed bone-porcelain plates + charred servos
// ---------------------------------------------------------------------------
function buildPorcelainAndroid() {
  const f = new EnemyForge('porcelain_android');

  f.cyl('neck_servo', 'charredObsidian', 0.048, 0.056, 0.16, 10, { p: [0, 1.5, 0] });
  f.chamferBox('torso_core', 'charredObsidian', 0.24, 0.44, 0.16, 0.015, { p: [0, 1.18, -0.01] });
  f.chamferBox('pelvis_core', 'charredObsidian', 0.23, 0.14, 0.16, 0.014, { p: [0, 0.9, 0] });

  f.sphere('face_profile', 'chalkAsh', 0.092, 12, 9, { p: [0, 1.63, 0.032], s: [0.84, 1.08, 0.96] });
  f.chamferBox('jaw_profile', 'chalkAsh', 0.088, 0.085, 0.095, 0.014, {
    p: [0, 1.56, 0.054],
    r: [0.16, 0, 0],
  });
  f.box('nose_bridge', 'chalkAsh', 0.018, 0.045, 0.032, { p: [0, 1.63, 0.118], r: [-0.25, 0, 0] });
  f.box('optic_slit', 'emCrimson', 0.068, 0.01, 0.016, { p: [0, 1.645, 0.105] });

  f.sphere('cranial_dome', 'bonePorcelain', 0.112, 14, 9, { p: [0, 1.66, -0.01], s: [0.94, 1.04, 1.08] });
  f.extrude(
    'brow_cowl',
    'bonePorcelain',
    [
      [-0.08, 0.04],
      [0.05, 0.07],
      [0.125, 0.02],
      [0.105, -0.06],
      [0.03, -0.035],
      [-0.04, -0.08],
      [-0.1, -0.02],
    ],
    0.195,
    0.01,
    { p: [0, 1.685, 0.005], r: [0, Math.PI / 2, 0] },
  );
  f.box('cranial_seam', 'charredObsidian', 0.014, 0.09, 0.19, { p: [0, 1.74, -0.005] });
  for (const s of [-1, 1]) {
    f.chamferBox('cheek_plates', 'bonePorcelain', 0.032, 0.105, 0.11, 0.008, {
      p: [s * 0.082, 1.6, -0.02],
      r: [0.1, s * 0.14, -s * 0.12],
    });
    f.cyl('temple_hinges', 'corrodedOchre', 0.022, 0.022, 0.026, 8, {
      p: [s * 0.095, 1.635, -0.03],
      r: [0, 0, Math.PI / 2],
    });
    f.tube(
      'cervical_cables',
      'bonePorcelain',
      [
        [s * 0.082, 1.59, -0.075],
        [s * 0.105, 1.5, -0.045],
        [s * 0.072, 1.43, 0.055],
      ],
      0.011,
      10,
      5,
    );
  }

  f.chamferBox('ceramic_chest', 'bonePorcelain', 0.3, 0.24, 0.21, 0.02, { p: [0, 1.32, 0.012] });
  f.chamferBox('collar_shroud', 'bonePorcelain', 0.2, 0.12, 0.18, 0.015, { p: [0, 1.44, -0.015] });
  f.box('chest_seam', 'oxidizedIron', 0.014, 0.18, 0.014, { p: [0, 1.32, 0.118] });
  f.chamferBox('dorsal_spine_plate', 'bonePorcelain', 0.14, 0.36, 0.07, 0.012, { p: [0, 1.24, -0.095] });
  for (let i = 0; i < 3; i++) {
    f.chamferBox('abdomen_plates', 'bonePorcelain', 0.22 - i * 0.01, 0.055, 0.17, 0.008, {
      p: [0, 1.15 - i * 0.068, 0.01],
    });
  }
  f.chamferBox('pelvis_plate', 'bonePorcelain', 0.26, 0.12, 0.19, 0.016, { p: [0, 0.9, 0.01] });

  for (const s of [-1, 1]) {
    f.sphere('shoulder_joints', 'charredObsidian', 0.056, 8, 6, { p: [s * 0.195, 1.39, 0] });
    f.chamferBox('shoulder_shells', 'bonePorcelain', 0.115, 0.135, 0.155, 0.016, {
      p: [s * 0.225, 1.41, 0],
      r: [0, 0, -s * 0.22],
    });
    f.limb('upper_arms', 'charredObsidian', [s * 0.215, 1.36, 0], [s * 0.245, 1.11, -0.01], 0.036, 0.032, 8);
    f.chamferBox('bicep_plates', 'bonePorcelain', 0.078, 0.19, 0.088, 0.012, {
      p: [s * 0.235, 1.24, 0.004],
      r: [0, 0, s * 0.1],
    });
    f.sphere('elbow_joints', 'tarnishedTitanium', 0.034, 8, 6, { p: [s * 0.245, 1.1, -0.01] });
    f.limb('forearms', 'bonePorcelain', [s * 0.245, 1.09, -0.01], [s * 0.25, 0.85, 0.06], 0.044, 0.03, 8);
    f.chamferBox('hands', 'charredObsidian', 0.04, 0.11, 0.06, 0.007, {
      p: [s * 0.25, 0.78, 0.08],
      r: [-0.24, 0, 0],
    });

    f.sphere('hip_joints', 'charredObsidian', 0.052, 8, 6, { p: [s * 0.105, 0.85, 0] });
    f.limb('thighs', 'bonePorcelain', [s * 0.105, 0.84, 0], [s * 0.115, 0.47, 0.02], 0.072, 0.052, 10);
    f.sphere('knee_joints', 'charredObsidian', 0.046, 8, 6, { p: [s * 0.115, 0.46, 0.025] });
    f.chamferBox('knee_caps', 'bonePorcelain', 0.076, 0.09, 0.065, 0.012, { p: [s * 0.115, 0.46, 0.056] });
    f.limb('shins', 'bonePorcelain', [s * 0.115, 0.44, 0.02], [s * 0.115, 0.09, -0.01], 0.052, 0.036, 10);
    f.chamferBox('boots', 'charredObsidian', 0.082, 0.085, 0.21, 0.012, { p: [s * 0.115, 0.045, 0.045] });
    f.chamferBox('boot_spats', 'bonePorcelain', 0.086, 0.055, 0.14, 0.01, {
      p: [s * 0.115, 0.055, 0.075],
    });
  }

  f.groundCenter();
  return f;
}

// ---------------------------------------------------------------------------
// 2. CRIMSON THREAD MANNEQUIN (ref-75): Cracked bone mannequin + arterial cords + pewter orbs
// ---------------------------------------------------------------------------
function buildCrimsonThreadMannequin() {
  const f = new EnemyForge('crimson_thread_mannequin');

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8 + 0.2;
    const len = 0.42 + (i % 3) * 0.1;
    f.extrude(
      'botanical_fronds',
      'ironKelp',
      [
        [0, 0],
        [0.06, 0.12],
        [0.08, len * 0.72],
        [0.01, len],
        [-0.06, len * 0.68],
        [-0.05, 0.12],
      ],
      0.014,
      0.002,
      { p: [Math.cos(a) * 0.16, 0.02, Math.sin(a) * 0.16], r: [0.68, -a + Math.PI / 2, 0.15] },
    );
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    f.chamferBox('shard_collar', 'charredObsidian', 0.14, 0.28, 0.04, 0.006, {
      p: [Math.cos(a) * 0.17, 0.42, Math.sin(a) * 0.17],
      r: [0.45, -a, 0.18],
    });
  }

  f.limb('left_leg', 'bonePorcelain', [-0.085, 0.78, 0], [-0.11, 0.42, 0.06], 0.064, 0.046, 8);
  f.limb('left_shin', 'bonePorcelain', [-0.11, 0.42, 0.06], [-0.09, 0.14, -0.04], 0.044, 0.032, 8);
  f.limb('right_leg', 'bonePorcelain', [0.085, 0.78, 0], [0.12, 0.46, -0.04], 0.064, 0.046, 8);
  f.limb('right_shin', 'bonePorcelain', [0.12, 0.46, -0.04], [0.08, 0.2, -0.14], 0.044, 0.032, 8);

  f.chamferBox('pelvis', 'bonePorcelain', 0.22, 0.15, 0.14, 0.025, { p: [0, 0.84, 0] });
  f.chamferBox('torso', 'bonePorcelain', 0.25, 0.36, 0.15, 0.03, {
    p: [0, 1.12, 0.01],
    r: [-0.08, 0.1, 0.06],
  });
  f.cyl('neck', 'bonePorcelain', 0.042, 0.048, 0.13, 8, { p: [0.015, 1.35, 0.015], r: [-0.12, 0, -0.1] });

  f.sphere('head', 'bonePorcelain', 0.095, 12, 8, {
    p: [0.025, 1.48, 0.03],
    r: [-0.36, 0.22, -0.14],
    s: [0.84, 1.08, 0.94],
  });

  f.limb('right_upper_arm', 'bonePorcelain', [0.16, 1.25, 0.01], [0.24, 1.38, 0.14], 0.038, 0.032, 8);
  f.limb('right_forearm', 'bonePorcelain', [0.24, 1.38, 0.14], [0.16, 1.54, 0.18], 0.03, 0.024, 8);
  f.box('right_hand', 'bonePorcelain', 0.035, 0.09, 0.045, { p: [0.14, 1.6, 0.19], r: [0.2, 0, 0.3] });

  f.limb('left_upper_arm', 'bonePorcelain', [-0.16, 1.24, 0.01], [-0.28, 1.06, 0.08], 0.038, 0.032, 8);
  f.limb('left_forearm', 'bonePorcelain', [-0.28, 1.06, 0.08], [-0.34, 0.96, 0.24], 0.03, 0.024, 8);
  f.box('left_hand', 'bonePorcelain', 0.038, 0.045, 0.09, { p: [-0.35, 0.95, 0.28], r: [-0.2, -0.3, 0] });

  const threadPaths = [
    {
      mat: 'emCrimson',
      r: 0.0085,
      pts: [
        [-0.2, 0.72, 0.12],
        [0.18, 0.94, 0.16],
        [0.2, 1.24, -0.14],
        [-0.14, 1.48, 0.15],
        [0.08, 1.76, -0.06],
        [-0.04, 2.02, 0.06],
      ],
    },
    {
      mat: 'driedBloodCord',
      r: 0.013,
      pts: [
        [0.24, 0.68, -0.1],
        [-0.18, 0.96, -0.15],
        [-0.22, 1.26, 0.14],
        [0.12, 1.56, -0.12],
        [-0.08, 1.84, 0.08],
        [0.06, 2.1, -0.04],
      ],
    },
    {
      mat: 'driedBloodCord',
      r: 0.01,
      pts: [
        [-0.08, 1.02, 0.18],
        [0.16, 1.18, 0.14],
        [0.04, 1.42, 0.16],
        [-0.12, 1.66, 0.04],
        [0.1, 1.9, 0.1],
      ],
    },
    {
      mat: 'driedBloodCord',
      r: 0.011,
      pts: [
        [-0.36, 0.98, 0.2],
        [-0.22, 1.18, 0.02],
        [-0.06, 1.38, -0.16],
        [0.16, 1.62, -0.08],
        [0.02, 1.94, 0.02],
      ],
    },
    {
      mat: 'emCrimson',
      r: 0.007,
      pts: [
        [0.22, 1.28, 0.16],
        [0.1, 1.52, 0.2],
        [-0.08, 1.72, 0.12],
        [0.08, 1.96, -0.08],
        [-0.02, 2.16, 0.04],
      ],
    },
    {
      mat: 'driedBloodCord',
      r: 0.01,
      pts: [
        [-0.16, 0.54, 0.18],
        [0.12, 0.72, 0.2],
        [0.22, 0.88, -0.08],
        [-0.12, 1.04, -0.18],
      ],
    },
    {
      mat: 'driedBloodCord',
      r: 0.0085,
      pts: [
        [0.02, 1.58, -0.12],
        [-0.12, 1.74, -0.04],
        [0.12, 1.88, 0.08],
        [-0.06, 2.04, -0.06],
      ],
    },
  ];
  for (const tp of threadPaths) {
    f.tube('coral_threads', tp.mat, tp.pts, tp.r, 16, 4);
  }

  const pearls = [
    [0.28, 1.68, 0.12, 0.036],
    [-0.26, 1.54, 0.18, 0.032],
    [0.14, 1.88, -0.14, 0.038],
    [-0.32, 1.24, -0.12, 0.028],
    [0.34, 1.12, 0.16, 0.034],
    [-0.18, 1.82, 0.06, 0.026],
    [0.06, 1.38, 0.24, 0.024],
    [-0.38, 0.88, -0.04, 0.03],
    [0.24, 0.68, 0.22, 0.026],
    [-0.08, 2.02, 0.12, 0.028],
    [0.36, 1.44, -0.18, 0.025],
    [-0.22, 0.62, -0.22, 0.03],
  ];
  for (const [px, py, pz, pr] of pearls) {
    f.sphere('pearl_orbs', 'tarnishedPewter', pr, 8, 6, { p: [px, py, pz] });
  }

  f.groundCenter();
  return f;
}

// ---------------------------------------------------------------------------
// 3. BIO-PLATED BERSERKER (ref-76): Corroded verdigris & basalt plates + iron maul
// ---------------------------------------------------------------------------
function buildBioPlatedBerserker() {
  const f = new EnemyForge('bio_plated_berserker');

  for (const s of [-1, 1]) {
    f.chamferBox('boots', 'oxidizedIron', 0.16, 0.12, 0.28, 0.016, { p: [s * 0.21, 0.06, 0.05] });
    f.limb(
      'shins',
      s < 0 ? 'verdigrisIron' : 'basaltPlum',
      [s * 0.2, 0.12, 0],
      [s * 0.21, 0.52, 0.02],
      0.085,
      0.068,
      8,
    );
    f.chamferBox('knee_guards', 'oxidizedIron', 0.13, 0.12, 0.12, 0.015, { p: [s * 0.21, 0.54, 0.065] });
    f.limb(
      'thighs',
      s < 0 ? 'basaltPlum' : 'verdigrisIron',
      [s * 0.21, 0.54, 0.02],
      [s * 0.17, 0.96, 0],
      0.105,
      0.086,
      8,
    );
  }

  f.chamferBox('pelvis_belt', 'oxidizedIron', 0.4, 0.16, 0.24, 0.02, { p: [0, 0.98, 0] });
  f.chamferBox('abdomen_core', 'basaltPlum', 0.36, 0.24, 0.23, 0.025, { p: [0, 1.18, 0] });
  f.chamferBox('chest_left_teal', 'verdigrisIron', 0.25, 0.34, 0.27, 0.03, {
    p: [-0.11, 1.44, 0.015],
    r: [0.06, -0.1, 0],
  });
  f.chamferBox('chest_right_violet', 'basaltPlum', 0.25, 0.34, 0.27, 0.03, {
    p: [0.11, 1.44, 0.015],
    r: [0.06, 0.1, 0],
  });
  f.cyl('chest_valve', 'corrodedCopper', 0.056, 0.062, 0.06, 10, {
    p: [0, 1.38, 0.145],
    r: [Math.PI / 2, 0, 0],
  });
  f.sphere('chest_core_led', 'emAmber', 0.018, 8, 6, { p: [0, 1.38, 0.175] });
  for (let i = 0; i < 4; i++) {
    f.chamferBox('dorsal_plates', i % 2 === 0 ? 'verdigrisIron' : 'basaltPlum', 0.24, 0.09, 0.1, 0.014, {
      p: [0, 1.16 + i * 0.12, -0.13],
    });
  }

  f.cyl('neck_collar', 'oxidizedIron', 0.095, 0.115, 0.12, 10, { p: [0, 1.66, 0.01] });
  f.box('collar_clasp', 'corrodedCopper', 0.09, 0.07, 0.04, { p: [0, 1.66, 0.105] });
  f.sphere('head', 'ashFlesh', 0.105, 10, 8, { p: [0, 1.82, 0.03], s: [0.88, 1.08, 0.96] });
  for (const s of [-1, 1]) {
    f.sphere('amber_optics', 'emAmber', 0.015, 8, 6, { p: [s * 0.036, 1.835, 0.115] });
    f.cone('ear_gauges', 'corrodedCopper', 0.022, 0.075, 6, {
      p: [s * 0.098, 1.78, 0.01],
      r: [Math.PI, 0, s * 0.18],
    });
  }

  f.sphere('left_pauldron', 'verdigrisIron', 0.15, 10, 7, { p: [-0.33, 1.56, 0], s: [1.0, 0.9, 1.15] });
  f.sphere('right_pauldron', 'basaltPlum', 0.155, 10, 7, { p: [0.33, 1.56, 0], s: [1.05, 0.95, 1.15] });
  for (let k = 0; k < 4; k++) {
    const a = -0.5 + k * 0.35;
    f.cone('pauldron_spikes', 'tarnishedTitanium', 0.022, 0.095, 6, {
      p: [0.41 + Math.cos(a) * 0.05, 1.66 + Math.sin(a) * 0.04, (k - 1.5) * 0.05],
      r: [0, 0, -0.55],
    });
  }

  f.limb('left_upper_arm', 'verdigrisIron', [-0.33, 1.5, 0], [-0.42, 1.24, 0.06], 0.068, 0.058, 8);
  f.limb('left_forearm', 'verdigrisIron', [-0.42, 1.24, 0.06], [-0.36, 1.46, 0.16], 0.06, 0.048, 8);
  f.chamferBox('left_gauntlet', 'oxidizedIron', 0.09, 0.1, 0.09, 0.012, { p: [-0.35, 1.52, 0.18] });

  f.limb('right_upper_arm', 'basaltPlum', [0.33, 1.5, 0], [0.46, 1.32, -0.02], 0.07, 0.06, 8);
  f.limb('right_forearm', 'oxidizedIron', [0.46, 1.32, -0.02], [0.44, 1.58, -0.08], 0.062, 0.05, 8);
  f.box('forearm_bay_glow', 'emCrimson', 0.016, 0.08, 0.028, { p: [0.49, 1.45, -0.03], r: [0.2, 0, 0] });
  f.chamferBox('right_gauntlet', 'oxidizedIron', 0.09, 0.1, 0.09, 0.012, { p: [0.44, 1.64, -0.1] });

  const maulA = [-0.58, 1.44, 0.24];
  const maulB = [0.68, 1.82, -0.22];
  f.limb('maul_shaft', 'oxidizedIron', maulA, maulB, 0.036, 0.032, 10);
  f.limb('maul_striker', 'scarredSteel', [0.18, 1.67, -0.04], [0.64, 1.81, -0.2], 0.056, 0.056, 10);
  f.limb('maul_t_handle', 'oxidizedIron', [-0.54, 1.45, 0.22], [-0.5, 1.24, 0.25], 0.026, 0.022, 8);

  const maulDir = new THREE.Vector3(
    maulB[0] - maulA[0],
    maulB[1] - maulA[1],
    maulB[2] - maulA[2],
  ).normalize();
  const maulPerp1 = new THREE.Vector3(0, 1, 0).cross(maulDir).normalize();
  const maulPerp2 = new THREE.Vector3().crossVectors(maulDir, maulPerp1).normalize();
  const spikeQ = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (let ring = 0; ring < 4; ring++) {
    const t = 0.62 + ring * 0.1;
    const basePt = new THREE.Vector3(...maulA).lerp(new THREE.Vector3(...maulB), t);
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2 + ring * 0.4;
      const radial = new THREE.Vector3()
        .addScaledVector(maulPerp1, Math.cos(ang))
        .addScaledVector(maulPerp2, Math.sin(ang))
        .normalize();
      const pos = basePt.clone().addScaledVector(radial, 0.075);
      spikeQ.setFromUnitVectors(up, radial);
      const e = new THREE.Euler().setFromQuaternion(spikeQ);
      f.cone('maul_spikes', 'tarnishedTitanium', 0.018, 0.068, 5, {
        p: [pos.x, pos.y, pos.z],
        r: [e.x, e.y, e.z],
      });
    }
  }

  for (let c = 0; c < 2; c++) {
    const cx = 0.48 + c * 0.095;
    const cy = 1.9 - c * 0.05;
    const cz = -0.18 - c * 0.04;
    f.cyl('hanging_canisters', 'oxidizedIron', 0.042, 0.048, 0.17, 8, { p: [cx, cy - 0.14, cz] });
    f.cyl('canister_collars', 'corrodedCopper', 0.048, 0.048, 0.036, 8, { p: [cx, cy - 0.07, cz] });
    f.cone('canister_tips', 'burntRust', 0.03, 0.045, 6, { p: [cx, cy - 0.24, cz], r: [Math.PI, 0, 0] });
  }

  f.groundCenter();
  return f;
}

// ---------------------------------------------------------------------------
// 4. UV GALLERY PERFORMER (ref-41): Ash-chalk figure + restrained UV telemetry frames
// ---------------------------------------------------------------------------
function buildUvGalleryPerformer() {
  const f = new EnemyForge('uv_gallery_performer');

  f.chamferBox('left_foot', 'chalkAsh', 0.07, 0.045, 0.18, 0.008, { p: [-0.04, 0.025, 0.04] });
  f.limb('left_shin', 'bonePorcelain', [-0.04, 0.04, 0], [-0.05, 0.46, 0.01], 0.048, 0.034, 8);
  f.cyl('left_knee_wrap', 'chalkAsh', 0.052, 0.05, 0.11, 8, { p: [-0.05, 0.46, 0.01] });
  f.limb('left_thigh', 'bonePorcelain', [-0.05, 0.48, 0.01], [-0.06, 0.88, 0], 0.072, 0.05, 8);

  f.limb('right_thigh', 'bonePorcelain', [0.06, 0.9, 0], [0.46, 0.98, 0.06], 0.07, 0.05, 8);
  f.cyl('right_thigh_wrap', 'chalkAsh', 0.062, 0.058, 0.12, 8, {
    p: [0.32, 0.95, 0.04],
    r: [0, 0, -Math.PI / 2 + 0.18],
  });
  f.limb('right_shin', 'bonePorcelain', [0.46, 0.98, 0.06], [0.82, 1.02, 0.1], 0.048, 0.032, 8);
  f.chamferBox('right_foot', 'chalkAsh', 0.14, 0.045, 0.065, 0.008, {
    p: [0.88, 1.03, 0.11],
    r: [0, 0, 0.15],
  });

  f.chamferBox('shorts', 'chalkAsh', 0.23, 0.2, 0.16, 0.025, {
    p: [0, 0.91, 0],
    r: [0.08, 0, -0.14],
  });
  f.cyl('midriff', 'bonePorcelain', 0.082, 0.088, 0.16, 8, { p: [-0.03, 1.08, 0.02], r: [0.16, 0, 0.12] });
  f.chamferBox('rehearsal_top', 'chalkAsh', 0.23, 0.21, 0.16, 0.024, {
    p: [-0.05, 1.24, 0.04],
    r: [0.22, -0.12, 0.16],
  });

  f.cyl('neck', 'bonePorcelain', 0.038, 0.044, 0.11, 8, { p: [-0.07, 1.38, 0.06], r: [0.24, 0, 0.14] });
  f.sphere('head', 'bonePorcelain', 0.085, 10, 7, { p: [-0.08, 1.48, 0.09], s: [0.86, 1.04, 0.94] });
  f.sphere('hair_crown', 'voidSoot', 0.115, 10, 7, { p: [-0.08, 1.52, 0.07], s: [1.08, 0.95, 1.08] });

  f.limb('left_upper_arm', 'bonePorcelain', [-0.16, 1.3, 0.04], [-0.46, 1.42, -0.02], 0.036, 0.028, 8);
  f.limb('left_forearm', 'bonePorcelain', [-0.46, 1.42, -0.02], [-0.74, 1.54, 0.04], 0.028, 0.022, 8);
  f.cyl('left_wrist_wrap', 'chalkAsh', 0.03, 0.028, 0.08, 8, {
    p: [-0.66, 1.5, 0.02],
    r: [0, 0, -1.16],
  });

  f.limb('right_upper_arm', 'bonePorcelain', [0.06, 1.33, 0.04], [0.38, 1.44, -0.04], 0.036, 0.028, 8);
  f.limb('right_forearm', 'bonePorcelain', [0.38, 1.44, -0.04], [0.68, 1.56, 0.02], 0.028, 0.022, 8);
  f.cyl('right_wrist_wrap', 'chalkAsh', 0.03, 0.028, 0.08, 8, {
    p: [0.6, 1.53, 0],
    r: [0, 0, 1.16],
  });

  // Oxidized iron wire bindings replacing neon body rings
  f.torus('uv_collar_rim', 'oxidizedIron', 0.095, 0.009, 5, 12, {
    p: [-0.05, 1.33, 0.06],
    r: [Math.PI / 2 + 0.22, 0.14, 0],
  });
  f.torus('uv_waist_rim', 'oxidizedIron', 0.112, 0.009, 5, 12, {
    p: [0, 0.99, 0.01],
    r: [Math.PI / 2 + 0.08, -0.14, 0],
  });
  f.torus('uv_knee_rim', 'oxidizedIron', 0.056, 0.008, 5, 10, {
    p: [-0.05, 0.46, 0.01],
    r: [Math.PI / 2, 0, 0],
  });
  f.torus('uv_kick_rim', 'oxidizedIron', 0.066, 0.008, 5, 10, {
    p: [0.32, 0.95, 0.04],
    r: [0, Math.PI / 2, 0],
  });

  // Razor-thin restrained gallery ultraviolet hex projection hairlines
  const glyphs = [
    { p: [-0.05, 1.18, -0.14], r: [0.18, 0.22, 0.3], rad: 0.48, tube: 0.0055 },
    { p: [0.36, 1.28, 0.12], r: [-0.35, 0.48, 0.1], rad: 0.26, tube: 0.0045 },
    { p: [-0.42, 0.86, 0.14], r: [0.42, -0.32, 0.2], rad: 0.24, tube: 0.0045 },
  ];
  for (const g of glyphs) {
    f.torus('uv_hex_glyphs', 'emUv', g.rad, g.tube, 4, 6, { p: g.p, r: g.r });
  }

  f.groundCenter();
  return f;
}

// ---------------------------------------------------------------------------
// 5. SHADOW DOUBLE WALKER (ref-46): Charred soot silhouette + crisp telemetry bands
// ---------------------------------------------------------------------------
function buildShadowDoubleWalker() {
  const f = new EnemyForge('shadow_double_walker');

  f.chamferBox('left_boot', 'voidSoot', 0.1, 0.075, 0.26, 0.008, {
    p: [-0.11, 0.04, 0.32],
    r: [0.12, 0, 0],
  });
  f.limb('left_shin', 'voidSoot', [-0.11, 0.07, 0.28], [-0.11, 0.48, 0.16], 0.064, 0.048, 8);
  f.limb('left_thigh', 'voidSoot', [-0.11, 0.48, 0.16], [-0.1, 0.92, 0.02], 0.082, 0.066, 8);

  f.chamferBox('right_boot', 'voidSoot', 0.1, 0.075, 0.26, 0.008, {
    p: [0.11, 0.06, -0.26],
    r: [-0.28, 0, 0],
  });
  f.limb('right_shin', 'voidSoot', [0.11, 0.08, -0.24], [0.11, 0.46, -0.1], 0.064, 0.048, 8);
  f.limb('right_thigh', 'voidSoot', [0.11, 0.46, -0.1], [0.1, 0.92, 0.02], 0.082, 0.066, 8);

  f.chamferBox('coat_pelvis', 'voidSoot', 0.32, 0.26, 0.22, 0.015, { p: [0, 0.94, 0.01], r: [0.08, 0, 0] });
  f.chamferBox('coat_torso', 'voidSoot', 0.38, 0.48, 0.22, 0.018, { p: [0, 1.3, 0.03], r: [0.08, 0, 0] });
  f.chamferBox('coat_collar', 'voidSoot', 0.2, 0.11, 0.18, 0.01, { p: [0, 1.56, 0.04] });

  f.cyl('neck', 'voidSoot', 0.048, 0.056, 0.1, 8, { p: [0, 1.62, 0.05] });
  f.chamferBox('head', 'voidSoot', 0.145, 0.2, 0.175, 0.022, { p: [0, 1.74, 0.06], r: [0.06, 0, 0] });
  f.box('visor_shades', 'charredObsidian', 0.155, 0.036, 0.05, { p: [0, 1.755, 0.14] });

  f.limb('left_arm', 'voidSoot', [-0.23, 1.48, 0.02], [-0.26, 1.18, -0.12], 0.052, 0.042, 8);
  f.limb('left_forearm', 'voidSoot', [-0.26, 1.18, -0.12], [-0.25, 0.92, -0.2], 0.042, 0.034, 8);
  f.limb('right_arm', 'voidSoot', [0.23, 1.48, 0.04], [0.26, 1.18, 0.16], 0.052, 0.042, 8);
  f.limb('right_forearm', 'voidSoot', [0.26, 1.18, 0.16], [0.24, 0.98, 0.3], 0.042, 0.034, 8);

  const bands = [
    { p: [-0.11, 0.28, 0.22], r: [0.35, 0.2, 0.45], s: [0.15, 0.014, 0.16] },
    { p: [-0.11, 0.54, 0.14], r: [0.15, -0.2, 0.5], s: [0.16, 0.014, 0.18] },
    { p: [0.11, 0.36, -0.14], r: [-0.28, 0.1, -0.45], s: [0.15, 0.014, 0.17] },
    { p: [0.11, 0.68, -0.04], r: [-0.18, -0.25, -0.4], s: [0.17, 0.014, 0.18] },
    { p: [0, 1.04, 0.02], r: [0.1, 0.15, 0.32], s: [0.36, 0.015, 0.24] },
    { p: [0, 1.32, 0.035], r: [0.08, -0.12, -0.36], s: [0.4, 0.015, 0.24] },
  ];
  for (const b of bands) {
    f.box('projection_bands', 'emIce', b.s[0], b.s[1], b.s[2], { p: b.p, r: b.r });
  }
  f.box('visor_glint', 'emCrimson', 0.135, 0.01, 0.012, { p: [0, 1.755, 0.166] });

  f.chamferBox('shadow_double_torso', 'charredObsidian', 0.32, 0.88, 0.025, 0.008, {
    p: [-0.28, 1.18, -0.34],
    r: [0.06, 0.22, -0.04],
  });
  f.chamferBox('shadow_double_head', 'charredObsidian', 0.14, 0.2, 0.025, 0.01, {
    p: [-0.26, 1.74, -0.34],
    r: [0.06, 0.22, -0.04],
  });
  for (const [bx, by, bz, rz, len] of [
    [0, 0.016, 0, 0.35, 0.96],
    [0, 0.016, 0, -0.55, 0.92],
    [-0.24, 0.96, -0.32, 0.65, 0.68],
    [-0.24, 1.42, -0.32, -0.45, 0.64],
  ]) {
    f.box('projection_grid_lines', 'emIce', len, 0.01, 0.012, {
      p: [bx, by, bz],
      r: [by < 0.05 ? Math.PI / 2 : 0, 0, rz],
    });
  }

  f.groundCenter();
  return f;
}

// ---------------------------------------------------------------------------
// Export via 2-Material PBR Atlas -> Meshopt -> Validate + Lint
// ---------------------------------------------------------------------------
const BUILDERS = [
  buildPorcelainAndroid,
  buildCrimsonThreadMannequin,
  buildBioPlatedBerserker,
  buildUvGalleryPerformer,
  buildShadowDoubleWalker,
];

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-enemies-c-'));
process.on('exit', () => fs.rmSync(tmpDir, { recursive: true, force: true }));
fs.mkdirSync(OUT_DIR, { recursive: true });

const results = [];
for (const build of BUILDERS) {
  const forge = build();
  const outPath = path.join(OUT_DIR, `${forge.id}.glb`);
  const res = await exportGrittyAtlasGlb({
    id: forge.id,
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
    `[forge-c] ${forge.id}.glb | ${res.tris}/${TRI_BUDGET} tris | ${res.kb} KB | ${res.materials} mats | minY=${res.minY} | valid=${res.valid}`,
  );
}

console.log(`\n[forge-c] Successfully forged and validated ${results.length} enemy GLBs.`);
