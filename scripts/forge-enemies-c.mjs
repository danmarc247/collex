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

// Node polyfill for GLTFExporter binary mode
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = buf;
        if (this.onloadend) this.onloadend({ target: this });
      });
    }
  };
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'enemies');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');
const TRI_BUDGET = 4000;

// ---------------------------------------------------------------------------
// DESIGN.md + MOOD.md PBR Material Palette
// ---------------------------------------------------------------------------
const MATERIAL_SPECS = {
  porcelainCeramic: { color: '#F5F5F7', roughness: 0.1, metalness: 0.06 },
  paleSynth: { color: '#E8E4DD', roughness: 0.36, metalness: 0.04 },
  mannequinPale: { color: '#DFDDE3', roughness: 0.38, metalness: 0.05 },
  dancerSkin: { color: '#D8D3E0', roughness: 0.48, metalness: 0.02 },
  starkWhiteWear: { color: '#F5F5F7', roughness: 0.42, metalness: 0.04 },
  darkServo: { color: '#1C1F24', roughness: 0.34, metalness: 0.85 },
  gunmetal: { color: '#3A3D45', roughness: 0.34, metalness: 0.84 },
  titanium: { color: '#98A0AC', roughness: 0.22, metalness: 0.9 },
  obsidian: { color: '#0A0A0C', roughness: 0.56, metalness: 0.34 },
  voidBlack: { color: '#040406', roughness: 0.9, metalness: 0.06 },
  shadowDouble: { color: '#101216', roughness: 0.82, metalness: 0.08 },
  bronzeHinge: { color: '#C8A258', roughness: 0.28, metalness: 0.84 },
  pearlOrb: {
    color: '#DCF0EC',
    roughness: 0.1,
    metalness: 0.16,
    emissive: '#6CA8A0',
    emissiveIntensity: 0.22,
  },
  botanicalFrond: { color: '#18361E', roughness: 0.46, metalness: 0.06 },
  bioTeal: { color: '#187B73', roughness: 0.36, metalness: 0.42 },
  bioViolet: { color: '#563D78', roughness: 0.4, metalness: 0.38 },
  berserkerSkin: { color: '#C6A398', roughness: 0.54, metalness: 0.04 },
  emCyan: { color: '#18E0D0', roughness: 0.24, metalness: 0.1, emissive: '#18E0D0', emissiveIntensity: 2.6 },
  emCrimson: {
    color: '#FF2442',
    roughness: 0.26,
    metalness: 0.08,
    emissive: '#FF2442',
    emissiveIntensity: 2.2,
  },
  deepCrimsonThread: {
    color: '#A81028',
    roughness: 0.38,
    metalness: 0.06,
    emissive: '#7A0A1A',
    emissiveIntensity: 0.9,
  },
  emAmber: { color: '#FFB347', roughness: 0.22, metalness: 0.1, emissive: '#FFB347', emissiveIntensity: 3.2 },
  emUv: { color: '#B088FF', roughness: 0.22, metalness: 0.08, emissive: '#B088FF', emissiveIntensity: 2.6 },
  emProjectionWhite: {
    color: '#F5F5F7',
    roughness: 0.22,
    metalness: 0.06,
    emissive: '#D4F4FF',
    emissiveIntensity: 1.85,
  },
};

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

  buildScene() {
    const scene = new THREE.Scene();
    scene.name = this.id;
    const root = new THREE.Group();
    root.name = this.id;
    scene.add(root);

    const matCache = new Map();
    const getMaterial = (matKey) => {
      let m = matCache.get(matKey);
      if (m) return m;
      const spec = MATERIAL_SPECS[matKey];
      m = new THREE.MeshStandardMaterial({
        name: matKey,
        color: new THREE.Color(spec.color),
        roughness: spec.roughness,
        metalness: spec.metalness,
      });
      if (spec.emissive) {
        m.emissive = new THREE.Color(spec.emissive);
        m.emissiveIntensity = spec.emissiveIntensity ?? 1;
      }
      matCache.set(matKey, m);
      return m;
    };

    const partCounts = new Map();
    for (const { part, mat, geos } of this.buckets.values()) {
      const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (geos.length > 1) for (const g of geos) g.dispose();
      const idx = partCounts.get(part) ?? 0;
      partCounts.set(part, idx + 1);
      const meshName = idx === 0 ? part : `${part}_${mat}`;
      const mesh = new THREE.Mesh(geo, getMaterial(mat));
      mesh.name = meshName;
      root.add(mesh);
    }

    return scene;
  }
}

// ---------------------------------------------------------------------------
// 1. PORCELAIN ANDROID (ref-74)
// Sleek clinical gloss-white ceramic cybernetic plates (roughness 0.1) over pale profile
// ---------------------------------------------------------------------------
function buildPorcelainAndroid() {
  const f = new EnemyForge('porcelain_android');

  // Lean 7.5-head athletic stance (~1.80m tall)
  // Dark mechanical inner neck & torso spine
  f.cyl('neck_servo', 'darkServo', 0.048, 0.056, 0.16, 10, { p: [0, 1.5, 0] });
  f.chamferBox('torso_core', 'darkServo', 0.24, 0.44, 0.16, 0.015, { p: [0, 1.18, -0.01] });
  f.chamferBox('pelvis_core', 'darkServo', 0.23, 0.14, 0.16, 0.014, { p: [0, 0.9, 0] });

  // Sculpted pale face profile & jaw emerging from ceramic cranial hood
  f.sphere('face_profile', 'paleSynth', 0.092, 12, 9, { p: [0, 1.63, 0.032], s: [0.84, 1.08, 0.96] });
  f.chamferBox('jaw_profile', 'paleSynth', 0.088, 0.085, 0.095, 0.014, {
    p: [0, 1.56, 0.054],
    r: [0.16, 0, 0],
  });
  f.box('nose_bridge', 'paleSynth', 0.018, 0.045, 0.032, { p: [0, 1.63, 0.118], r: [-0.25, 0, 0] });
  f.box('optic_slit', 'emCyan', 0.072, 0.01, 0.016, { p: [0, 1.645, 0.105] });

  // Gloss-white ceramic cranial dome, sweeping brow cowl & cheek plates (roughness: 0.1)
  f.sphere('cranial_dome', 'porcelainCeramic', 0.112, 14, 9, { p: [0, 1.66, -0.01], s: [0.94, 1.04, 1.08] });
  f.extrude(
    'brow_cowl',
    'porcelainCeramic',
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
  f.box('cranial_seam', 'darkServo', 0.014, 0.09, 0.19, { p: [0, 1.74, -0.005] });
  for (const s of [-1, 1]) {
    f.chamferBox('cheek_plates', 'porcelainCeramic', 0.032, 0.105, 0.11, 0.008, {
      p: [s * 0.082, 1.6, -0.02],
      r: [0.1, s * 0.14, -s * 0.12],
    });
    f.cyl('temple_hinges', 'bronzeHinge', 0.022, 0.022, 0.026, 8, {
      p: [s * 0.095, 1.635, -0.03],
      r: [0, 0, Math.PI / 2],
    });
    // Twin curved cervical ceramic cables looping from occiput to collarbone
    f.tube(
      'cervical_cables',
      'porcelainCeramic',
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

  // Gloss-white ceramic chest armor, high collar shroud & segmented abdominal plates
  f.chamferBox('ceramic_chest', 'porcelainCeramic', 0.3, 0.24, 0.21, 0.02, { p: [0, 1.32, 0.012] });
  f.chamferBox('collar_shroud', 'porcelainCeramic', 0.2, 0.12, 0.18, 0.015, { p: [0, 1.44, -0.015] });
  f.box('chest_seam', 'emCyan', 0.012, 0.18, 0.014, { p: [0, 1.32, 0.118] });
  f.chamferBox('dorsal_spine_plate', 'porcelainCeramic', 0.14, 0.36, 0.07, 0.012, { p: [0, 1.24, -0.095] });
  for (let i = 0; i < 3; i++) {
    f.chamferBox('abdomen_plates', 'porcelainCeramic', 0.22 - i * 0.01, 0.055, 0.17, 0.008, {
      p: [0, 1.15 - i * 0.068, 0.01],
    });
  }
  f.chamferBox('pelvis_plate', 'porcelainCeramic', 0.26, 0.12, 0.19, 0.016, { p: [0, 0.9, 0.01] });

  // Shoulders, articulated arms & sleek ceramic forearm vambraces
  for (const s of [-1, 1]) {
    f.sphere('shoulder_joints', 'darkServo', 0.056, 8, 6, { p: [s * 0.195, 1.39, 0] });
    f.chamferBox('shoulder_shells', 'porcelainCeramic', 0.115, 0.135, 0.155, 0.016, {
      p: [s * 0.225, 1.41, 0],
      r: [0, 0, -s * 0.22],
    });
    f.limb('upper_arms', 'darkServo', [s * 0.215, 1.36, 0], [s * 0.245, 1.11, -0.01], 0.036, 0.032, 8);
    f.chamferBox('bicep_plates', 'porcelainCeramic', 0.078, 0.19, 0.088, 0.012, {
      p: [s * 0.235, 1.24, 0.004],
      r: [0, 0, s * 0.1],
    });
    f.sphere('elbow_joints', 'titanium', 0.034, 8, 6, { p: [s * 0.245, 1.1, -0.01] });
    f.limb('forearms', 'porcelainCeramic', [s * 0.245, 1.09, -0.01], [s * 0.25, 0.85, 0.06], 0.044, 0.03, 8);
    f.chamferBox('hands', 'darkServo', 0.04, 0.11, 0.06, 0.007, {
      p: [s * 0.25, 0.78, 0.08],
      r: [-0.24, 0, 0],
    });

    // Articulated ceramic legs & sleek split-toe boots
    f.sphere('hip_joints', 'darkServo', 0.052, 8, 6, { p: [s * 0.105, 0.85, 0] });
    f.limb('thighs', 'porcelainCeramic', [s * 0.105, 0.84, 0], [s * 0.115, 0.47, 0.02], 0.072, 0.052, 10);
    f.sphere('knee_joints', 'darkServo', 0.046, 8, 6, { p: [s * 0.115, 0.46, 0.025] });
    f.chamferBox('knee_caps', 'porcelainCeramic', 0.076, 0.09, 0.065, 0.012, { p: [s * 0.115, 0.46, 0.056] });
    f.limb('shins', 'porcelainCeramic', [s * 0.115, 0.44, 0.02], [s * 0.115, 0.09, -0.01], 0.052, 0.036, 10);
    f.chamferBox('boots', 'darkServo', 0.082, 0.085, 0.21, 0.012, { p: [s * 0.115, 0.045, 0.045] });
    f.chamferBox('boot_spats', 'porcelainCeramic', 0.086, 0.055, 0.14, 0.01, {
      p: [s * 0.115, 0.055, 0.075],
    });
  }

  f.groundCenter();
  return f;
}

// ---------------------------------------------------------------------------
// 2. CRIMSON THREAD MANNEQUIN (ref-75)
// Pale suspended mannequin entwined with floating crimson coral-thread wisps & pearl orbs
// ---------------------------------------------------------------------------
function buildCrimsonThreadMannequin() {
  const f = new EnemyForge('crimson_thread_mannequin');

  // Dark botanical fronds & obsidian shard collar forming grounded base (y = 0..0.52m)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8 + 0.2;
    const len = 0.42 + (i % 3) * 0.1;
    f.extrude(
      'botanical_fronds',
      'botanicalFrond',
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
    f.chamferBox('shard_collar', 'obsidian', 0.14, 0.28, 0.04, 0.006, {
      p: [Math.cos(a) * 0.17, 0.42, Math.sin(a) * 0.17],
      r: [0.45, -a, 0.18],
    });
  }

  // Suspended pale mannequin body (floating slightly above y=0.28m)
  f.limb('left_leg', 'mannequinPale', [-0.085, 0.78, 0], [-0.11, 0.42, 0.06], 0.064, 0.046, 8);
  f.limb('left_shin', 'mannequinPale', [-0.11, 0.42, 0.06], [-0.09, 0.14, -0.04], 0.044, 0.032, 8);
  f.limb('right_leg', 'mannequinPale', [0.085, 0.78, 0], [0.12, 0.46, -0.04], 0.064, 0.046, 8);
  f.limb('right_shin', 'mannequinPale', [0.12, 0.46, -0.04], [0.08, 0.2, -0.14], 0.044, 0.032, 8);

  f.chamferBox('pelvis', 'mannequinPale', 0.22, 0.15, 0.14, 0.025, { p: [0, 0.84, 0] });
  f.chamferBox('torso', 'mannequinPale', 0.25, 0.36, 0.15, 0.03, {
    p: [0, 1.12, 0.01],
    r: [-0.08, 0.1, 0.06],
  });
  f.cyl('neck', 'mannequinPale', 0.042, 0.048, 0.13, 8, { p: [0.015, 1.35, 0.015], r: [-0.12, 0, -0.1] });

  // Upturned theatrical mannequin head looking skyward
  f.sphere('head', 'mannequinPale', 0.095, 12, 8, {
    p: [0.025, 1.48, 0.03],
    r: [-0.36, 0.22, -0.14],
    s: [0.84, 1.08, 0.94],
  });

  // Raised right arm (hand poised near face) + extended left arm
  f.limb('right_upper_arm', 'mannequinPale', [0.16, 1.25, 0.01], [0.24, 1.38, 0.14], 0.038, 0.032, 8);
  f.limb('right_forearm', 'mannequinPale', [0.24, 1.38, 0.14], [0.16, 1.54, 0.18], 0.03, 0.024, 8);
  f.box('right_hand', 'mannequinPale', 0.035, 0.09, 0.045, { p: [0.14, 1.6, 0.19], r: [0.2, 0, 0.3] });

  f.limb('left_upper_arm', 'mannequinPale', [-0.16, 1.24, 0.01], [-0.28, 1.06, 0.08], 0.038, 0.032, 8);
  f.limb('left_forearm', 'mannequinPale', [-0.28, 1.06, 0.08], [-0.34, 0.96, 0.24], 0.03, 0.024, 8);
  f.box('left_hand', 'mannequinPale', 0.038, 0.045, 0.09, { p: [-0.35, 0.95, 0.28], r: [-0.2, -0.3, 0] });

  // Floating crimson organic coral-thread wisps coiling around torso & rising overhead
  const threadPaths = [
    {
      mat: 'emCrimson',
      r: 0.012,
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
      mat: 'deepCrimsonThread',
      r: 0.014,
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
      mat: 'emCrimson',
      r: 0.009,
      pts: [
        [-0.08, 1.02, 0.18],
        [0.16, 1.18, 0.14],
        [0.04, 1.42, 0.16],
        [-0.12, 1.66, 0.04],
        [0.1, 1.9, 0.1],
      ],
    },
    {
      mat: 'deepCrimsonThread',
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
      r: 0.008,
      pts: [
        [0.22, 1.28, 0.16],
        [0.1, 1.52, 0.2],
        [-0.08, 1.72, 0.12],
        [0.08, 1.96, -0.08],
        [-0.02, 2.16, 0.04],
      ],
    },
    {
      mat: 'deepCrimsonThread',
      r: 0.01,
      pts: [
        [-0.16, 0.54, 0.18],
        [0.12, 0.72, 0.2],
        [0.22, 0.88, -0.08],
        [-0.12, 1.04, -0.18],
      ],
    },
    {
      mat: 'emCrimson',
      r: 0.008,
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

  // Hovering pearl spheres orbiting the suspended mannequin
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
    f.sphere('pearl_orbs', 'pearlOrb', pr, 8, 6, { p: [px, py, pz] });
  }

  f.groundCenter();
  return f;
}

// ---------------------------------------------------------------------------
// 3. BIO-PLATED BERSERKER (ref-76)
// Heavy teal/violet mottled bio-armor + spiked industrial maul + amber optics
// ---------------------------------------------------------------------------
function buildBioPlatedBerserker() {
  const f = new EnemyForge('bio_plated_berserker');

  // Heavy wide-stance legs (~2.02m tall)
  for (const s of [-1, 1]) {
    f.chamferBox('boots', 'gunmetal', 0.16, 0.12, 0.28, 0.016, { p: [s * 0.21, 0.06, 0.05] });
    f.limb(
      'shins',
      s < 0 ? 'bioTeal' : 'bioViolet',
      [s * 0.2, 0.12, 0],
      [s * 0.21, 0.52, 0.02],
      0.085,
      0.068,
      8,
    );
    f.chamferBox('knee_guards', 'gunmetal', 0.13, 0.12, 0.12, 0.015, { p: [s * 0.21, 0.54, 0.065] });
    f.limb(
      'thighs',
      s < 0 ? 'bioViolet' : 'bioTeal',
      [s * 0.21, 0.54, 0.02],
      [s * 0.17, 0.96, 0],
      0.105,
      0.086,
      8,
    );
  }

  // Broad mottled teal & violet bio-armored torso
  f.chamferBox('pelvis_belt', 'gunmetal', 0.4, 0.16, 0.24, 0.02, { p: [0, 0.98, 0] });
  f.chamferBox('abdomen_core', 'bioViolet', 0.36, 0.24, 0.23, 0.025, { p: [0, 1.18, 0] });
  // Asymmetric mottled teal/violet chest plates + central brass valve
  f.chamferBox('chest_left_teal', 'bioTeal', 0.25, 0.34, 0.27, 0.03, {
    p: [-0.11, 1.44, 0.015],
    r: [0.06, -0.1, 0],
  });
  f.chamferBox('chest_right_violet', 'bioViolet', 0.25, 0.34, 0.27, 0.03, {
    p: [0.11, 1.44, 0.015],
    r: [0.06, 0.1, 0],
  });
  f.cyl('chest_valve', 'bronzeHinge', 0.056, 0.062, 0.06, 10, {
    p: [0, 1.38, 0.145],
    r: [Math.PI / 2, 0, 0],
  });
  f.sphere('chest_core_led', 'emAmber', 0.024, 8, 6, { p: [0, 1.38, 0.175] });
  // Dorsal spinal bio-plates
  for (let i = 0; i < 4; i++) {
    f.chamferBox('dorsal_plates', i % 2 === 0 ? 'bioTeal' : 'bioViolet', 0.24, 0.09, 0.1, 0.014, {
      p: [0, 1.16 + i * 0.12, -0.13],
    });
  }

  // Heavy armored collar, shaved cyber-head, ear-gauges & glowing sodium-amber optics
  f.cyl('neck_collar', 'gunmetal', 0.095, 0.115, 0.12, 10, { p: [0, 1.66, 0.01] });
  f.box('collar_clasp', 'bronzeHinge', 0.09, 0.07, 0.04, { p: [0, 1.66, 0.105] });
  f.sphere('head', 'berserkerSkin', 0.105, 10, 8, { p: [0, 1.82, 0.03], s: [0.88, 1.08, 0.96] });
  for (const s of [-1, 1]) {
    f.sphere('amber_optics', 'emAmber', 0.018, 8, 6, { p: [s * 0.036, 1.835, 0.115] });
    f.cone('ear_gauges', 'bronzeHinge', 0.022, 0.075, 6, {
      p: [s * 0.098, 1.78, 0.01],
      r: [Math.PI, 0, s * 0.18],
    });
  }

  // Asymmetric pauldrons: teal left dome, spiked violet right pauldron + exposed forearm bay
  f.sphere('left_pauldron', 'bioTeal', 0.15, 10, 7, { p: [-0.33, 1.56, 0], s: [1.0, 0.9, 1.15] });
  f.sphere('right_pauldron', 'bioViolet', 0.155, 10, 7, { p: [0.33, 1.56, 0], s: [1.05, 0.95, 1.15] });
  for (let k = 0; k < 4; k++) {
    const a = -0.5 + k * 0.35;
    f.cone('pauldron_spikes', 'titanium', 0.022, 0.095, 6, {
      p: [0.41 + Math.cos(a) * 0.05, 1.66 + Math.sin(a) * 0.04, (k - 1.5) * 0.05],
      r: [0, 0, -0.55],
    });
  }

  // Arms poised holding heavy spiked industrial maul diagonally behind/across shoulders
  f.limb('left_upper_arm', 'bioTeal', [-0.33, 1.5, 0], [-0.42, 1.24, 0.06], 0.068, 0.058, 8);
  f.limb('left_forearm', 'bioTeal', [-0.42, 1.24, 0.06], [-0.36, 1.46, 0.16], 0.06, 0.048, 8);
  f.chamferBox('left_gauntlet', 'gunmetal', 0.09, 0.1, 0.09, 0.012, { p: [-0.35, 1.52, 0.18] });

  f.limb('right_upper_arm', 'bioViolet', [0.33, 1.5, 0], [0.46, 1.32, -0.02], 0.07, 0.06, 8);
  f.limb('right_forearm', 'gunmetal', [0.46, 1.32, -0.02], [0.44, 1.58, -0.08], 0.062, 0.05, 8);
  // Exposed forearm actuator conduit glow
  f.box('forearm_bay_glow', 'emCrimson', 0.028, 0.12, 0.036, { p: [0.49, 1.45, -0.03], r: [0.2, 0, 0] });
  f.chamferBox('right_gauntlet', 'gunmetal', 0.09, 0.1, 0.09, 0.012, { p: [0.44, 1.64, -0.1] });

  // Spiked Industrial Maul slung across shoulders (from [-0.58, 1.44, 0.24] to [0.68, 1.82, -0.22])
  const maulA = [-0.58, 1.44, 0.24];
  const maulB = [0.68, 1.82, -0.22];
  f.limb('maul_shaft', 'gunmetal', maulA, maulB, 0.036, 0.032, 10);
  // Industrial striker barrel on right upper end + T-handle cap on left lower end
  f.limb('maul_striker', 'titanium', [0.18, 1.67, -0.04], [0.64, 1.81, -0.2], 0.056, 0.056, 10);
  f.limb('maul_t_handle', 'gunmetal', [-0.54, 1.45, 0.22], [-0.5, 1.24, 0.25], 0.026, 0.022, 8);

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
      f.cone('maul_spikes', 'titanium', 0.018, 0.068, 5, {
        p: [pos.x, pos.y, pos.z],
        r: [e.x, e.y, e.z],
      });
    }
  }

  // Hanging industrial slurry canisters dangling near right shoulder/maul collar
  for (let c = 0; c < 2; c++) {
    const cx = 0.48 + c * 0.095;
    const cy = 1.9 - c * 0.05;
    const cz = -0.18 - c * 0.04;
    f.cyl('hanging_canisters', 'gunmetal', 0.042, 0.048, 0.17, 8, { p: [cx, cy - 0.14, cz] });
    f.cyl('canister_collars', 'bronzeHinge', 0.048, 0.048, 0.036, 8, { p: [cx, cy - 0.07, cz] });
    f.cone('canister_tips', 'emCyan', 0.03, 0.045, 6, { p: [cx, cy - 0.24, cz], r: [Math.PI, 0, 0] });
  }

  f.groundCenter();
  return f;
}

// ---------------------------------------------------------------------------
// 4. UV GALLERY PERFORMER (ref-41)
// Agile stark-white figure bathed in ultraviolet emissive rim accents
// ---------------------------------------------------------------------------
function buildUvGalleryPerformer() {
  const f = new EnemyForge('uv_gallery_performer');

  // Dynamic arabesque / side-extension contemporary dance pose (~1.76m tall)
  // Planted left support leg
  f.chamferBox('left_foot', 'starkWhiteWear', 0.07, 0.045, 0.18, 0.008, { p: [-0.04, 0.025, 0.04] });
  f.limb('left_shin', 'dancerSkin', [-0.04, 0.04, 0], [-0.05, 0.46, 0.01], 0.048, 0.034, 8);
  f.cyl('left_knee_wrap', 'starkWhiteWear', 0.052, 0.05, 0.11, 8, { p: [-0.05, 0.46, 0.01] });
  f.limb('left_thigh', 'dancerSkin', [-0.05, 0.48, 0.01], [-0.06, 0.88, 0], 0.072, 0.05, 8);

  // High laterally extended right kick leg
  f.limb('right_thigh', 'dancerSkin', [0.06, 0.9, 0], [0.46, 0.98, 0.06], 0.07, 0.05, 8);
  f.cyl('right_thigh_wrap', 'starkWhiteWear', 0.062, 0.058, 0.12, 8, {
    p: [0.32, 0.95, 0.04],
    r: [0, 0, -Math.PI / 2 + 0.18],
  });
  f.limb('right_shin', 'dancerSkin', [0.46, 0.98, 0.06], [0.82, 1.02, 0.1], 0.048, 0.032, 8);
  f.chamferBox('right_foot', 'starkWhiteWear', 0.14, 0.045, 0.065, 0.008, {
    p: [0.88, 1.03, 0.11],
    r: [0, 0, 0.15],
  });

  // Stark white rehearsal shorts + midriff + cropped athletic top
  f.chamferBox('shorts', 'starkWhiteWear', 0.23, 0.2, 0.16, 0.025, {
    p: [0, 0.91, 0],
    r: [0.08, 0, -0.14],
  });
  f.cyl('midriff', 'dancerSkin', 0.082, 0.088, 0.16, 8, { p: [-0.03, 1.08, 0.02], r: [0.16, 0, 0.12] });
  f.chamferBox('rehearsal_top', 'starkWhiteWear', 0.23, 0.21, 0.16, 0.024, {
    p: [-0.05, 1.24, 0.04],
    r: [0.22, -0.12, 0.16],
  });

  // Sculpted head tilted down-left + dark silhouette hair mass
  f.cyl('neck', 'dancerSkin', 0.038, 0.044, 0.11, 8, { p: [-0.07, 1.38, 0.06], r: [0.24, 0, 0.14] });
  f.sphere('head', 'dancerSkin', 0.085, 10, 7, { p: [-0.08, 1.48, 0.09], s: [0.86, 1.04, 0.94] });
  f.sphere('hair_crown', 'obsidian', 0.115, 10, 7, { p: [-0.08, 1.52, 0.07], s: [1.08, 0.95, 1.08] });

  // Sweeping wide-winged arms
  f.limb('left_upper_arm', 'dancerSkin', [-0.16, 1.3, 0.04], [-0.46, 1.42, -0.02], 0.036, 0.028, 8);
  f.limb('left_forearm', 'dancerSkin', [-0.46, 1.42, -0.02], [-0.74, 1.54, 0.04], 0.028, 0.022, 8);
  f.cyl('left_wrist_wrap', 'starkWhiteWear', 0.03, 0.028, 0.08, 8, {
    p: [-0.66, 1.5, 0.02],
    r: [0, 0, -1.16],
  });

  f.limb('right_upper_arm', 'dancerSkin', [0.06, 1.33, 0.04], [0.38, 1.44, -0.04], 0.036, 0.028, 8);
  f.limb('right_forearm', 'dancerSkin', [0.38, 1.44, -0.04], [0.68, 1.56, 0.02], 0.028, 0.022, 8);
  f.cyl('right_wrist_wrap', 'starkWhiteWear', 0.03, 0.028, 0.08, 8, {
    p: [0.6, 1.53, 0],
    r: [0, 0, 1.16],
  });

  // Ultraviolet emissive rim accents along rehearsal gear & projected hexagonal UV glyphs
  f.torus('uv_collar_rim', 'emUv', 0.095, 0.009, 5, 12, {
    p: [-0.05, 1.33, 0.06],
    r: [Math.PI / 2 + 0.22, 0.14, 0],
  });
  f.torus('uv_waist_rim', 'emUv', 0.112, 0.009, 5, 12, {
    p: [0, 0.99, 0.01],
    r: [Math.PI / 2 + 0.08, -0.14, 0],
  });
  f.torus('uv_knee_rim', 'emUv', 0.056, 0.008, 5, 10, {
    p: [-0.05, 0.46, 0.01],
    r: [Math.PI / 2, 0, 0],
  });
  f.torus('uv_kick_rim', 'emUv', 0.066, 0.008, 5, 10, {
    p: [0.32, 0.95, 0.04],
    r: [0, Math.PI / 2, 0],
  });

  // 3 Floating hexagonal ultraviolet projection glyph rings framing the performer (6-segment tori)
  const glyphs = [
    { p: [-0.05, 1.18, -0.14], r: [0.18, 0.22, 0.3], rad: 0.48, tube: 0.01 },
    { p: [0.36, 1.28, 0.12], r: [-0.35, 0.48, 0.1], rad: 0.26, tube: 0.008 },
    { p: [-0.42, 0.86, 0.14], r: [0.42, -0.32, 0.2], rad: 0.24, tube: 0.008 },
  ];
  for (const g of glyphs) {
    f.torus('uv_hex_glyphs', 'emUv', g.rad, g.tube, 4, 6, { p: g.p, r: g.r });
  }

  f.groundCenter();
  return f;
}

// ---------------------------------------------------------------------------
// 5. SHADOW DOUBLE WALKER (ref-46)
// Razor-sharp pitch-black monolithic silhouette with white geometric projection bands
// ---------------------------------------------------------------------------
function buildShadowDoubleWalker() {
  const f = new EnemyForge('shadow_double_walker');

  // Crisp mid-stride pitch-black silhouette (~1.86m tall)
  // Striding forward left leg & trailing right leg
  f.chamferBox('left_boot', 'voidBlack', 0.1, 0.075, 0.26, 0.008, {
    p: [-0.11, 0.04, 0.32],
    r: [0.12, 0, 0],
  });
  f.limb('left_shin', 'voidBlack', [-0.11, 0.07, 0.28], [-0.11, 0.48, 0.16], 0.064, 0.048, 8);
  f.limb('left_thigh', 'voidBlack', [-0.11, 0.48, 0.16], [-0.1, 0.92, 0.02], 0.082, 0.066, 8);

  f.chamferBox('right_boot', 'voidBlack', 0.1, 0.075, 0.26, 0.008, {
    p: [0.11, 0.06, -0.26],
    r: [-0.28, 0, 0],
  });
  f.limb('right_shin', 'voidBlack', [0.11, 0.08, -0.24], [0.11, 0.46, -0.1], 0.064, 0.048, 8);
  f.limb('right_thigh', 'voidBlack', [0.11, 0.46, -0.1], [0.1, 0.92, 0.02], 0.082, 0.066, 8);

  // Monolithic tailored black coat torso & sculpted angular shoulders
  f.chamferBox('coat_pelvis', 'voidBlack', 0.32, 0.26, 0.22, 0.015, { p: [0, 0.94, 0.01], r: [0.08, 0, 0] });
  f.chamferBox('coat_torso', 'voidBlack', 0.38, 0.48, 0.22, 0.018, { p: [0, 1.3, 0.03], r: [0.08, 0, 0] });
  f.chamferBox('coat_collar', 'voidBlack', 0.2, 0.11, 0.18, 0.01, { p: [0, 1.56, 0.04] });

  // Angular head + razor-thin dark reflective shades
  f.cyl('neck', 'voidBlack', 0.048, 0.056, 0.1, 8, { p: [0, 1.62, 0.05] });
  f.chamferBox('head', 'voidBlack', 0.145, 0.2, 0.175, 0.022, { p: [0, 1.74, 0.06], r: [0.06, 0, 0] });
  f.box('visor_shades', 'obsidian', 0.155, 0.036, 0.05, { p: [0, 1.755, 0.14] });

  // Swinging arms in stride (left trailing, right forward)
  f.limb('left_arm', 'voidBlack', [-0.23, 1.48, 0.02], [-0.26, 1.18, -0.12], 0.052, 0.042, 8);
  f.limb('left_forearm', 'voidBlack', [-0.26, 1.18, -0.12], [-0.25, 0.92, -0.2], 0.042, 0.034, 8);
  f.limb('right_arm', 'voidBlack', [0.23, 1.48, 0.04], [0.26, 1.18, 0.16], 0.052, 0.042, 8);
  f.limb('right_forearm', 'voidBlack', [0.26, 1.18, 0.16], [0.24, 0.98, 0.3], 0.042, 0.034, 8);

  // Crisp white geometric projection bands slicing across legs, torso & visor rim (ref-46)
  const bands = [
    { p: [-0.11, 0.28, 0.22], r: [0.35, 0.2, 0.45], s: [0.15, 0.022, 0.16] },
    { p: [-0.11, 0.54, 0.14], r: [0.15, -0.2, 0.5], s: [0.16, 0.024, 0.18] },
    { p: [0.11, 0.36, -0.14], r: [-0.28, 0.1, -0.45], s: [0.15, 0.022, 0.17] },
    { p: [0.11, 0.68, -0.04], r: [-0.18, -0.25, -0.4], s: [0.17, 0.024, 0.18] },
    { p: [0, 1.04, 0.02], r: [0.1, 0.15, 0.32], s: [0.36, 0.024, 0.24] },
    { p: [0, 1.32, 0.035], r: [0.08, -0.12, -0.36], s: [0.4, 0.024, 0.24] },
    { p: [0, 1.755, 0.166], r: [0, 0, 0], s: [0.145, 0.012, 0.012] },
  ];
  for (const b of bands) {
    f.box('projection_bands', 'emProjectionWhite', b.s[0], b.s[1], b.s[2], { p: b.p, r: b.r });
  }

  // Offset planar shadow-double silhouette & intersecting geometric projection lattice lines behind stride
  f.chamferBox('shadow_double_torso', 'shadowDouble', 0.32, 0.88, 0.025, 0.008, {
    p: [-0.28, 1.18, -0.34],
    r: [0.06, 0.22, -0.04],
  });
  f.chamferBox('shadow_double_head', 'shadowDouble', 0.14, 0.2, 0.025, 0.01, {
    p: [-0.26, 1.74, -0.34],
    r: [0.06, 0.22, -0.04],
  });
  for (const [bx, by, bz, rz, len] of [
    [0, 0.016, 0, 0.35, 0.96],
    [0, 0.016, 0, -0.55, 0.92],
    [-0.24, 0.96, -0.32, 0.65, 0.68],
    [-0.24, 1.42, -0.32, -0.45, 0.64],
  ]) {
    f.box('projection_grid_lines', 'emProjectionWhite', len, 0.014, 0.018, {
      p: [bx, by, bz],
      r: [by < 0.05 ? Math.PI / 2 : 0, 0, rz],
    });
  }

  f.groundCenter();
  return f;
}

// ---------------------------------------------------------------------------
// Export via Three.js GLTFExporter -> gltf-transform optimize -> validate
// ---------------------------------------------------------------------------
const BUILDERS = [
  buildPorcelainAndroid,
  buildCrimsonThreadMannequin,
  buildBioPlatedBerserker,
  buildUvGalleryPerformer,
  buildShadowDoubleWalker,
];

function exportGlbBuffer(scene) {
  const exporter = new GLTFExporter();
  return new Promise((resolve, reject) => {
    exporter.parse(
      scene,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(Buffer.from(result));
        } else {
          reject(new Error('Expected binary ArrayBuffer from GLTFExporter'));
        }
      },
      reject,
      { binary: true },
    );
  });
}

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
  const scene = forge.buildScene();
  const rawBuf = await exportGlbBuffer(scene);
  const rawPath = path.join(tmpDir, `${forge.id}.raw.glb`);
  const outPath = path.join(OUT_DIR, `${forge.id}.glb`);
  fs.writeFileSync(rawPath, rawBuf);

  // Dispose Three.js geometries and materials
  scene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) m.dispose();
      } else {
        obj.material.dispose();
      }
    }
  });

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

  const finalDoc = await io.read(outPath);
  const report = inspect(finalDoc);
  const tris = Math.round(report.scenes.properties.reduce((sum, s) => sum + s.renderVertexCount / 3, 0));
  const materials = report.materials.properties.length;
  const bytes = fs.statSync(outPath).size;
  const kb = (bytes / 1024).toFixed(2);
  const bboxMin = report.scenes.properties[0]?.bboxMin ?? [0, 0, 0];
  const bboxMax = report.scenes.properties[0]?.bboxMax ?? [0, 0, 0];

  if (tris > TRI_BUDGET) {
    throw new Error(`${forge.id}: ${tris} tris exceeds budget (${TRI_BUDGET})`);
  }

  results.push({ id: forge.id, tris, kb, bytes, materials, bboxMin, bboxMax, valid });
  console.log(
    `[forge-c] ${forge.id}.glb | ${tris}/${TRI_BUDGET} tris | ${kb} KB | ${materials} mats | y=[${bboxMin[1].toFixed(3)}, ${bboxMax[1].toFixed(3)}] | valid=${valid}`,
  );
}

console.log(`\n[forge-c] Successfully forged and validated ${results.length} enemy GLBs.`);
