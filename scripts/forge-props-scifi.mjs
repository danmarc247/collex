#!/usr/bin/env node
/**
 * Deterministic Hard-Surface Sci-Fi Prop GLB Forge for Collex (`Collex-4hv`, `Collex-qrk`).
 *
 * Generates 8 multi-part, PBR-authored, meshopt-compressed modular industrial props
 * in `public/assets/props/scifi_*.glb` (<= 2,000 tris each, ground-centered pivot minY = 0):
 *  1. scifi_cable_spool.glb          (heavy steel industrial cable drum with coiled matte-black cable)
 *  2. scifi_floor_monitor.glb        (angled brutalist stage/telemetry floor monitor wedge, ref-09)
 *  3. scifi_conduit_pipe_bundle.glb  (modular triple industrial conduit pipes with brass/steel clamps, ref-31)
 *  4. scifi_holo_beacon.glb          (compact tripod telemetry emitter with cyan optic lens)
 *  5. scifi_cryo_canister.glb        (pressurized vertical cryo cylinder with pressure collar & frosted rim)
 *  6. scifi_warning_bollard.glb      (chamfered dark-concrete bollard with crimson/amber hazard strip)
 *  7. scifi_patch_cable_rack.glb     (compact technician patch-cable side rack with pinpoint white LEDs, ref-15)
 *  8. scifi_vent_grate_box.glb       (heavy hexagonal-perforated industrial exhaust housing, ref-18)
 *
 * Every asset binds strictly to DESIGN.md color tokens and mood.md art direction.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { inspect, weld } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'props');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');
const TRI_BUDGET = 2000;

// ---------------------------------------------------------------------------
// DESIGN.md & mood.md PBR Material Palette
// ---------------------------------------------------------------------------
const MATERIAL_SPECS = {
  voidBlack: { hex: '#040406', roughness: 0.9, metalness: 0.05 },
  obsidian: { hex: '#0A0A0C', roughness: 0.62, metalness: 0.28 },
  rubber: { hex: '#121318', roughness: 0.88, metalness: 0.04 },
  concrete: { hex: '#2A2E33', roughness: 0.86, metalness: 0.05 },
  concreteLight: { hex: '#5D626B', roughness: 0.78, metalness: 0.06 },
  gunmetal: { hex: '#3A3D45', roughness: 0.34, metalness: 0.84 },
  titanium: { hex: '#98A0AC', roughness: 0.22, metalness: 0.9 },
  chrome: { hex: '#E4E8EE', roughness: 0.14, metalness: 0.96 },
  ceramicWhite: { hex: '#F5F5F7', roughness: 0.14, metalness: 0.08 },
  ochre: { hex: '#C8A258', roughness: 0.28, metalness: 0.86 },
  copper: { hex: '#B0643A', roughness: 0.32, metalness: 0.86 },
  cobalt: { hex: '#102854', roughness: 0.34, metalness: 0.72 },
  frostedIce: {
    hex: '#D4F4FF',
    roughness: 0.36,
    metalness: 0.06,
    emissive: '#D4F4FF',
    emissiveStrength: 0.55,
  },
  glassLens: {
    hex: '#0F2530',
    roughness: 0.08,
    metalness: 0.2,
    emissive: '#18E0D0',
    emissiveStrength: 0.65,
  },
  emCyan: { hex: '#18E0D0', roughness: 0.24, metalness: 0.1, emissive: '#18E0D0', emissiveStrength: 3.0 },
  emIce: { hex: '#D4F4FF', roughness: 0.2, metalness: 0.05, emissive: '#D4F4FF', emissiveStrength: 2.4 },
  emCrimson: { hex: '#FF2442', roughness: 0.25, metalness: 0.1, emissive: '#FF2442', emissiveStrength: 3.2 },
  emAmber: { hex: '#FFB347', roughness: 0.28, metalness: 0.12, emissive: '#FFB347', emissiveStrength: 2.8 },
};

function hexToLinearRgb(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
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

  cyl(part, mat, rTop, rBot, h, seg = 12, xform, openEnded = false) {
    return this.add(part, mat, new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, openEnded), xform);
  }

  cone(part, mat, r, h, seg = 10, xform) {
    return this.add(part, mat, new THREE.ConeGeometry(r, h, seg, 1), xform);
  }

  sphere(part, mat, r, wSeg = 10, hSeg = 6, xform) {
    return this.add(part, mat, new THREE.SphereGeometry(r, wSeg, hSeg), xform);
  }

  torus(part, mat, r, tube, radialSeg = 5, tubularSeg = 14, xform) {
    return this.add(part, mat, new THREE.TorusGeometry(r, tube, radialSeg, tubularSeg), xform);
  }

  lathe(part, mat, pts, seg = 14, xform) {
    const vecs = pts.map(([x, y]) => new THREE.Vector2(x, y));
    return this.add(part, mat, new THREE.LatheGeometry(vecs, seg), xform);
  }

  extrude(part, mat, pts, depth, bevel = 0, holes = [], xform) {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const hPts of holes) {
      if (typeof hPts === 'function') {
        const p = new THREE.Path();
        hPts(p);
        shape.holes.push(p);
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
      curveSegments: 12,
    });
    g.translate(0, 0, -depth / 2);
    return this.add(part, mat, g, xform);
  }

  tube(part, mat, pts, radius, tubularSeg = 12, radialSeg = 5, closed = false, xform) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return this.add(part, mat, new THREE.TubeGeometry(curve, tubularSeg, radius, radialSeg, closed), xform);
  }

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

  /** Center X and Z at 0, place lowest vertex at Y = 0. */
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

const ALONG_X = [0, 0, -Math.PI / 2];
const ALONG_Z = [Math.PI / 2, 0, 0];

// ---------------------------------------------------------------------------
// 1. scifi_cable_spool.glb
// Heavy steel industrial cable drum with coiled matte-black cable
// ---------------------------------------------------------------------------
function buildCableSpool() {
  const f = new PartForge('scifi_cable_spool');
  const drumY = 0.48;
  const flangeR = 0.46;
  const halfW = 0.4;

  // Ground cradle / chock frame preventing roll
  for (const x of [-halfW, halfW]) {
    f.box('chock_skids', 'obsidian', 0.08, 0.055, 0.68, { p: [x, 0.0275, 0] });
    for (const z of [-0.26, 0.26]) {
      f.box('chock_wedges', 'gunmetal', 0.09, 0.08, 0.12, {
        p: [x, 0.07, z],
        r: [z > 0 ? -0.35 : 0.35, 0, 0],
      });
    }
  }
  for (const z of [-0.3, 0.3]) {
    f.box('skid_tie_bars', 'gunmetal', halfW * 2 + 0.06, 0.032, 0.05, { p: [0, 0.016, z] });
  }

  // Twin heavy circular steel flanges + rolled rim rings + 6 radial stiffening ribs
  for (const side of [-1, 1]) {
    const fx = side * halfW;
    f.cyl('spool_flanges', 'gunmetal', flangeR, flangeR, 0.042, 16, { p: [fx, drumY, 0], r: ALONG_X });
    f.torus('flange_rims', 'titanium', flangeR, 0.02, 4, 16, {
      p: [fx, drumY, 0],
      r: [0, Math.PI / 2, 0],
    });
    f.cyl('axle_hubs', 'titanium', 0.1, 0.11, 0.075, 10, { p: [fx + side * 0.025, drumY, 0], r: ALONG_X });
    f.cyl('axle_caps', 'ochre', 0.045, 0.045, 0.04, 8, { p: [fx + side * 0.065, drumY, 0], r: ALONG_X });

    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const rr = 0.26;
      f.box('flange_ribs', 'obsidian', 0.028, 0.28, 0.034, {
        p: [fx + side * 0.028, drumY + Math.cos(a) * rr, Math.sin(a) * rr],
        r: [a, 0, 0],
      });
    }
  }

  // Inner drum core & central steel axle shaft
  f.cyl('drum_core', 'obsidian', 0.18, 0.18, halfW * 2 - 0.02, 12, { p: [0, drumY, 0], r: ALONG_X });
  f.cyl('center_axle', 'chrome', 0.036, 0.036, halfW * 2 + 0.19, 8, { p: [0, drumY, 0], r: ALONG_X });

  // Coiled matte-black industrial power cable (6 thick staggered coils)
  const coils = [
    { x: -0.28, r: 0.29, tube: 0.052 },
    { x: -0.17, r: 0.325, tube: 0.054 },
    { x: -0.055, r: 0.34, tube: 0.054 },
    { x: 0.06, r: 0.32, tube: 0.054 },
    { x: 0.175, r: 0.295, tube: 0.052 },
    { x: 0.285, r: 0.26, tube: 0.048 },
  ];
  for (const c of coils) {
    f.torus('cable_coils', 'rubber', c.r, c.tube, 5, 14, {
      p: [c.x, drumY, 0],
      r: [0, Math.PI / 2, 0],
    });
  }

  // Trailing power cable tail draped down through brass guide clamp onto the floor
  f.box('cable_guide_clamp', 'ochre', 0.07, 0.055, 0.09, { p: [0.22, 0.22, 0.38] });
  f.tube(
    'cable_tail',
    'rubber',
    [
      [0.24, 0.32, 0.26],
      [0.22, 0.22, 0.39],
      [0.24, 0.07, 0.5],
      [0.34, 0.036, 0.62],
      [0.48, 0.036, 0.56],
    ],
    0.036,
    10,
    5,
  );
  f.cyl('cable_plug', 'gunmetal', 0.046, 0.046, 0.09, 8, { p: [0.51, 0.042, 0.53], r: ALONG_X });
  f.cyl('plug_collar', 'emAmber', 0.048, 0.048, 0.02, 8, { p: [0.47, 0.042, 0.55], r: ALONG_X });

  // High-voltage caution tag & amber status LED on front flange cheek
  f.box('voltage_tag', 'ochre', 0.02, 0.09, 0.14, { p: [halfW + 0.025, drumY + 0.22, 0.18] });
  f.box('status_led', 'emAmber', 0.024, 0.022, 0.045, { p: [halfW + 0.028, drumY + 0.22, 0.22] });

  return f;
}

// ---------------------------------------------------------------------------
// 2. scifi_floor_monitor.glb
// Angled brutalist stage/telemetry floor monitor wedge (ref-09)
// ---------------------------------------------------------------------------
function buildFloorMonitor() {
  const f = new PartForge('scifi_floor_monitor');
  const w = 0.82;

  // Extruded angled brutalist wedge cabinet (side profile in Z-Y, extruded along X)
  // Flat base at y=0.02, low front lip at +Z, tall rear back at -Z
  const wedgePts = [
    [-0.28, 0.02],
    [0.28, 0.02],
    [0.28, 0.11],
    [-0.08, 0.42],
    [-0.28, 0.42],
  ];
  f.extrude('monitor_cabinet', 'obsidian', wedgePts, w, 0.012, [], { r: [0, Math.PI / 2, 0] });

  // Side protective gunmetal cheek bumpers & recessed grip pockets
  for (const side of [-1, 1]) {
    f.chamferBox('side_bumpers', 'gunmetal', 0.045, 0.16, 0.44, 0.008, {
      p: [side * (w / 2 + 0.015), 0.11, -0.02],
    });
    f.box('grip_recess', 'voidBlack', 0.02, 0.055, 0.16, {
      p: [side * (w / 2 + 0.032), 0.11, -0.02],
    });
  }

  // 4 rubber isolation feet
  for (const fx of [-0.33, 0.33]) {
    for (const fz of [-0.21, 0.21]) {
      f.cyl('isolation_feet', 'rubber', 0.036, 0.04, 0.026, 8, { p: [fx, 0.013, fz] });
    }
  }

  // Angled acoustic baffle face normal: vector from (0.28, 0.11) to (-0.08, 0.42)
  // dz = -0.36, dy = +0.31 -> tilt around X = -atan2(0.36, 0.31) ≈ -0.86 rad (-49.3 deg from +Y, i.e. facing +Z/+Y)
  const baffleTilt = -Math.atan2(0.31, 0.36); // angle from vertical? Let's compute exact midpoint & angle
  const midY = (0.11 + 0.42) / 2;
  const midZ = (0.28 + -0.08) / 2;
  // Normal points toward (+Z, +Y): (0.31, 0.36) normalized -> rotate +Z vector by -atan2(0.36, 0.31) around X
  const faceRotX = -Math.atan2(0.36, 0.31);

  // Recessed acoustic bay bezel frame
  f.box('baffle_backing', 'voidBlack', 0.68, 0.36, 0.018, {
    p: [0, midY + 0.004, midZ + 0.005],
    r: [faceRotX, 0, 0],
  });
  f.box('baffle_frame_top', 'gunmetal', 0.72, 0.032, 0.036, {
    p: [0, 0.39, -0.045],
    r: [faceRotX, 0, 0],
  });
  f.box('baffle_frame_bot', 'gunmetal', 0.72, 0.032, 0.036, {
    p: [0, 0.14, 0.245],
    r: [faceRotX, 0, 0],
  });

  // Dual lathe-turned acoustic speaker cones + titanium trim rings + chrome dust caps
  const conePts = [
    [0.0, -0.005],
    [0.04, -0.018],
    [0.09, -0.032],
    [0.125, -0.006],
    [0.132, 0.0],
  ];
  for (const sx of [-0.18, 0.18]) {
    f.lathe('speaker_cones', 'rubber', conePts, 14, {
      p: [sx, midY + 0.022, midZ + 0.026],
      r: [faceRotX + Math.PI / 2, 0, 0],
    });
    f.torus('speaker_rings', 'titanium', 0.132, 0.01, 4, 14, {
      p: [sx, midY + 0.018, midZ + 0.022],
      r: [faceRotX, 0, 0],
    });
    f.sphere('speaker_domes', 'chrome', 0.032, 8, 5, {
      p: [sx, midY + 0.01, midZ + 0.012],
    });
  }

  // Protective brutalist grille ribs across the acoustic face
  for (let i = -2; i <= 2; i++) {
    f.box('grille_bars', 'gunmetal', 0.018, 0.36, 0.024, {
      p: [i * 0.14, midY + 0.028, midZ + 0.032],
      r: [faceRotX, 0, 0],
    });
  }

  // Top telemetry status bar & clipping indicator LED (ref-09 minimalist clinical glow)
  f.box('telemetry_bezel', 'titanium', 0.28, 0.024, 0.06, { p: [0, 0.428, -0.18] });
  f.box('telemetry_strip', 'emCyan', 0.2, 0.01, 0.018, { p: [-0.02, 0.436, -0.18] });
  f.box('clip_led', 'emCrimson', 0.022, 0.012, 0.018, { p: [0.11, 0.436, -0.18] });

  // Rear recessed XLR / fiber patch plate
  f.box('rear_io_plate', 'titanium', 0.26, 0.14, 0.018, { p: [0, 0.22, -0.288] });
  for (const px of [-0.07, 0.0, 0.07]) {
    f.cyl('rear_jacks', 'ochre', 0.018, 0.018, 0.026, 8, { p: [px, 0.22, -0.3], r: ALONG_Z });
  }
  void baffleTilt;
  return f;
}

// ---------------------------------------------------------------------------
// 3. scifi_conduit_pipe_bundle.glb
// Modular triple industrial conduit pipes with brass/steel clamps (ref-31)
// ---------------------------------------------------------------------------
function buildConduitPipeBundle() {
  const f = new PartForge('scifi_conduit_pipe_bundle');
  const len = 2.0; // modular 2m snap length along X

  // 3 Concrete & gunmetal saddle plinths along X
  const saddleXs = [-0.78, 0.0, 0.78];
  for (const sx of saddleXs) {
    f.chamferBox('saddle_plinths', 'concrete', 0.18, 0.08, 0.56, 0.014, { p: [sx, 0.04, 0] });
    f.box('saddle_cradles', 'gunmetal', 0.11, 0.14, 0.48, { p: [sx, 0.14, 0] });
  }

  // Pipe 1: Heavy main gunmetal pressure pipe
  const p1 = { y: 0.27, z: -0.09, r: 0.086 };
  f.cyl('main_pipe', 'gunmetal', p1.r, p1.r, len, 12, { p: [0, p1.y, p1.z], r: ALONG_X });
  for (const ex of [-len / 2 + 0.02, len / 2 - 0.02]) {
    f.cyl('pipe_flanges', 'titanium', p1.r + 0.032, p1.r + 0.032, 0.04, 12, {
      p: [ex, p1.y, p1.z],
      r: ALONG_X,
    });
  }

  // Pipe 2: Medium brushed-titanium auxiliary conduit
  const p2 = { y: 0.25, z: 0.11, r: 0.058 };
  f.cyl('aux_pipe', 'titanium', p2.r, p2.r, len, 10, { p: [0, p2.y, p2.z], r: ALONG_X });
  for (const ex of [-len / 2 + 0.02, len / 2 - 0.02]) {
    f.cyl('pipe_flanges', 'gunmetal', p2.r + 0.026, p2.r + 0.026, 0.038, 10, {
      p: [ex, p2.y, p2.z],
      r: ALONG_X,
    });
  }

  // Pipe 3: High-pressure copper coolant line nestled above-between pipes 1 & 2
  const p3 = { y: 0.37, z: 0.02, r: 0.036 };
  f.cyl('coolant_pipe', 'copper', p3.r, p3.r, len, 8, { p: [0, p3.y, p3.z], r: ALONG_X });
  for (const ex of [-len / 2 + 0.02, len / 2 - 0.02]) {
    f.cyl('pipe_flanges', 'ochre', p3.r + 0.02, p3.r + 0.02, 0.034, 8, { p: [ex, p3.y, p3.z], r: ALONG_X });
  }

  // Heavy brass (ochre) & steel clamp collars + hex bolts at each saddle
  for (const sx of saddleXs) {
    f.cyl('brass_clamps', 'ochre', p1.r + 0.016, p1.r + 0.016, 0.068, 12, {
      p: [sx, p1.y, p1.z],
      r: ALONG_X,
    });
    f.cyl('brass_clamps', 'ochre', p2.r + 0.015, p2.r + 0.015, 0.068, 10, {
      p: [sx, p2.y, p2.z],
      r: ALONG_X,
    });
    f.cyl('steel_clamps', 'gunmetal', p3.r + 0.014, p3.r + 0.014, 0.068, 8, {
      p: [sx, p3.y, p3.z],
      r: ALONG_X,
    });

    // Top bridge clamp bar & 4 hex fastener bolts
    f.box('clamp_bridges', 'gunmetal', 0.075, 0.028, 0.44, { p: [sx, 0.375, 0.01] });
    for (const bz of [-0.19, 0.21]) {
      f.cyl('clamp_bolts', 'chrome', 0.014, 0.014, 0.04, 6, { p: [sx, 0.39, bz] });
    }
  }

  // Center telemetry pressure gauge pod & brass shutoff valve wheel
  f.chamferBox('telemetry_pod', 'obsidian', 0.16, 0.14, 0.09, 0.01, { p: [0, 0.26, 0.22] });
  f.box('telemetry_readout', 'emCyan', 0.095, 0.022, 0.014, { p: [-0.015, 0.29, 0.266] });
  f.box('valve_led', 'emAmber', 0.018, 0.018, 0.014, { p: [0.052, 0.29, 0.266] });

  // Brass handwheel above center coolant pipe
  f.cyl('valve_stem', 'titanium', 0.016, 0.016, 0.09, 6, { p: [0.22, 0.42, 0.02] });
  f.torus('valve_wheel', 'ochre', 0.075, 0.014, 4, 12, { p: [0.22, 0.465, 0.02], r: ALONG_Z });
  f.box('valve_spokes', 'ochre', 0.14, 0.012, 0.014, { p: [0.22, 0.465, 0.02] });
  f.box('valve_spokes', 'ochre', 0.014, 0.012, 0.14, { p: [0.22, 0.465, 0.02] });

  return f;
}

// ---------------------------------------------------------------------------
// 4. scifi_holo_beacon.glb
// Compact tripod telemetry emitter with cyan optic lens
// ---------------------------------------------------------------------------
function buildHoloBeacon() {
  const f = new PartForge('scifi_holo_beacon');
  const hubY = 0.64;

  // 3 splayed industrial tripod legs (120 deg apart)
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + Math.PI / 6;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const footPos = [cos * 0.34, 0.02, sin * 0.34];
    const kneePos = [cos * 0.21, 0.34, sin * 0.21];
    const hubPos = [cos * 0.09, hubY, sin * 0.09];

    f.cyl('tripod_feet', 'rubber', 0.044, 0.052, 0.036, 8, { p: [footPos[0], 0.018, footPos[2]] });
    f.strut('tripod_lower_legs', 'titanium', footPos, kneePos, 0.02, 8);
    f.strut('tripod_upper_legs', 'gunmetal', kneePos, hubPos, 0.026, 8);
    f.strut('tripod_braces', 'titanium', kneePos, [0, 0.36, 0], 0.012, 6);
  }

  // Central tripod collar & suspended battery/telemetry core pack
  f.cyl('tripod_hub', 'obsidian', 0.11, 0.125, 0.1, 8, { p: [0, hubY, 0] });
  f.cyl('lower_collar', 'gunmetal', 0.052, 0.052, 0.06, 8, { p: [0, 0.36, 0] });
  f.chamferBox('battery_pack', 'obsidian', 0.14, 0.2, 0.14, 0.012, { p: [0, 0.48, 0] });
  f.box('battery_latch', 'ochre', 0.152, 0.03, 0.06, { p: [0, 0.48, 0] });
  f.box('battery_charge_slit', 'emCyan', 0.018, 0.11, 0.016, { p: [0, 0.48, 0.072] });

  // Central elevating mast & yoke gimbal
  f.cyl('center_mast', 'titanium', 0.032, 0.036, 0.36, 10, { p: [0, 0.84, 0] });
  f.cyl('mast_lock_ring', 'ochre', 0.048, 0.048, 0.035, 10, { p: [0, 0.74, 0] });

  const headY = 1.08;
  f.box('gimbal_base', 'gunmetal', 0.22, 0.034, 0.1, { p: [0, 0.99, 0] });
  for (const side of [-1, 1]) {
    f.box('gimbal_arms', 'gunmetal', 0.032, 0.16, 0.09, { p: [side * 0.11, 1.06, 0] });
    f.cyl('gimbal_pivots', 'titanium', 0.026, 0.026, 0.04, 8, { p: [side * 0.125, headY, 0], r: ALONG_X });
  }

  // Octagonal armored telemetry head angled slightly upward toward +Z
  const pitch = -0.22;
  f.cyl('emitter_shroud', 'obsidian', 0.105, 0.115, 0.24, 8, {
    p: [0, headY, 0],
    r: [Math.PI / 2 + pitch, 0, 0],
  });
  f.cyl('emitter_collar', 'gunmetal', 0.118, 0.118, 0.06, 8, {
    p: [0, headY + 0.015, 0.07],
    r: [Math.PI / 2 + pitch, 0, 0],
  });

  // Recessed multi-element cyan optic lens assembly on front face (+Z)
  f.torus('optic_bezel', 'titanium', 0.088, 0.014, 5, 16, {
    p: [0, headY + 0.026, 0.12],
    r: [pitch, 0, 0],
  });
  f.cyl('optic_housing', 'glassLens', 0.08, 0.08, 0.022, 14, {
    p: [0, headY + 0.024, 0.112],
    r: [Math.PI / 2 + pitch, 0, 0],
  });
  f.sphere('optic_core', 'emCyan', 0.056, 12, 8, {
    p: [0, headY + 0.026, 0.118],
  });
  f.cyl('optic_iris', 'emIce', 0.024, 0.024, 0.018, 10, {
    p: [0, headY + 0.032, 0.146],
    r: [Math.PI / 2 + pitch, 0, 0],
  });

  // Swept telemetry whip antennas & rear crimson strobe
  for (const side of [-1, 1]) {
    f.strut(
      'telemetry_antennas',
      'titanium',
      [side * 0.07, headY + 0.06, -0.05],
      [side * 0.14, headY + 0.28, -0.14],
      0.007,
      6,
    );
    f.sphere('antenna_tips', 'emIce', 0.012, 6, 4, { p: [side * 0.14, headY + 0.28, -0.14] });
  }
  f.box('rear_strobe', 'emCrimson', 0.045, 0.02, 0.018, { p: [0, headY + 0.03, -0.122] });

  return f;
}

// ---------------------------------------------------------------------------
// 5. scifi_cryo_canister.glb
// Pressurized vertical cryo cylinder with pressure collar & frosted rim
// ---------------------------------------------------------------------------
function buildCryoCanister() {
  const f = new PartForge('scifi_cryo_canister');

  // Heavy octagonal dark steel skid base + 4 bumper feet
  f.cyl('base_skid', 'obsidian', 0.28, 0.3, 0.09, 8, { p: [0, 0.045, 0] });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    f.chamferBox('skid_feet', 'gunmetal', 0.11, 0.065, 0.11, 0.01, {
      p: [Math.cos(a) * 0.26, 0.035, Math.sin(a) * 0.26],
      r: [0, a, 0],
    });
  }

  // Main cylindrical pressure vessel + cobalt hazard band + 4 vertical structural ribs
  f.cyl('tank_body', 'ceramicWhite', 0.23, 0.23, 0.84, 16, { p: [0, 0.51, 0] });
  f.cyl('cobalt_band', 'cobalt', 0.234, 0.234, 0.16, 16, { p: [0, 0.32, 0] });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    f.box('tank_ribs', 'gunmetal', 0.036, 0.78, 0.042, {
      p: [Math.cos(a) * 0.235, 0.5, Math.sin(a) * 0.235],
      r: [0, -a, 0],
    });
  }

  // Heavy bolted mid-torso pressure collar + brass relief valve
  f.cyl('pressure_collar', 'gunmetal', 0.265, 0.265, 0.11, 16, { p: [0, 0.64, 0] });
  f.cyl('collar_trim', 'titanium', 0.272, 0.272, 0.024, 16, { p: [0, 0.64, 0] });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    f.cyl('collar_bolts', 'chrome', 0.014, 0.014, 0.024, 6, {
      p: [Math.cos(a) * 0.25, 0.702, Math.sin(a) * 0.25],
    });
  }

  // Brass pressure manifold & external equalization vent tube
  f.chamferBox('relief_manifold', 'ochre', 0.08, 0.1, 0.08, 0.01, { p: [0.24, 0.64, 0] });
  f.tube(
    'equalization_pipe',
    'titanium',
    [
      [0.26, 0.64, 0.0],
      [0.31, 0.52, 0.04],
      [0.31, 0.24, 0.04],
      [0.26, 0.12, 0.0],
    ],
    0.018,
    10,
    5,
  );

  // Front recessed cryo level sight-glass window
  f.box('sight_bezel', 'obsidian', 0.085, 0.34, 0.036, { p: [0, 0.44, 0.232] });
  f.box('sight_glass', 'glassLens', 0.042, 0.28, 0.02, { p: [0, 0.44, 0.244] });
  f.box('cryo_fill_bar', 'emIce', 0.022, 0.2, 0.016, { p: [0, 0.4, 0.25] });

  // Frosted cryo neck & luminous frosted rim (signature cryo element)
  f.cyl('frosted_neck', 'frostedIce', 0.215, 0.228, 0.12, 16, { p: [0, 0.99, 0] });
  f.torus('frosted_rim', 'emIce', 0.232, 0.026, 5, 16, { p: [0, 0.935, 0], r: ALONG_Z });

  // Titanium upper dome cap, twin twist-lock handles & cyan pressure cap
  f.cyl('upper_dome', 'titanium', 0.14, 0.22, 0.12, 14, { p: [0, 1.11, 0] });
  f.cyl('valve_cap', 'obsidian', 0.095, 0.11, 0.09, 10, { p: [0, 1.21, 0] });
  f.torus('cap_status_ring', 'emCyan', 0.096, 0.012, 4, 12, { p: [0, 1.175, 0], r: ALONG_Z });
  for (const side of [-1, 1]) {
    f.box('top_handles', 'gunmetal', 0.032, 0.09, 0.16, { p: [side * 0.16, 1.16, 0] });
  }

  return f;
}

// ---------------------------------------------------------------------------
// 6. scifi_warning_bollard.glb
// Chamfered dark-concrete bollard with crimson/amber hazard strip
// ---------------------------------------------------------------------------
function buildWarningBollard() {
  const f = new PartForge('scifi_warning_bollard');

  // Heavy beveled steel anchor baseplate + 4 corner anchor bolts
  f.chamferBox('anchor_plate', 'gunmetal', 0.44, 0.055, 0.44, 0.012, { p: [0, 0.0275, 0] });
  for (const bx of [-0.16, 0.16]) {
    for (const bz of [-0.16, 0.16]) {
      f.cyl('anchor_bolts', 'titanium', 0.018, 0.018, 0.03, 6, { p: [bx, 0.065, bz] });
    }
  }

  // Tapered octagonal dark-concrete core + lighter chamfered concrete crown
  f.cyl('concrete_core', 'concrete', 0.155, 0.185, 0.74, 8, {
    p: [0, 0.425, 0],
    r: [0, Math.PI / 8, 0],
  });
  f.cyl('concrete_crown', 'concreteLight', 0.125, 0.155, 0.075, 8, {
    p: [0, 0.83, 0],
    r: [0, Math.PI / 8, 0],
  });

  // Top obsidian protective brow hood & crimson/amber beacon slits
  f.chamferBox('brow_hood', 'obsidian', 0.28, 0.06, 0.28, 0.012, { p: [0, 0.9, 0] });
  for (const sz of [-0.142, 0.142]) {
    f.box('beacon_crimson_slit', 'emCrimson', 0.15, 0.022, 0.014, { p: [0, 0.895, sz] });
  }
  for (const sx of [-0.142, 0.142]) {
    f.box('beacon_amber_slit', 'emAmber', 0.014, 0.022, 0.12, { p: [sx, 0.895, 0] });
  }

  // Side steel scuff-guard rails
  for (const sx of [-0.175, 0.175]) {
    f.box('scuff_guards', 'gunmetal', 0.034, 0.56, 0.065, { p: [sx, 0.36, 0] });
  }

  // Upper-mid recessed hazard collar with alternating crimson & amber hazard chevrons
  const hy = 0.62;
  f.cyl('hazard_collar', 'obsidian', 0.168, 0.174, 0.16, 8, {
    p: [0, hy, 0],
    r: [0, Math.PI / 8, 0],
  });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const isCrimson = i % 2 === 0;
    const r = 0.162;
    f.box('hazard_strips', isCrimson ? 'emCrimson' : 'emAmber', 0.092, 0.088, 0.014, {
      p: [Math.sin(a) * r, hy, Math.cos(a) * r],
      r: [0, a, 0],
    });
  }

  return f;
}

// ---------------------------------------------------------------------------
// 7. scifi_patch_cable_rack.glb
// Compact technician patch-cable side rack with pinpoint white LEDs (ref-15)
// ---------------------------------------------------------------------------
function buildPatchCableRack() {
  const f = new PartForge('scifi_patch_cable_rack');
  const w = 0.84;
  const d = 0.46;

  // Base plinth & 4 rubberized caster feet
  f.chamferBox('rack_base', 'voidBlack', w, 0.07, d, 0.012, { p: [0, 0.075, 0] });
  for (const fx of [-0.34, 0.34]) {
    for (const fz of [-0.16, 0.16]) {
      f.cyl('caster_feet', 'rubber', 0.038, 0.042, 0.04, 8, { p: [fx, 0.02, fz] });
    }
  }

  // Vertical 19-inch steel side frames & top bridge
  for (const sx of [-w / 2 + 0.035, w / 2 - 0.035]) {
    f.box('side_rails', 'obsidian', 0.065, 1.24, d - 0.04, { p: [sx, 0.72, 0] });
    f.box('rack_pillars', 'gunmetal', 0.028, 1.22, 0.04, {
      p: [sx + (sx < 0 ? 0.02 : -0.02), 0.72, d / 2 - 0.04],
    });
  }
  f.box('top_hood', 'obsidian', w, 0.06, d - 0.02, { p: [0, 1.35, 0] });
  f.box('rear_panel', 'voidBlack', w - 0.12, 1.18, 0.04, { p: [0, 0.72, -d / 2 + 0.04] });

  // Lower power distribution & telemetry bay
  f.chamferBox('lower_module', 'obsidian', w - 0.14, 0.44, d - 0.1, 0.01, { p: [0, 0.36, 0.01] });
  f.box('lower_bezel', 'gunmetal', w - 0.16, 0.03, 0.03, { p: [0, 0.56, d / 2 - 0.03] });
  for (let i = 0; i < 4; i++) {
    f.cyl('rotary_knobs', 'titanium', 0.024, 0.024, 0.032, 8, {
      p: [-0.21 + i * 0.11, 0.32, d / 2 - 0.02],
      r: ALONG_Z,
    });
  }
  f.box('power_switch', 'emAmber', 0.032, 0.042, 0.02, { p: [0.24, 0.32, d / 2 - 0.03] });

  // Upper angled modular patch-bay bank (two tilted bays facing technician)
  const bayConfigs = [
    { y: 0.78, z: 0.03, tilt: -0.22 },
    { y: 1.1, z: 0.0, tilt: -0.16 },
  ];
  for (const bay of bayConfigs) {
    f.chamferBox('patch_bays', 'obsidian', w - 0.14, 0.25, 0.34, 0.01, {
      p: [0, bay.y, bay.z],
      r: [bay.tilt, 0, 0],
    });
    // Row of jack sockets + pinpoint white LED matrix (ref-15)
    for (let c = 0; c < 5; c++) {
      const jx = -0.24 + c * 0.12;
      f.cyl('jack_bushings', c % 2 === 0 ? 'titanium' : 'ochre', 0.014, 0.014, 0.03, 6, {
        p: [jx, bay.y - 0.04, bay.z + 0.175],
        r: [Math.PI / 2 + bay.tilt, 0, 0],
      });
      // Pinpoint white LEDs (emIce)
      f.box('pinpoint_leds', 'emIce', 0.014, 0.014, 0.014, {
        p: [jx, bay.y + 0.055, bay.z + 0.162],
        r: [bay.tilt, 0, 0],
      });
    }
  }
  // Single pinpoint crimson sync LED on upper right
  f.box('sync_led', 'emCrimson', 0.016, 0.016, 0.016, { p: [0.29, 1.15, 0.162], r: [-0.16, 0, 0] });

  // 5 looping technician patch cables draped across the front bays
  const cableRoutes = [
    [
      [-0.24, 1.06, 0.18],
      [-0.26, 0.88, 0.31],
      [-0.12, 0.74, 0.21],
    ],
    [
      [-0.12, 1.06, 0.18],
      [0.02, 0.84, 0.34],
      [0.12, 0.74, 0.21],
    ],
    [
      [0.0, 1.06, 0.18],
      [0.16, 0.89, 0.29],
      [0.24, 0.74, 0.21],
    ],
    [
      [-0.24, 0.74, 0.21],
      [-0.18, 0.52, 0.31],
      [-0.06, 0.45, 0.21],
    ],
    [
      [0.12, 1.06, 0.18],
      [-0.04, 0.92, 0.27],
      [-0.12, 0.45, 0.21],
    ],
  ];
  for (let i = 0; i < cableRoutes.length; i++) {
    f.tube('patch_cables', i % 2 === 0 ? 'rubber' : 'gunmetal', cableRoutes[i], 0.013, 10, 5);
  }

  // Articulated gooseneck task lamp arching over top-right corner (ref-15)
  f.tube(
    'gooseneck_lamp',
    'titanium',
    [
      [0.3, 1.38, -0.06],
      [0.32, 1.56, 0.08],
      [0.18, 1.58, 0.24],
      [0.06, 1.48, 0.28],
    ],
    0.016,
    10,
    5,
  );
  f.cone('lamp_hood', 'obsidian', 0.075, 0.12, 8, { p: [0.04, 1.46, 0.28], r: [0.22, 0, 0.2] });
  f.sphere('lamp_bulb', 'emAmber', 0.036, 6, 4, { p: [0.03, 1.42, 0.28] });

  return f;
}

// ---------------------------------------------------------------------------
// 8. scifi_vent_grate_box.glb
// Heavy hexagonal-perforated industrial exhaust housing (ref-18)
// ---------------------------------------------------------------------------
function buildVentGrateBox() {
  const f = new PartForge('scifi_vent_grate_box');
  const w = 1.08;
  const h = 0.94;
  const d = 0.88;

  // Heavy dark-concrete floor skids
  for (const sx of [-0.4, 0.4]) {
    f.chamferBox('floor_skids', 'concrete', 0.18, 0.08, d + 0.06, 0.012, { p: [sx, 0.04, 0] });
  }

  // Main industrial plenum cabinet walls (hollowed front bay for turbine + hex grate)
  f.box('cabinet_back', 'gunmetal', w, h, 0.48, { p: [0, 0.55, -0.18] });
  f.box('cabinet_top', 'gunmetal', w, 0.12, 0.42, { p: [0, 0.96, 0.21] });
  f.box('cabinet_bot', 'gunmetal', w, 0.12, 0.42, { p: [0, 0.14, 0.21] });
  for (const sx of [-w / 2 + 0.06, w / 2 - 0.06]) {
    f.box('cabinet_sides', 'gunmetal', 0.12, h - 0.24, 0.42, { p: [sx, 0.55, 0.21] });
  }

  // Recessed void-black turbine cavity & internal impeller fan blades
  f.box('turbine_cavity', 'voidBlack', w - 0.24, h - 0.24, 0.04, { p: [0, 0.55, 0.08] });
  f.cyl('turbine_hub', 'titanium', 0.13, 0.13, 0.14, 10, { p: [0, 0.55, 0.15], r: ALONG_Z });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    f.box('turbine_blades', 'titanium', 0.085, 0.24, 0.018, {
      p: [Math.cos(a) * 0.22, 0.55 + Math.sin(a) * 0.22, 0.15],
      r: [0.38, 0, a + Math.PI / 2],
    });
  }
  // Subtle warm internal diagnostic pilot slit behind the hex grate
  f.box('pilot_slit', 'emAmber', 0.08, 0.02, 0.02, { p: [0, 0.55, 0.225] });

  // True 3D hexagonal-perforated honeycomb steel grate (ref-18) via extruded hex holes
  const plateW = 0.86;
  const plateH = 0.72;
  const outerRect = [
    [-plateW / 2, -plateH / 2],
    [plateW / 2, -plateH / 2],
    [plateW / 2, plateH / 2],
    [-plateW / 2, plateH / 2],
  ];
  const hexHoles = [];
  const hexR = 0.072;
  const cols = 4;
  const rows = 3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = (c - (cols - 1) / 2) * 0.185 + (r % 2 === 1 ? 0.046 : -0.046);
      const cy = (r - (rows - 1) / 2) * 0.175;
      const hole = [];
      // Clockwise winding for holes inside CCW outer shape
      for (let k = 0; k < 6; k++) {
        const a = -(k * Math.PI) / 3 + Math.PI / 6;
        hole.push([cx + Math.cos(a) * hexR, cy + Math.sin(a) * hexR]);
      }
      hexHoles.push(hole);
    }
  }
  f.extrude('hex_grate', 'titanium', outerRect, 0.028, 0, hexHoles, { p: [0, 0.55, 0.39] });

  // Front bolted flange frame & corner titanium gussets
  f.box('front_flange_top', 'obsidian', w + 0.04, 0.055, 0.055, { p: [0, 0.99, 0.41] });
  f.box('front_flange_bot', 'obsidian', w + 0.04, 0.055, 0.055, { p: [0, 0.11, 0.41] });
  for (const sx of [-w / 2, w / 2]) {
    f.box('front_flange_sides', 'obsidian', 0.055, h - 0.04, 0.055, { p: [sx, 0.55, 0.41] });
  }
  for (const gx of [-0.47, 0.47]) {
    for (const gy of [0.15, 0.95]) {
      f.cyl('flange_bolts', 'chrome', 0.016, 0.016, 0.03, 6, { p: [gx, gy, 0.44], r: ALONG_Z });
    }
  }

  // Side intake louvers
  for (const side of [-1, 1]) {
    const lx = side * (w / 2 + 0.01);
    f.box('louver_frames', 'obsidian', 0.03, 0.44, 0.44, { p: [lx, 0.56, -0.14] });
    for (let s = 0; s < 4; s++) {
      f.box('louver_slats', 'titanium', 0.038, 0.026, 0.38, {
        p: [lx + side * 0.008, 0.41 + s * 0.095, -0.14],
        r: [0, 0, side * 0.45],
      });
    }
  }

  // Top inspection hatch, brass latch & rear flanged circular exhaust duct collar
  f.chamferBox('top_hatch', 'titanium', 0.52, 0.045, 0.36, 0.01, { p: [0, 1.035, -0.14] });
  f.box('hatch_latch', 'ochre', 0.09, 0.035, 0.045, { p: [0, 1.055, 0.03] });
  f.box('status_strip', 'emCyan', 0.14, 0.014, 0.02, { p: [0.36, 1.03, 0.25] });

  f.cyl('rear_duct', 'gunmetal', 0.26, 0.26, 0.14, 12, { p: [0, 0.55, -0.46], r: ALONG_Z });
  f.cyl('rear_duct_ring', 'titanium', 0.295, 0.295, 0.036, 12, { p: [0, 0.55, -0.52], r: ALONG_Z });

  return f;
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'scifi_cable_spool', build: buildCableSpool },
  { id: 'scifi_floor_monitor', build: buildFloorMonitor },
  { id: 'scifi_conduit_pipe_bundle', build: buildConduitPipeBundle },
  { id: 'scifi_holo_beacon', build: buildHoloBeacon },
  { id: 'scifi_cryo_canister', build: buildCryoCanister },
  { id: 'scifi_warning_bollard', build: buildWarningBollard },
  { id: 'scifi_patch_cable_rack', build: buildPatchCableRack },
  { id: 'scifi_vent_grate_box', build: buildVentGrateBox },
];

// ---------------------------------------------------------------------------
// glTF-Transform Export, Meshopt Compression & Validation
// ---------------------------------------------------------------------------
async function exportAndOptimize(entry, io, tmpDir) {
  const forge = entry.build();
  forge.groundCenter();
  const { parts } = forge.buildParts();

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

  await doc.transform(weld());

  const rawPath = path.join(tmpDir, `${entry.id}.raw.glb`);
  const outPath = path.join(OUT_DIR, `${entry.id}.glb`);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  await io.write(rawPath, doc);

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
  const minY = report.scenes.properties[0]?.bboxMin[1] ?? 0;

  if (tris > TRI_BUDGET) {
    throw new Error(`${entry.id}: ${tris} tris exceeds prop budget (${TRI_BUDGET})`);
  }
  if (Math.abs(minY) > 0.01) {
    throw new Error(`${entry.id}: ground pivot off-center (minY=${minY.toFixed(4)})`);
  }

  return {
    id: entry.id,
    file: path.relative(ROOT, outPath),
    tris,
    materials,
    bytes,
    kb: (bytes / 1024).toFixed(2),
    minY: Number(minY.toFixed(5)),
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

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-props-scifi-'));
process.on('exit', () => fs.rmSync(tmpDir, { recursive: true, force: true }));

const results = [];
for (const entry of CATALOG) {
  const res = await exportAndOptimize(entry, io, tmpDir);
  results.push(res);
  console.log(
    `[forge-props-scifi] ${res.file} | ${res.tris}/${TRI_BUDGET} tris | ${res.materials} mats | ${res.kb} KB | minY=${res.minY} | valid=${res.valid}`,
  );
}

console.log(`\n[forge-props-scifi] Forged and validated ${results.length} sci-fi prop GLBs.`);
