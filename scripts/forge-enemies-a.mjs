#!/usr/bin/env node
/**
 * Deterministic Sci-Fi Enemy GLB Forge (Batch A) for Collex.
 *
 * Generates 6 validated, Meshopt-compressed enemy GLBs under public/assets/enemies/:
 *  - medusa_drone.glb          (ref-26: translucent milky-white bell + trailing tendrils + crimson CV tracking frame)
 *  - wire_scribble_phantom.glb (ref-42: angular wireframe-looped cyan/white phantom torso & limbs)
 *  - chrome_mylar_tripod.glb   (ref-43: glossy chrome balloon dome + 3 articulated ribbon legs)
 *  - cortex_walker.glb         (ref-44: heavy industrial bipedal walker + clear glass cortex canopy)
 *  - crt_goggle_automaton.glb  (ref-45: CRT shoulder monitors + twin lens goggles + wire-cage skull)
 *  - winged_eye_swarm.glb      (ref-47: sleek geometric winged single-eye drone for instanced swarms)
 *
 * Uses Three.js GLTFExporter + @gltf-transform/cli (`optimize --compress meshopt`, `validate`).
 * Every asset follows MOOD.md & DESIGN.md (zero medieval shapes, <= 4,000 tris each, +Y up, +Z front).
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
const MAX_TRIS = 4000;

// ---------------------------------------------------------------------------
// Deterministic Hard-Surface Geometry Builder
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

  cone(part, mat, r, h, seg = 10, xform) {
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

  extrude(part, mat, pts, depth, bevel = 0, xform) {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 6,
    });
    g.translate(0, 0, -depth / 2);
    return this.add(part, mat, g, xform);
  }

  tube(part, mat, pts, radius, tubularSeg = 14, radialSeg = 5, closed = false, xform) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return this.add(part, mat, new THREE.TubeGeometry(curve, tubularSeg, radius, radialSeg, closed), xform);
  }

  strut(part, mat, a, b, r, seg = 6) {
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
// 1. medusa_drone (ref-26: smoky bio-membrane bell + bone-ash tendrils + crimson CV box)
// ---------------------------------------------------------------------------
function buildMedusaDrone() {
  const f = new EnemyForge('medusa_drone');

  // Sculpted undulating outer smoked bio-membrane bell dome
  const outerBellGeo = new THREE.SphereGeometry(0.48, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const pos = outerBellGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const angle = Math.atan2(z, x);
    const rimFrac = Math.min(1, r / 0.48);
    const wave = 1 + 0.16 * rimFrac * Math.cos(angle * 6);
    const skirtDip = -0.055 * rimFrac * Math.sin(angle * 6 + 0.6);
    pos.setXYZ(i, x * wave, y * 0.68 + skirtDip, z * wave);
  }
  outerBellGeo.computeVertexNormals();
  f.add('bell_dome', 'medusaMembrane', outerBellGeo, { p: [0, 1.24, 0] });

  const skirtGeo = new THREE.TorusGeometry(0.43, 0.045, 7, 22);
  const sp = skirtGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i);
    const y = sp.getY(i);
    const z = sp.getZ(i);
    const a = Math.atan2(y, x);
    const lobe = 1 + 0.13 * Math.cos(a * 6);
    sp.setXYZ(i, x * lobe, y * lobe, z + 0.04 * Math.sin(a * 6));
  }
  skirtGeo.computeVertexNormals();
  f.add('bell_ruffle', 'medusaMembrane', skirtGeo, { p: [0, 1.15, 0], r: [Math.PI / 2, 0, 0] });

  // Inner denser bone-ash manubrium & radial core housing
  f.lathe(
    'inner_umbrella',
    'ashTendril',
    [
      [0.01, 0.28],
      [0.16, 0.26],
      [0.24, 0.14],
      [0.12, 0.05],
      [0.09, -0.14],
      [0.03, -0.24],
    ],
    14,
    { p: [0, 1.16, 0] },
  );

  // Dark iron internal core collar + pinpoint restrained telemetry flare
  f.icosahedron('core_bezel', 'oxidizedIron', 0.085, 0, { p: [0, 1.2, 0.04] });
  f.icosahedron('core_flare', 'emIce', 0.048, 1, { p: [0, 1.2, 0.075] });
  f.box('core_flare_rays', 'emIce', 0.22, 0.01, 0.01, { p: [0, 1.2, 0.1] });
  f.box('core_flare_rays', 'emIce', 0.01, 0.22, 0.01, { p: [0, 1.2, 0.1] });

  // 6 Sinuous helical oral arms + 4 fine trailing outer tentacles down to y = 0
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const pts = [];
    for (let s = 0; s <= 5; s++) {
      const t = s / 5;
      const rad = 0.14 + Math.sin(t * Math.PI * 1.4) * 0.09;
      const ang = a + t * (i % 2 === 0 ? 1.5 : -1.3);
      pts.push([Math.cos(ang) * rad, 1.08 - t * 1.04, Math.sin(ang) * rad]);
    }
    f.tube('oral_tendrils', 'ashTendril', pts, 0.024, 12, 5);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const pts = [
      [Math.cos(a) * 0.36, 1.14, Math.sin(a) * 0.36],
      [Math.cos(a + 0.25) * 0.42, 0.82, Math.sin(a + 0.25) * 0.42],
      [Math.cos(a - 0.15) * 0.28, 0.45, Math.sin(a - 0.15) * 0.28],
      [Math.cos(a + 0.1) * 0.22, 0.14, Math.sin(a + 0.1) * 0.22],
    ];
    f.tube('outer_filaments', 'medusaMembrane', pts, 0.01, 10, 4);
  }

  // Razor-thin arterial crimson CV tracking bounding frames
  const fw = 0.56;
  const fh = 0.34;
  const fy = 1.24;
  const fz = 0.46;
  const bt = 0.008;
  f.box('cv_frame_main', 'emCrimson', fw * 2, bt, bt, { p: [0, fy + fh, fz] });
  f.box('cv_frame_main', 'emCrimson', fw * 2, bt, bt, { p: [0, fy - fh, fz] });
  f.box('cv_frame_main', 'emCrimson', bt, fh * 2, bt, { p: [-fw, fy, fz] });
  f.box('cv_frame_main', 'emCrimson', bt, fh * 2, bt, { p: [fw, fy, fz] });
  for (const sx of [-1, 1]) {
    f.box('cv_depth_ticks', 'emCrimson', bt, bt, 0.22, { p: [sx * fw, fy + fh, fz - 0.11] });
    f.box('cv_depth_ticks', 'emCrimson', bt, bt, 0.22, { p: [sx * fw, fy - fh, fz - 0.11] });
  }
  const sw = 0.18;
  const sy = 0.46;
  const sz = 0.28;
  f.box('cv_frame_sub', 'emCrimson', sw * 2, bt, bt, { p: [0, sy + sw, sz] });
  f.box('cv_frame_sub', 'emCrimson', sw * 2, bt, bt, { p: [0, sy - sw, sz] });
  f.box('cv_frame_sub', 'emCrimson', bt, sw * 2, bt, { p: [-sw, sy, sz] });
  f.box('cv_frame_sub', 'emCrimson', bt, sw * 2, bt, { p: [sw, sy, sz] });

  return f;
}

// ---------------------------------------------------------------------------
// 2. wire_scribble_phantom (ref-42: tarnished iron & chalk wire tangle + sparse telemetry)
// ---------------------------------------------------------------------------
function buildWireScribblePhantom() {
  const f = new EnemyForge('wire_scribble_phantom');

  f.icosahedron('void_head', 'voidSoot', 0.15, 1, { p: [0, 1.78, 0.04], s: [0.85, 1.15, 0.92] });
  f.cyl('void_neck', 'voidSoot', 0.055, 0.07, 0.2, 6, { p: [0, 1.56, 0.01] });
  f.chamferBox('void_torso', 'charredObsidian', 0.42, 0.56, 0.22, 0.03, { p: [0, 1.18, 0] });
  for (const s of [-1, 1]) {
    f.cyl('void_arms', 'voidSoot', 0.045, 0.032, 0.56, 6, {
      p: [s * 0.34, 1.15, 0.08],
      r: [-0.25, 0, -s * 0.22],
    });
    f.cyl('void_legs', 'voidSoot', 0.058, 0.038, 0.84, 6, {
      p: [s * 0.15, 0.45, s * 0.05],
      r: [s * 0.12, 0, -s * 0.06],
    });
  }

  // Pinpoint arterial crimson optic glints buried inside facial wire tangle
  for (const s of [-1, 1]) {
    f.sphere('optic_glint', 'emCrimson', 0.02, 6, 4, { p: [s * 0.065, 1.81, 0.15] });
  }

  // Mostly physical tarnished steel & chalk-ash wire coils + only sparse restrained cyan telemetry loops
  const loops = [
    {
      mat: 'emCyan',
      r: 0.008,
      pts: [
        [-0.14, 1.72, 0.12],
        [-0.17, 1.93, 0.04],
        [0.02, 2.02, -0.04],
        [0.18, 1.9, 0.06],
        [0.12, 1.7, 0.15],
        [-0.08, 1.66, 0.16],
      ],
      closed: true,
    },
    {
      mat: 'chalkAsh',
      r: 0.0085,
      pts: [
        [-0.16, 1.84, -0.06],
        [-0.06, 1.99, 0.12],
        [0.15, 1.94, 0.08],
        [0.16, 1.76, -0.1],
        [-0.04, 1.72, -0.14],
      ],
      closed: true,
    },
    {
      mat: 'scarredSteel',
      r: 0.0085,
      pts: [
        [0, 2.01, 0.08],
        [0.13, 1.86, 0.16],
        [-0.02, 1.67, 0.17],
        [-0.15, 1.82, 0.13],
      ],
      closed: true,
    },
    {
      mat: 'chalkAsh',
      r: 0.008,
      pts: [
        [0.14, 1.83, 0.01],
        [0.25, 1.88, -0.03],
        [0.26, 1.75, -0.04],
        [0.15, 1.71, 0.02],
      ],
      closed: true,
    },
    {
      mat: 'scarredSteel',
      r: 0.009,
      pts: [
        [-0.12, 1.69, 0.08],
        [-0.08, 1.54, 0.11],
        [0.08, 1.58, -0.09],
        [0.11, 1.46, 0.09],
        [-0.1, 1.44, -0.06],
      ],
      closed: false,
    },
    {
      mat: 'chalkAsh',
      r: 0.011,
      pts: [
        [-0.44, 1.38, 0.04],
        [-0.22, 1.5, 0.14],
        [0.14, 1.32, -0.13],
        [0.44, 1.42, 0.02],
        [0.26, 1.24, 0.16],
        [-0.2, 1.18, -0.14],
      ],
      closed: true,
    },
    {
      mat: 'emCyan',
      r: 0.0085,
      pts: [
        [-0.4, 1.42, -0.06],
        [-0.04, 1.47, 0.17],
        [0.41, 1.39, -0.05],
        [0.28, 1.14, -0.14],
        [0.0, 1.02, 0.16],
        [-0.3, 1.16, 0.14],
      ],
      closed: true,
    },
    {
      mat: 'scarredSteel',
      r: 0.0095,
      pts: [
        [-0.24, 1.26, 0.14],
        [0.24, 1.14, 0.15],
        [0.18, 0.92, -0.13],
        [-0.22, 1.02, -0.12],
        [-0.16, 0.86, 0.14],
        [0.2, 0.88, 0.12],
      ],
      closed: true,
    },
    {
      mat: 'chalkAsh',
      r: 0.009,
      pts: [
        [0.26, 1.3, -0.1],
        [-0.22, 1.18, 0.15],
        [0.21, 0.98, 0.15],
        [-0.2, 0.88, -0.12],
      ],
      closed: false,
    },
  ];

  for (const s of [-1, 1]) {
    loops.push({
      mat: 'scarredSteel',
      r: 0.0095,
      pts: [
        [s * 0.32, 1.42, 0.04],
        [s * 0.48, 1.24, 0.14],
        [s * 0.36, 1.08, 0.02],
        [s * 0.5, 0.9, 0.24],
        [s * 0.4, 0.78, 0.32],
      ],
      closed: false,
    });
    loops.push({
      mat: 'chalkAsh',
      r: 0.0085,
      pts: [
        [s * 0.38, 1.38, -0.06],
        [s * 0.46, 1.16, -0.04],
        [s * 0.48, 0.96, 0.16],
        [s * 0.44, 0.76, 0.28],
      ],
      closed: false,
    });
    const zLead = s * 0.12;
    loops.push({
      mat: 'scarredSteel',
      r: 0.01,
      pts: [
        [s * 0.16, 0.9, 0],
        [s * 0.24, 0.64, zLead + 0.09],
        [s * 0.12, 0.42, zLead - 0.06],
        [s * 0.21, 0.18, zLead + 0.08],
        [s * 0.16, 0.01, zLead + 0.14],
        [s * 0.1, 0.01, zLead - 0.08],
      ],
      closed: false,
    });
    loops.push({
      mat: 'chalkAsh',
      r: 0.0085,
      pts: [
        [s * 0.12, 0.86, 0.08],
        [s * 0.18, 0.54, zLead - 0.07],
        [s * 0.22, 0.26, zLead + 0.06],
        [s * 0.15, 0.02, zLead + 0.02],
      ],
      closed: false,
    });
  }

  for (const loop of loops) {
    f.tube('wire_scribbles', loop.mat, loop.pts, loop.r, 14, 4, loop.closed);
  }

  return f;
}

// ---------------------------------------------------------------------------
// 3. chrome_mylar_tripod (ref-43: weathered hammered zinc dome + corroded ochre cap + 3 ribbon legs)
// ---------------------------------------------------------------------------
function buildChromeMylarTripod() {
  const f = new EnemyForge('chrome_mylar_tripod');

  f.lathe(
    'balloon_dome',
    'weatheredZinc',
    [
      [0.02, 0.96],
      [0.18, 1.02],
      [0.34, 1.16],
      [0.44, 1.38],
      [0.46, 1.58],
      [0.42, 1.78],
      [0.33, 1.94],
    ],
    22,
  );

  f.lathe(
    'balloon_crown',
    'corrodedOchre',
    [
      [0.33, 1.94],
      [0.24, 2.06],
      [0.12, 2.13],
      [0.0, 2.15],
    ],
    22,
  );

  f.torus('equator_collar', 'tarnishedTitanium', 0.462, 0.022, 6, 22, {
    p: [0, 1.56, 0],
    r: [Math.PI / 2, 0, 0],
  });
  f.cyl('lower_hub', 'oxidizedIron', 0.16, 0.11, 0.16, 12, { p: [0, 0.92, 0] });
  f.cone('thruster_eye', 'emCrimson', 0.048, 0.08, 10, {
    p: [0, 0.82, 0],
    r: [Math.PI, 0, 0],
  });

  // Twin recessed dark glass sensor apertures with razor-thin cyan slit
  for (const s of [-1, 1]) {
    f.chamferBox('eye_bezel', 'oxidizedIron', 0.13, 0.12, 0.06, 0.01, {
      p: [s * 0.16, 1.58, 0.43],
      r: [0, s * 0.34, 0],
    });
    f.box('eye_glass', 'darkGlass', 0.09, 0.075, 0.036, {
      p: [s * 0.164, 1.58, 0.44],
      r: [0, s * 0.34, 0],
    });
    f.box('eye_aperture', 'emCyan', 0.068, 0.02, 0.042, {
      p: [s * 0.166, 1.58, 0.448],
      r: [0, s * 0.34, 0],
    });
    f.cyl('side_valves', 'tarnishedTitanium', 0.032, 0.04, 0.09, 8, {
      p: [s * 0.48, 1.56, 0],
      r: [0, 0, -s * (Math.PI / 2)],
    });
  }

  const legAngles = [Math.PI * 0.3, Math.PI * 0.7, Math.PI * 1.5];
  for (const ang of legAngles) {
    const cx = Math.cos(ang);
    const cz = Math.sin(ang);
    const yaw = Math.atan2(cx, cz);

    f.chamferBox('leg_mounts', 'oxidizedIron', 0.11, 0.14, 0.09, 0.012, {
      p: [cx * 0.38, 1.24, cz * 0.38],
      r: [0, yaw, 0],
    });

    const kneeR = 0.56;
    const kneeY = 0.68;
    f.box('ribbon_upper', 'scarredSteel', 0.1, 0.62, 0.024, {
      p: [cx * 0.47, 0.96, cz * 0.47],
      r: [0.3, yaw, 0],
    });
    f.box('ribbon_ribs', 'weatheredZinc', 0.028, 0.54, 0.032, {
      p: [cx * 0.47, 0.96, cz * 0.47],
      r: [0.3, yaw, 0],
    });

    f.cyl('knee_joints', 'oxidizedIron', 0.042, 0.042, 0.13, 10, {
      p: [cx * kneeR, kneeY, cz * kneeR],
      r: [0, yaw, Math.PI / 2],
    });

    const footR = 0.64;
    f.box('ribbon_lower', 'scarredSteel', 0.082, 0.6, 0.02, {
      p: [cx * 0.6, 0.39, cz * 0.6],
      r: [0.13, yaw, 0],
    });
    f.extrude(
      'ribbon_feet',
      'weatheredZinc',
      [
        [-0.065, 0.07],
        [0.0, 0.18],
        [0.065, 0.07],
        [0.0, 0.0],
      ],
      0.024,
      0.004,
      { p: [cx * footR, 0.0, cz * footR], r: [0.06, yaw, 0] },
    );
  }

  return f;
}

// ---------------------------------------------------------------------------
// 4. cortex_walker (ref-44: oxidized iron bipedal walker + smoked glass cortex canopy)
// ---------------------------------------------------------------------------
function buildCortexWalker() {
  const f = new EnemyForge('cortex_walker');

  for (const s of [-1, 1]) {
    const lx = s * 0.44;
    f.cyl('ankle_hub', 'oxidizedIron', 0.12, 0.14, 0.14, 10, { p: [lx, 0.15, 0] });
    for (const [fx, fz] of [
      [0, 0.28],
      [-0.18, -0.2],
      [0.18, -0.2],
    ]) {
      f.strut('foot_struts', 'tarnishedTitanium', [lx, 0.16, 0], [lx + fx, 0.06, fz], 0.042, 6);
      f.cyl('foot_pads', 'oxidizedIron', 0.105, 0.125, 0.06, 10, { p: [lx + fx, 0.03, fz] });
    }

    f.chamferBox('leg_shins', 'oxidizedIron', 0.15, 0.52, 0.18, 0.015, {
      p: [lx, 0.44, -0.04],
      r: [-0.22, 0, 0],
    });
    f.cyl('leg_pistons', 'scarredSteel', 0.028, 0.028, 0.48, 8, {
      p: [lx + s * 0.09, 0.45, 0.06],
      r: [-0.12, 0, 0],
    });

    f.cyl('knee_drums', 'tarnishedTitanium', 0.13, 0.13, 0.16, 12, {
      p: [lx, 0.72, -0.1],
      r: [0, 0, Math.PI / 2],
    });
    f.chamferBox('leg_thighs', 'wetConcrete', 0.18, 0.46, 0.22, 0.02, {
      p: [lx, 0.94, 0.02],
      r: [0.34, 0, 0],
    });
    f.cyl('hip_drums', 'oxidizedIron', 0.17, 0.17, 0.18, 14, {
      p: [lx + s * 0.05, 1.18, 0.08],
      r: [0, 0, Math.PI / 2],
    });
    f.cyl('hip_caps', 'corrodedCopper', 0.075, 0.075, 0.21, 10, {
      p: [lx + s * 0.05, 1.18, 0.08],
      r: [0, 0, Math.PI / 2],
    });
  }

  f.chamferBox('pelvis_unit', 'wetConcrete', 0.62, 0.34, 0.56, 0.03, { p: [0, 1.14, 0.02] });
  f.box('pelvis_grille', 'oxidizedIron', 0.38, 0.22, 0.06, { p: [0, 1.13, 0.29] });

  f.chamferBox('cockpit_hull', 'oxidizedIron', 0.92, 0.54, 0.86, 0.045, { p: [0, 1.56, 0.04] });
  f.chamferBox('cockpit_rim', 'scarredSteel', 0.98, 0.1, 0.92, 0.02, { p: [0, 1.84, 0.04] });
  f.box('front_vent', 'charredObsidian', 0.32, 0.24, 0.08, { p: [0, 1.56, 0.46] });

  for (const s of [-1, 1]) {
    f.cyl('side_pods', 'wetConcrete', 0.22, 0.22, 0.18, 12, {
      p: [s * 0.54, 1.58, -0.02],
      r: [0, 0, Math.PI / 2],
    });
    f.cyl('side_pod_rings', 'scarredSteel', 0.14, 0.14, 0.21, 10, {
      p: [s * 0.54, 1.58, -0.02],
      r: [0, 0, Math.PI / 2],
    });
    f.sphere('chassis_lamps', 'emCyan', 0.03, 8, 6, { p: [s * 0.36, 1.38, 0.46] });
  }

  f.chamferBox('backpack', 'oxidizedIron', 0.56, 0.56, 0.28, 0.03, { p: [0, 1.72, -0.48] });
  for (const s of [-1, 1]) {
    f.tube(
      'umbilical_hoses',
      'scarredSteel',
      [
        [s * 0.2, 1.92, -0.44],
        [s * 0.32, 2.08, -0.24],
        [s * 0.26, 1.94, -0.06],
      ],
      0.045,
      10,
      6,
    );
  }

  const brainLobes = [
    [-0.14, 1.98, 0.02, 0.22],
    [0.14, 1.98, 0.02, 0.22],
    [-0.12, 1.96, -0.14, 0.17],
    [0.12, 1.96, -0.14, 0.17],
    [0.0, 2.04, 0.12, 0.16],
    [-0.16, 1.92, 0.16, 0.14],
    [0.16, 1.92, 0.16, 0.14],
  ];
  for (const [bx, by, bz, br] of brainLobes) {
    f.icosahedron('cortex_brain', 'visceralSinew', br, 1, { p: [bx, by, bz], s: [1.05, 0.88, 1.12] });
  }
  for (const s of [-1, 1]) {
    f.sphere('cortex_optics', 'emCyan', 0.036, 8, 6, { p: [s * 0.11, 1.92, 0.28] });
    f.cyl('horn_ports', 'tarnishedTitanium', 0.078, 0.078, 0.08, 10, {
      p: [s * 0.25, 1.64, 0.45],
      r: [Math.PI / 2, 0, 0],
    });
    f.tube(
      'cortex_tendrils',
      'visceralSinew',
      [
        [s * 0.24, 1.66, 0.36],
        [s * 0.28, 1.68, 0.56],
        [s * 0.25, 1.84, 0.68],
      ],
      0.044,
      10,
      6,
    );
  }

  f.sphere('glass_canopy', 'smokedGlass', 0.45, 18, 10, {
    p: [0, 1.86, 0.02],
    r: [0.16, 0, 0],
    s: [1.02, 1.08, 1.12],
  });
  f.torus('canopy_arch', 'tarnishedTitanium', 0.46, 0.022, 6, 18, {
    p: [0, 1.88, 0.02],
    r: [Math.PI / 2 + 0.16, 0, 0],
  });

  return f;
}

// ---------------------------------------------------------------------------
// 5. crt_goggle_automaton (ref-45: grimy CRT shoulder monitors + smoked goggles + rusted wire skull)
// ---------------------------------------------------------------------------
function buildCrtGoggleAutomaton() {
  const f = new EnemyForge('crt_goggle_automaton');

  for (const s of [-1, 1]) {
    f.chamferBox('scrap_feet', 'oxidizedIron', 0.18, 0.09, 0.28, 0.012, { p: [s * 0.22, 0.045, 0.05] });
    f.cyl('leg_pipes', 'burntRust', 0.052, 0.062, 0.72, 8, {
      p: [s * 0.22, 0.42, 0],
      r: [0.06, 0, -s * 0.05],
    });
    f.cyl('knee_drums', 'tarnishedTitanium', 0.075, 0.075, 0.12, 8, {
      p: [s * 0.2, 0.78, 0.03],
      r: [0, 0, Math.PI / 2],
    });
    f.cyl('thigh_pipes', 'oxidizedIron', 0.058, 0.05, 0.46, 8, {
      p: [s * 0.18, 1.0, -0.02],
      r: [-0.08, 0, s * 0.05],
    });
    f.cyl('arm_pipes', 'oxidizedIron', 0.042, 0.034, 0.62, 8, {
      p: [s * 0.38, 1.12, 0.08],
      r: [-0.26, 0, -s * 0.14],
    });
    f.chamferBox('clamp_hands', 'charredObsidian', 0.09, 0.13, 0.12, 0.01, {
      p: [s * 0.44, 0.8, 0.18],
    });
  }

  f.chamferBox('pelvis', 'oxidizedIron', 0.46, 0.18, 0.28, 0.02, { p: [0, 1.16, 0] });
  f.cyl('torso_boiler', 'burntRust', 0.2, 0.22, 0.48, 10, { p: [0, 1.4, -0.02] });
  f.cyl('chest_canister', 'bakeliteGrime', 0.085, 0.085, 0.26, 8, {
    p: [-0.14, 1.38, 0.18],
    r: [0.22, 0, 0.28],
  });
  f.cyl('neck_spine', 'tarnishedTitanium', 0.075, 0.085, 0.34, 8, {
    p: [0, 1.68, 0.02],
    r: [0.22, 0, -0.14],
  });
  f.tube(
    'copper_conduit',
    'corrodedCopper',
    [
      [-0.24, 1.24, 0.16],
      [0.02, 1.42, 0.24],
      [0.24, 1.54, 0.06],
      [0.08, 1.72, -0.12],
    ],
    0.018,
    12,
    5,
  );

  for (const s of [-1, 1]) {
    const mx = s * 0.44;
    const my = 1.54;
    const mz = -0.06;
    const rotY = s * 0.25;
    const rotZ = -s * 0.14;
    f.strut('crt_brackets', 'oxidizedIron', [s * 0.18, 1.48, -0.04], [mx, my - 0.1, mz], 0.028, 6);
    f.chamferBox('crt_housing', 'bakeliteGrime', 0.28, 0.25, 0.24, 0.02, {
      p: [mx, my, mz],
      r: [0.08, rotY, rotZ],
    });
    f.cone('crt_rear_neck', 'bakeliteGrime', 0.09, 0.18, 8, {
      p: [mx - Math.sin(rotY) * 0.14, my - 0.02, mz - Math.cos(rotY) * 0.14],
      r: [-Math.PI / 2, 0, -rotY],
    });
    f.box('crt_screen', 'crtMonitor', 0.21, 0.18, 0.03, {
      p: [mx + Math.sin(rotY) * 0.115, my, mz + Math.cos(rotY) * 0.115],
      r: [0.08, rotY, rotZ],
    });
  }

  const hx = 0.04;
  const hy = 1.98;
  const hz = 0.08;
  f.torus('skull_cage', 'oxidizedIron', 0.23, 0.014, 5, 18, { p: [hx, hy, hz], r: [0.1, 0.2, 0] });
  f.torus('skull_cage', 'oxidizedIron', 0.23, 0.014, 5, 18, {
    p: [hx, hy, hz],
    r: [0.1, Math.PI / 2 + 0.2, 0],
  });
  f.torus('skull_cage', 'oxidizedIron', 0.23, 0.014, 5, 18, {
    p: [hx, hy, hz],
    r: [Math.PI / 2 - 0.12, 0.1, 0.15],
  });
  f.torus('skull_cage', 'oxidizedIron', 0.18, 0.012, 5, 16, {
    p: [hx, hy + 0.12, hz - 0.02],
    r: [Math.PI / 2 - 0.12, 0, 0],
  });

  f.box('skull_innards', 'bakeliteGrime', 0.18, 0.15, 0.16, {
    p: [hx - 0.02, hy + 0.05, hz - 0.04],
    r: [0.15, 0.4, -0.2],
  });
  f.box('skull_led', 'emAmber', 0.032, 0.032, 0.032, { p: [hx + 0.08, hy + 0.12, hz + 0.05] });

  f.lathe(
    'dish_ear',
    'scarredSteel',
    [
      [0.01, 0.0],
      [0.08, 0.015],
      [0.14, 0.055],
    ],
    12,
    { p: [hx - 0.24, hy - 0.02, hz - 0.04], r: [0, 0, Math.PI / 2 - 0.2] },
  );

  f.chamferBox('jaw_frame', 'oxidizedIron', 0.22, 0.11, 0.18, 0.01, {
    p: [hx, hy - 0.24, hz + 0.11],
    r: [0.18, 0, -0.08],
  });
  for (let t = -2; t <= 2; t++) {
    f.box('skull_teeth', 'bonePorcelain', 0.032, 0.055, 0.034, {
      p: [hx + t * 0.04, hy - 0.16, hz + 0.185],
    });
  }

  for (const s of [-1, 1]) {
    const gx = hx + s * 0.135;
    const gy = hy + 0.01;
    const gz = hz + 0.19;
    f.torus('goggle_bezels', 'tarnishedTitanium', 0.115, 0.022, 6, 16, {
      p: [gx, gy, gz],
      r: [0, s * 0.24, 0],
    });
    f.sphere('goggle_lenses', 'darkGlass', 0.1, 12, 8, {
      p: [gx, gy, gz - 0.01],
      s: [1.0, 1.0, 0.65],
    });
    f.sphere('goggle_iris_pip', 'emCyan', 0.022, 6, 5, { p: [gx, gy, gz + 0.042] });
  }

  // Two hanging grimy sackcloth strips (thin double-walled slabs so both sides render cleanly)
  for (const s of [-1, 1]) {
    const stripGeo = new THREE.BoxGeometry(0.11, 0.72, 0.012, 2, 7, 1);
    const sp = stripGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const y = sp.getY(i);
      const t = (0.36 - y) / 0.72;
      const zCurve = Math.sin(t * Math.PI * 1.3) * 0.055;
      const xFlare = s * t * 0.06;
      sp.setX(i, sp.getX(i) * (1 + t * 0.25) + xFlare);
      sp.setZ(i, sp.getZ(i) + zCurve);
    }
    stripGeo.computeVertexNormals();
    f.add('drape_cloth', 'sackcloth', stripGeo, {
      p: [hx + s * 0.16, hy - 0.44, hz + 0.16],
      r: [-0.08, s * 0.22, -s * 0.08],
    });
  }

  return f;
}

// ---------------------------------------------------------------------------
// 6. winged_eye_swarm (ref-47: distressed bone-porcelain sclera + iron bezel + pinpoint crimson pupil)
// ---------------------------------------------------------------------------
function buildWingedEyeSwarm() {
  const f = new EnemyForge('winged_eye_swarm');

  f.icosahedron('eye_sclera', 'bonePorcelain', 0.22, 1, {
    p: [0, 0.26, 0],
    s: [1.28, 0.86, 0.76],
  });
  f.torus('orbital_bezel', 'oxidizedIron', 0.19, 0.018, 5, 16, {
    p: [0, 0.26, 0.06],
    s: [1.15, 0.88, 1.0],
  });

  f.sphere('obsidian_pupil', 'darkGlass', 0.135, 12, 8, {
    p: [0, 0.26, 0.1],
    s: [1.0, 1.0, 0.72],
  });
  f.box('pupil_glint', 'emCrimson', 0.022, 0.085, 0.02, { p: [0, 0.26, 0.195] });

  for (const s of [-1, 1]) {
    f.box('wing_spars', 'tarnishedTitanium', 0.48, 0.024, 0.05, {
      p: [s * 0.42, 0.34, -0.06],
      r: [0.15, -s * 0.32, s * 0.26],
    });
    const feathers = [
      {
        pts: [
          [0, 0],
          [0.56, 0.18],
          [0.46, -0.05],
          [0.06, -0.08],
        ],
        py: 0.38,
        pz: -0.04,
        rz: 0.28,
      },
      {
        pts: [
          [0, 0],
          [0.48, 0.11],
          [0.36, -0.08],
          [0.04, -0.09],
        ],
        py: 0.29,
        pz: -0.1,
        rz: 0.12,
      },
      {
        pts: [
          [0, 0],
          [0.36, 0.04],
          [0.24, -0.11],
          [0.02, -0.09],
        ],
        py: 0.2,
        pz: -0.16,
        rz: -0.06,
      },
    ];
    for (const ft of feathers) {
      f.extrude('wing_pinions', 'chalkAsh', ft.pts, 0.018, 0.004, {
        p: [s * 0.22, ft.py, ft.pz],
        r: [0.18, -s * 0.36, s * ft.rz],
        s: [s, 1, 1],
      });
    }
    f.box('wingtip_nodes', 'emCrimson', 0.028, 0.016, 0.04, {
      p: [s * 0.68, 0.49, -0.22],
      r: [0.18, -s * 0.36, s * 0.28],
    });
  }

  return f;
}

// ---------------------------------------------------------------------------
// Catalog & Export Pipeline (2-Material PBR Atlas -> Meshopt -> Validate + Lint)
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'medusa_drone', build: buildMedusaDrone },
  { id: 'wire_scribble_phantom', build: buildWireScribblePhantom },
  { id: 'chrome_mylar_tripod', build: buildChromeMylarTripod },
  { id: 'cortex_walker', build: buildCortexWalker },
  { id: 'crt_goggle_automaton', build: buildCrtGoggleAutomaton },
  { id: 'winged_eye_swarm', build: buildWingedEyeSwarm },
];

async function main() {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-enemies-a-'));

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
        `[forge-enemies-a] ${entry.id}.glb | ${res.tris}/${MAX_TRIS} tris | ${res.materials} mats | ${res.kb} KB | minY=${res.minY} | valid=${res.valid}`,
      );
    }

    console.log('\nSummary:');
    console.table(results);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

await main();
