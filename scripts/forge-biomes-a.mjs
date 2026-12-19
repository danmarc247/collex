#!/usr/bin/env node
/**
 * Installment I–III Biome Landmark GLB Forge for Collex (`Collex-at7.1`–`9`).
 *
 * Generates 8 multi-part, PBR-authored, meshopt-compressed GLB landmarks in
 * `public/assets/landmarks/biome_*.glb` (<= 3,000 tris each, ground-centered pivot):
 *  1. biome_corroded_pylon.glb      (ref-05/12: corroded_noir)
 *  2. biome_cyanotype_arch.glb      (ref-03/33: cyanotype_vault)
 *  3. biome_sodium_pa_stack.glb     (ref-09:    sodium_lightbox)
 *  4. biome_ferrofluid_vat.glb      (ref-36:    ferrofluid_forge)
 *  5. biome_amber_resin_pillar.glb  (ref-29:    amber_dew)
 *  6. biome_armillary_ring.glb      (ref-62:    bloom_gallery / hub_gallery)
 *  7. biome_violet_truss.glb        (ref-19:    triptych_monolith)
 *  8. biome_prism_spire.glb         (ref-38:    polarized_prism)
 *
 * Export pipeline: Three.js `GLTFExporter` -> `gltf-transform optimize --compress meshopt`
 * -> `gltf-transform validate` (0 errors).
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

// Minimal Node polyfill so Three.js GLTFExporter can serialize binary Blobs without DOM.
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class NodeFileReader {
    readAsArrayBuffer(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          if (typeof this.onloadend === 'function') this.onloadend();
        })
        .catch((err) => {
          this.error = err;
          if (typeof this.onerror === 'function') this.onerror(err);
        });
    }
    readAsDataURL(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          const b64 = Buffer.from(buf).toString('base64');
          this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
          if (typeof this.onloadend === 'function') this.onloadend();
        })
        .catch((err) => {
          this.error = err;
          if (typeof this.onerror === 'function') this.onerror(err);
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
  mirrorObsidian: { hex: '#09090D', roughness: 0.26, metalness: 0.42 },
  rubber: { hex: '#121317', roughness: 0.9, metalness: 0.04 },
  concrete: { hex: '#282C30', roughness: 0.9, metalness: 0.04 },
  weatheredConcrete: { hex: '#1E2125', roughness: 0.94, metalness: 0.04 },
  concreteLight: { hex: '#52575F', roughness: 0.86, metalness: 0.05 },
  darkIron: { hex: '#181A1E', roughness: 0.72, metalness: 0.74 },
  gunmetal: { hex: '#34373E', roughness: 0.54, metalness: 0.78 },
  oxidizedSteel: { hex: '#4C5159', roughness: 0.62, metalness: 0.76 },
  titanium: { hex: '#767D87', roughness: 0.44, metalness: 0.84 },
  chalkWhite: { hex: '#D8DEE6', roughness: 0.88, metalness: 0.04 },
  prussianBlue: { hex: '#0E2246', roughness: 0.68, metalness: 0.32 },
  cobaltDeep: { hex: '#153264', roughness: 0.58, metalness: 0.42 },
  rust: { hex: '#6E3018', roughness: 0.78, metalness: 0.42 },
  copper: { hex: '#945232', roughness: 0.52, metalness: 0.78 },
  verdigris: { hex: '#364A42', roughness: 0.76, metalness: 0.34 },
  ferroSlurry: { hex: '#120D0B', roughness: 0.18, metalness: 0.74 },
  espressoBlack: { hex: '#160F0A', roughness: 0.64, metalness: 0.14 },
  ochre: { hex: '#A88444', roughness: 0.48, metalness: 0.76 },
  crimsonPaint: { hex: '#8E1828', roughness: 0.68, metalness: 0.12 },
  amberResin: {
    hex: '#9E5E14',
    roughness: 0.24,
    metalness: 0.1,
    emissive: '#D88228',
    emissiveIntensity: 0.35,
  },
  rubyBlack: { hex: '#1E060C', roughness: 0.28, metalness: 0.34 },
  rubyCrystal: {
    hex: '#4A0B1B',
    roughness: 0.24,
    metalness: 0.26,
    emissive: '#B81832',
    emissiveIntensity: 0.14,
  },
  emIce: { hex: '#C8DCE8', roughness: 0.32, metalness: 0.06, emissive: '#C8DCE8', emissiveIntensity: 1.35 },
  emCyan: { hex: '#18C8BA', roughness: 0.3, metalness: 0.1, emissive: '#18C8BA', emissiveIntensity: 1.45 },
  emCrimson: {
    hex: '#E0223C',
    roughness: 0.32,
    metalness: 0.1,
    emissive: '#E0223C',
    emissiveIntensity: 1.65,
  },
  emAmber: { hex: '#E59A38', roughness: 0.3, metalness: 0.12, emissive: '#E59A38', emissiveIntensity: 1.45 },
  emUv: { hex: '#8C68D8', roughness: 0.32, metalness: 0.1, emissive: '#8C68D8', emissiveIntensity: 1.15 },
  emVioletSubtle: {
    hex: '#7A54D4',
    roughness: 0.36,
    metalness: 0.1,
    emissive: '#7A54D4',
    emissiveIntensity: 0.85,
  },
  emMagenta: {
    hex: '#C8286C',
    roughness: 0.32,
    metalness: 0.1,
    emissive: '#C8286C',
    emissiveIntensity: 1.25,
  },
};

// ---------------------------------------------------------------------------
// Hard-Surface Geometry Builder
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

  chamferBox(part, mat, w, h, d, bevel = 0.02, xform) {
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

  sphere(part, mat, r, wSeg = 10, hSeg = 7, xform) {
    return this.add(part, mat, new THREE.SphereGeometry(r, wSeg, hSeg), xform);
  }

  icosahedron(part, mat, r, detail = 0, xform) {
    return this.add(part, mat, new THREE.IcosahedronGeometry(r, detail), xform);
  }

  torus(part, mat, r, tube, radialSeg = 6, tubularSeg = 18, xform) {
    return this.add(part, mat, new THREE.TorusGeometry(r, tube, radialSeg, tubularSeg), xform);
  }

  extrude(part, mat, pts, depth, bevel = 0, holes = [], xform) {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const hPts of holes) {
      shape.holes.push(new THREE.Path(hPts.map(([x, y]) => new THREE.Vector2(x, y))));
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

  tube(part, mat, pts, radius, tubularSeg = 14, radialSeg = 6, closed = false, xform) {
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

  buildScene() {
    const scene = new THREE.Scene();
    scene.name = this.id;
    const root = new THREE.Group();
    root.name = this.id;
    scene.add(root);

    /** @type {Map<string, THREE.MeshStandardMaterial>} */
    const matCache = new Map();
    const getMaterial = (matKey) => {
      let m = matCache.get(matKey);
      if (m) return m;
      const spec = MATERIAL_SPECS[matKey];
      m = new THREE.MeshStandardMaterial({
        name: matKey,
        color: new THREE.Color(spec.hex),
        roughness: spec.roughness,
        metalness: spec.metalness,
      });
      if (spec.emissive) {
        m.emissive = new THREE.Color(spec.emissive);
        m.emissiveIntensity = spec.emissiveIntensity ?? 1.0;
      }
      matCache.set(matKey, m);
      return m;
    };

    const disposableGeos = [];
    for (const { part, mat, geos } of this.buckets.values()) {
      const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (geos.length > 1) for (const g of geos) g.dispose();
      const mesh = new THREE.Mesh(geo, getMaterial(mat));
      mesh.name = `${part}_${mat}`;
      root.add(mesh);
      disposableGeos.push(geo);
    }

    return {
      scene,
      dispose: () => {
        for (const g of disposableGeos) g.dispose();
        for (const m of matCache.values()) m.dispose();
      },
    };
  }
}

// ---------------------------------------------------------------------------
// 1. biome_corroded_pylon (ref-05 / ref-12 — Corroded Noir)
// ---------------------------------------------------------------------------
function buildCorrodedPylon() {
  const f = new PartForge('biome_corroded_pylon');

  // Heavy corroded stepped concrete plinth + soot/oil-stained base collar
  f.chamferBox('plinth_foot', 'weatheredConcrete', 1.4, 0.24, 1.4, 0.04, { p: [0, 0.12, 0] });
  f.chamferBox('oil_stain_skirt', 'sootStain', 1.14, 0.28, 1.14, 0.03, { p: [0, 0.34, 0] });
  for (const sx of [-0.54, 0.54]) {
    for (const sz of [-0.54, 0.54]) {
      f.cyl('anchor_bolts', 'rust', 0.045, 0.055, 0.14, 6, { p: [sx, 0.27, sz] });
      f.box('base_gussets', 'darkIron', 0.12, 0.22, 0.12, { p: [sx * 0.85, 0.33, sz * 0.85] });
    }
  }

  // Tapered brutalist concrete monolith core with weathered formwork ribs
  f.cyl('pylon_core', 'concrete', 0.34, 0.54, 3.2, 4, { p: [0, 2.04, 0], r: [0, Math.PI / 4, 0] });
  for (const [rx, rz, rot] of [
    [0, 0.35, 0],
    [0, -0.35, 0],
    [0.35, 0, Math.PI / 2],
    [-0.35, 0, Math.PI / 2],
  ]) {
    f.box('formwork_ribs', 'concreteLight', 0.16, 3.05, 0.09, { p: [rx, 2.02, rz], r: [0, rot, 0] });
  }
  // Corroded iron collar bands + bolted strap lugs
  for (const cy of [1.25, 2.55, 3.56]) {
    const w = cy < 2 ? 0.84 : cy < 3 ? 0.72 : 0.62;
    f.chamferBox('iron_collars', 'rust', w, 0.11, w, 0.015, { p: [0, cy, 0] });
  }

  // Exposed stained & rusted conduit risers up left/right flanks with iron clamps
  for (const px of [-0.39, 0.39]) {
    f.cyl('conduit_risers', 'darkIron', 0.036, 0.036, 3.15, 6, { p: [px, 1.98, 0.14] });
    f.cyl('conduit_risers', 'rust', 0.026, 0.026, 2.95, 6, { p: [px * 0.94, 1.88, -0.14] });
    for (const cy of [0.85, 1.9, 3.05]) {
      f.box('conduit_straps', 'oxidizedSteel', 0.09, 0.04, 0.36, { p: [px * 0.95, cy, 0] });
    }
  }

  // Cantilevered twin brutalist floodlight yoke + hooded glare lenses (ref-12)
  f.box('floodlight_crossarm', 'darkIron', 1.38, 0.15, 0.24, { p: [0, 3.68, 0.22] });
  f.strut('crossarm_braces', 'rust', [-0.24, 3.15, 0.2], [-0.54, 3.66, 0.22], 0.032, 6);
  f.strut('crossarm_braces', 'rust', [0.24, 3.15, 0.2], [0.54, 3.66, 0.22], 0.032, 6);

  for (const lx of [-0.46, 0.46]) {
    f.chamferBox('flood_housing', 'darkIron', 0.38, 0.28, 0.38, 0.02, {
      p: [lx, 3.68, 0.42],
      r: [0.46, 0, 0],
    });
    f.box('flood_lens', 'emIce', 0.25, 0.15, 0.04, {
      p: [lx, 3.6, 0.56],
      r: [0.46, 0, 0],
    });
    // Heavy brutalist glare-shield louvers & protective visor hood
    f.box('flood_hood', 'sootStain', 0.36, 0.03, 0.16, {
      p: [lx, 3.74, 0.56],
      r: [0.22, 0, 0],
    });
    for (const lyOff of [-0.05, 0.05]) {
      f.box('flood_louvers', 'voidBlack', 0.28, 0.024, 0.09, {
        p: [lx, 3.6 + lyOff, 0.59],
        r: [0.46, 0, 0],
      });
    }
  }

  // Rear maintenance junction box + rusted rungs
  f.chamferBox('junction_box', 'oxidizedSteel', 0.34, 0.46, 0.14, 0.015, { p: [0, 1.48, -0.44] });
  f.box('junction_indicator', 'emCrimson', 0.12, 0.022, 0.02, { p: [0, 1.62, -0.51] });
  for (let r = 0; r < 5; r++) {
    f.box('service_rungs', 'rust', 0.32, 0.028, 0.08, { p: [0, 1.9 + r * 0.36, -0.4] });
  }

  // Topped crimson warning beacon + oxidized steel protective cage
  f.cyl('beacon_pedestal', 'darkIron', 0.18, 0.26, 0.24, 8, { p: [0, 3.76, 0] });
  f.cyl('beacon_cap', 'voidBlack', 0.18, 0.16, 0.07, 8, { p: [0, 4.18, 0] });
  f.cyl('crimson_beacon', 'emCrimson', 0.1, 0.1, 0.24, 8, { p: [0, 4.01, 0] });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    f.cyl('beacon_cage', 'oxidizedSteel', 0.016, 0.016, 0.32, 6, {
      p: [Math.cos(a) * 0.15, 4.01, Math.sin(a) * 0.15],
    });
  }
  f.cyl('lightning_rod', 'oxidizedSteel', 0.012, 0.024, 0.42, 6, { p: [0, 4.42, 0] });
  return f;
}

// ---------------------------------------------------------------------------
// 2. biome_cyanotype_arch (ref-03 / ref-33 — Cyanotype Vault)
// ---------------------------------------------------------------------------
function buildCyanotypeArch() {
  const f = new PartForge('biome_cyanotype_arch');

  // Heavy weathered concrete + dark iron footing pads under Prussian-blue piers
  for (const sx of [-1.85, 1.85]) {
    f.chamferBox('concrete_footing', 'weatheredConcrete', 1.24, 0.16, 1.44, 0.025, { p: [sx, 0.08, 0] });
    f.chamferBox('pier_plinth', 'prussianBlue', 1.05, 0.24, 1.28, 0.03, { p: [sx, 0.28, 0] });
    f.box('pier_trim_base', 'chalkWhite', 1.08, 0.04, 1.31, { p: [sx, 0.41, 0] });
    f.chamferBox('pier_shaft', 'prussianBlue', 0.78, 1.65, 0.96, 0.03, { p: [sx, 1.24, 0] });
    // Dark iron corner gusset plates + exposed rusted conduit pipe
    f.box('iron_base_collar', 'darkIron', 0.84, 0.14, 1.02, { p: [sx, 0.48, 0] });
    f.cyl('pier_conduit', 'rust', 0.032, 0.032, 1.62, 6, { p: [sx + (sx < 0 ? -0.44 : 0.44), 1.22, 0.24] });
    // Vertical chalk-white structural corner rails
    for (const cx of [-0.39, 0.39]) {
      for (const cz of [-0.48, 0.48]) {
        f.box('chalk_edge_rails', 'chalkWhite', 0.045, 1.64, 0.045, { p: [sx + cx, 1.24, cz] });
      }
    }
  }

  // Ribbed hexagonal arch span
  const outerPts = [
    [-2.25, 2.02],
    [-1.4, 3.85],
    [0, 4.45],
    [1.4, 3.85],
    [2.25, 2.02],
    [1.48, 2.02],
    [0.98, 3.35],
    [0, 3.78],
    [-0.98, 3.35],
    [-1.48, 2.02],
  ];
  f.extrude('hex_arch_body', 'prussianBlue', outerPts, 0.92, 0.02);

  // Chalk-white front & rear structural edge outlines around the hex arch
  const frontBackEdges = [
    [
      [-2.25, 2.02],
      [-1.4, 3.85],
    ],
    [
      [-1.4, 3.85],
      [0, 4.45],
    ],
    [
      [0, 4.45],
      [1.4, 3.85],
    ],
    [
      [1.4, 3.85],
      [2.25, 2.02],
    ],
    [
      [-1.48, 2.02],
      [-0.98, 3.35],
    ],
    [
      [-0.98, 3.35],
      [0, 3.78],
    ],
    [
      [0, 3.78],
      [0.98, 3.35],
    ],
    [
      [0.98, 3.35],
      [1.48, 2.02],
    ],
  ];
  for (const zOff of [-0.47, 0.47]) {
    for (const [a, b] of frontBackEdges) {
      f.strut('chalk_arch_edges', 'chalkWhite', [a[0], a[1], zOff], [b[0], b[1], zOff], 0.032, 4);
    }
  }

  // Transverse Prussian-blue + oxidized steel tie ribs spanning across the arch depth
  const ribPositions = [
    [-1.84, 2.05, 0],
    [-1.58, 2.72, -0.45],
    [-1.18, 3.6, -1.0],
    [0, 4.12, Math.PI / 2],
    [1.18, 3.6, 1.0],
    [1.58, 2.72, 0.45],
    [1.84, 2.05, 0],
  ];
  for (const [rx, ry, rz] of ribPositions) {
    f.box('arch_ribs', 'darkIron', 0.84, 0.11, 1.06, { p: [rx, ry, 0], r: [0, 0, rz] });
    f.box('arch_rib_chalk', 'chalkWhite', 0.86, 0.026, 1.09, { p: [rx, ry, 0], r: [0, 0, rz] });
  }

  // Apex dark-iron caged datum keystone with recessed narrow louver slit
  f.chamferBox('keystone_frame', 'darkIron', 0.48, 0.36, 1.12, 0.02, { p: [0, 4.14, 0] });
  f.box('keystone_plaque', 'cobaltDeep', 0.34, 0.22, 1.14, { p: [0, 4.14, 0] });
  f.box('keystone_light', 'emIce', 0.18, 0.045, 1.16, { p: [0, 4.12, 0] });
  return f;
}

// ---------------------------------------------------------------------------
// 3. biome_sodium_pa_stack (ref-09 — Sodium Lightbox)
// ---------------------------------------------------------------------------
function buildSodiumPaStack() {
  const f = new PartForge('biome_sodium_pa_stack');

  // Heavy weathered concrete + dark iron isolation deck
  f.chamferBox('stage_riser', 'weatheredConcrete', 2.48, 0.14, 1.58, 0.02, { p: [0, 0.07, -0.1] });
  f.box('riser_trim', 'darkIron', 2.5, 0.035, 1.6, { p: [0, 0.14, -0.1] });
  for (const rx of [-1.18, 1.18]) {
    for (const rz of [-0.82, 0.62]) {
      f.box('riser_rust_bumpers', 'rust', 0.12, 0.16, 0.12, { p: [rx, 0.08, rz] });
    }
  }

  // Twin side-by-side brutalist scuffed PA speaker towers (sub-bass bins + line-array tops)
  for (const tx of [-0.62, 0.62]) {
    f.chamferBox('sub_cabinets', 'obsidian', 1.02, 0.92, 0.92, 0.025, { p: [tx, 0.6, -0.12] });
    f.box('sub_grill', 'voidBlack', 0.88, 0.78, 0.05, { p: [tx, 0.6, 0.34] });
    for (const wy of [0.42, 0.78]) {
      f.torus('woofer_cones', 'oxidizedSteel', 0.16, 0.025, 6, 14, { p: [tx, wy, 0.32] });
    }
    // Heavy protective steel crash bars across sub-bass grill
    for (const by of [0.35, 0.6, 0.85]) {
      f.box('sub_crash_bars', 'darkIron', 0.92, 0.028, 0.04, { p: [tx, by, 0.37] });
    }

    // Mid-tier folded horn cabinet
    f.chamferBox('mid_cabinets', 'obsidian', 0.96, 0.76, 0.82, 0.02, { p: [tx, 1.46, -0.14] });
    f.box('mid_grill', 'voidBlack', 0.82, 0.62, 0.05, { p: [tx, 1.46, 0.27] });
    f.box('horn_throat', 'oxidizedSteel', 0.54, 0.26, 0.1, { p: [tx, 1.46, 0.23] });

    // Top 3 splayed line-array modules
    const arraySpecs = [
      { y: 2.04, z: -0.15, tilt: 0.06 },
      { y: 2.38, z: -0.13, tilt: 0.13 },
      { y: 2.71, z: -0.09, tilt: 0.2 },
    ];
    for (const mod of arraySpecs) {
      f.chamferBox('line_array', 'obsidian', 0.94, 0.3, 0.64, 0.015, {
        p: [tx, mod.y, mod.z],
        r: [mod.tilt, 0, 0],
      });
      f.box('array_face', 'voidBlack', 0.82, 0.22, 0.04, {
        p: [tx, mod.y - Math.sin(mod.tilt) * 0.1, mod.z + 0.31],
        r: [mod.tilt, 0, 0],
      });
    }

    // Dark iron rigging side plates + top bumper frame + pinhole sodium pilot diode
    for (const side of [-0.49, 0.49]) {
      f.box('rigging_plates', 'darkIron', 0.04, 1.04, 0.22, { p: [tx + side, 2.38, -0.12] });
    }
    f.box('fly_bumper', 'oxidizedSteel', 0.98, 0.08, 0.72, { p: [tx, 2.94, -0.12] });
    f.box('amp_pilot_led', 'emAmber', 0.036, 0.018, 0.025, { p: [tx + 0.34, 0.98, 0.36] });
  }

  // Central amp rack & heavy rubberized audio snake conduit between speaker columns
  f.chamferBox('amp_rack', 'darkIron', 0.32, 0.94, 0.68, 0.015, { p: [0, 0.61, -0.16] });
  for (let u = 0; u < 4; u++) {
    f.box('rack_faceplates', 'oxidizedSteel', 0.26, 0.12, 0.04, { p: [0, 0.32 + u * 0.18, 0.19] });
  }
  f.box('rack_status_led', 'emAmber', 0.07, 0.018, 0.02, { p: [0, 0.94, 0.2] });
  f.tube(
    'audio_snake',
    'rubber',
    [
      [0, 0.45, 0.22],
      [0.08, 0.18, 0.45],
      [0.24, 0.04, 0.62],
    ],
    0.032,
    10,
    5,
  );

  // Twin angled floor monitor wedges splayed in front of the PA stack
  for (const [wx, wyaw] of [
    [-0.66, 0.22],
    [0.66, -0.22],
  ]) {
    f.chamferBox('floor_wedges', 'obsidian', 0.72, 0.3, 0.48, 0.02, {
      p: [wx, 0.16, 0.66],
      r: [-0.42, wyaw, 0],
    });
    f.box('wedge_grills', 'voidBlack', 0.62, 0.22, 0.04, {
      p: [wx - Math.sin(wyaw) * 0.1, 0.25, 0.66 + Math.cos(wyaw) * 0.1],
      r: [-0.42, wyaw, 0],
    });
    f.box('wedge_feet', 'rubber', 0.68, 0.06, 0.42, { p: [wx, 0.03, 0.66], r: [0, wyaw, 0] });
  }
  return f;
}

// ---------------------------------------------------------------------------
// 4. biome_ferrofluid_vat (ref-36 — Ferrofluid Forge)
// ---------------------------------------------------------------------------
function buildFerrofluidVat() {
  const f = new PartForge('biome_ferrofluid_vat');

  // Heavy octagonal oil-stained concrete & dark-iron containment plinth
  f.cyl('containment_plinth', 'weatheredConcrete', 1.28, 1.38, 0.26, 8, { p: [0, 0.13, 0] });
  f.cyl('soot_collar', 'sootStain', 1.22, 1.28, 0.08, 8, { p: [0, 0.25, 0] });
  f.cyl('plinth_rim', 'rust', 1.26, 1.26, 0.07, 8, { p: [0, 0.3, 0] });

  // Main oxidized copper-rust industrial slurry vat body
  f.cyl('vat_shell', 'rust', 1.02, 1.06, 2.05, 14, { p: [0, 1.32, 0] });
  f.cyl('vat_inner_wall', 'voidBlack', 0.88, 0.88, 1.98, 14, { p: [0, 1.33, 0] });

  // Corroded copper & dark-iron structural bands + 6 heavy vertical buttress fins
  for (const by of [0.68, 1.42, 2.26]) {
    f.torus('copper_bands', by < 1 ? 'verdigris' : 'copper', 1.05, 0.055, 6, 18, {
      p: [0, by, 0],
      r: [Math.PI / 2, 0, 0],
    });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    f.box('vat_buttresses', 'darkIron', 0.14, 1.96, 0.24, {
      p: [Math.cos(a) * 1.06, 1.3, Math.sin(a) * 1.06],
      r: [0, -a + Math.PI / 2, 0],
    });
  }

  // Ferrofluid concentric wave surface inside top of vat + heavy iron rim clamps + recessed amber slits
  f.cyl('ferro_pool_base', 'ferroSlurry', 0.88, 0.88, 0.12, 14, { p: [0, 2.16, 0] });
  for (const [r, h] of [
    [0.68, 0.09],
    [0.44, 0.13],
    [0.2, 0.18],
  ]) {
    f.torus('ferro_wave_crests', 'ferroSlurry', r, 0.055, 6, 16, {
      p: [0, 2.22 + h * 0.4, 0],
      r: [Math.PI / 2, 0, 0],
    });
  }
  f.cone('ferro_central_spike', 'ferroSlurry', 0.14, 0.38, 8, { p: [0, 2.38, 0] });
  f.torus('vat_lip_collar', 'darkIron', 0.92, 0.045, 5, 18, { p: [0, 2.33, 0], r: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    f.box('thermal_slits', 'emAmber', 0.22, 0.024, 0.04, {
      p: [Math.cos(a) * 0.96, 2.32, Math.sin(a) * 0.96],
      r: [0, -a + Math.PI / 2, 0],
    });
  }

  // Overhead magnetic agitator gantry bridge over the vat
  f.box('agitator_bridge', 'darkIron', 2.24, 0.14, 0.26, { p: [0, 2.92, 0] });
  for (const gx of [-1.04, 1.04]) {
    f.box('gantry_legs', 'rust', 0.14, 0.68, 0.22, { p: [gx, 2.58, 0] });
  }
  f.cyl('agitator_motor', 'copper', 0.22, 0.24, 0.42, 10, { p: [0, 3.14, 0] });
  f.cyl('agitator_probe', 'oxidizedSteel', 0.05, 0.03, 0.62, 8, { p: [0, 2.62, 0] });

  // Heavy side pipe manifold (intake + return pipes, bolted flanges, valve wheels)
  f.tube(
    'manifold_main_pipe',
    'copper',
    [
      [0.86, 1.92, 0.32],
      [1.36, 1.92, 0.32],
      [1.42, 1.25, 0.32],
      [1.42, 0.42, 0.32],
      [0.98, 0.42, 0.32],
    ],
    0.1,
    18,
    8,
  );
  f.tube(
    'manifold_return_pipe',
    'oxidizedSteel',
    [
      [0.86, 1.56, -0.32],
      [1.32, 1.56, -0.32],
      [1.32, 0.62, -0.32],
      [1.02, 0.62, -0.32],
    ],
    0.075,
    14,
    8,
  );
  f.chamferBox('pump_manifold_block', 'darkIron', 0.44, 0.56, 0.86, 0.02, { p: [1.36, 0.52, 0] });
  for (const vz of [-0.26, 0.26]) {
    f.torus('valve_wheels', 'rust', 0.14, 0.022, 5, 12, { p: [1.62, 0.62, vz], r: [0, Math.PI / 2, 0] });
  }
  f.cyl('exhaust_stack', 'rust', 0.09, 0.11, 1.22, 8, { p: [-1.18, 2.75, -0.24] });
  f.cyl('exhaust_soot_cap', 'sootStain', 0.105, 0.095, 0.14, 8, { p: [-1.18, 3.36, -0.24] });
  return f;
}

// ---------------------------------------------------------------------------
// 5. biome_amber_resin_pillar (ref-29 — Amber Dew)
// ---------------------------------------------------------------------------
function buildAmberResinPillar() {
  const f = new PartForge('biome_amber_resin_pillar');

  // Weathered dark concrete & soot-stained stepped octagonal plinth + resin collection trough
  f.cyl('plinth_base', 'weatheredConcrete', 0.76, 0.88, 0.26, 8, { p: [0, 0.13, 0] });
  f.cyl('resin_pool_collar', 'amberResin', 0.62, 0.68, 0.08, 10, { p: [0, 0.28, 0] });
  f.torus('trough_iron_rim', 'darkIron', 0.66, 0.04, 6, 12, { p: [0, 0.31, 0], r: [Math.PI / 2, 0, 0] });

  // Central espresso-black column core + 4 heavy fluted architectural fins
  f.cyl('column_core', 'espressoBlack', 0.34, 0.44, 3.45, 8, { p: [0, 2.0, 0] });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    f.box('column_flutes', 'espressoBlack', 0.18, 3.35, 0.28, {
      p: [Math.cos(a) * 0.4, 2.0, Math.sin(a) * 0.4],
      r: [0, -a, 0],
    });
  }

  // Corroded iron & weathered bronze containment collars + flared soot-stained capital
  for (const ry of [0.95, 2.1, 3.25]) {
    f.torus('iron_collars', 'darkIron', 0.48, 0.036, 6, 16, { p: [0, ry, 0], r: [Math.PI / 2, 0, 0] });
    f.torus('ochre_collars', 'ochre', 0.46, 0.022, 6, 16, { p: [0, ry + 0.03, 0], r: [Math.PI / 2, 0, 0] });
  }
  f.cyl('column_capital', 'espressoBlack', 0.68, 0.44, 0.28, 8, { p: [0, 3.84, 0] });
  f.box('capital_cap', 'sootStain', 1.2, 0.14, 1.2, { p: [0, 4.02, 0] });

  // Viscous amber resin nodules caught in industrial cage struts (mostly dark amberResin, sparse emAmber)
  const dewSpecs = [
    [0.34, 0.62, 0.34, 0.14, 'amberResin'],
    [0.32, 1.38, 0.32, 0.11, 'amberResin'],
    [0.31, 2.52, 0.31, 0.13, 'emAmber'],
    [-0.34, 1.05, 0.34, 0.13, 'emAmber'],
    [-0.32, 2.86, 0.32, 0.12, 'amberResin'],
    [-0.34, 1.78, -0.34, 0.15, 'amberResin'],
    [-0.3, 3.05, -0.3, 0.1, 'emAmber'],
    [0.34, 0.85, -0.34, 0.12, 'amberResin'],
    [0.32, 2.28, -0.32, 0.14, 'amberResin'],
    [0.3, 3.45, 0.28, 0.1, 'emAmber'],
  ];
  for (const [dx, dy, dz, r, mat] of dewSpecs) {
    f.sphere('amber_dew_nodes', mat, r, 10, 8, { p: [dx, dy, dz] });
  }

  // Oxidized iron & bronze extractor struts linking resin collection flutes
  const filaments = [
    [
      [0.34, 0.62, 0.34],
      [0.32, 1.38, 0.32],
    ],
    [
      [0.32, 1.38, 0.32],
      [0.31, 2.52, 0.31],
    ],
    [
      [-0.34, 1.05, 0.34],
      [-0.32, 2.86, 0.32],
    ],
    [
      [-0.34, 1.78, -0.34],
      [-0.3, 3.05, -0.3],
    ],
    [
      [0.34, 0.85, -0.34],
      [0.32, 2.28, -0.32],
    ],
    [
      [0.31, 2.52, 0.31],
      [0.3, 3.45, 0.28],
    ],
  ];
  for (const [a, b] of filaments) {
    f.strut('spore_filaments', 'rust', a, b, 0.018, 5, true);
  }
  return f;
}

// ---------------------------------------------------------------------------
// 6. biome_armillary_ring (ref-62 — Bloom Gallery / White Void Monument)
// ---------------------------------------------------------------------------
function buildArmillaryRing() {
  const f = new PartForge('biome_armillary_ring');

  // Stepped brutalist concrete & dark-iron pedestal + recessed steel floor grates
  f.cyl('pedestal_step_1', 'weatheredConcrete', 1.48, 1.56, 0.16, 8, { p: [0, 0.08, 0] });
  f.cyl('pedestal_step_2', 'darkIron', 1.18, 1.24, 0.18, 8, { p: [0, 0.25, 0] });
  f.cyl('pedestal_drum', 'obsidian', 0.72, 0.82, 0.52, 12, { p: [0, 0.58, 0] });

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    f.box('recessed_grates', 'oxidizedSteel', 0.52, 0.04, 0.14, {
      p: [Math.cos(a) * 1.24, 0.18, Math.sin(a) * 1.24],
      r: [0, -a + Math.PI / 2, 0],
    });
    f.box('marker_slits', 'emAmber', 0.12, 0.025, 0.03, {
      p: [Math.cos(a) * 1.32, 0.19, Math.sin(a) * 1.32],
      r: [0, -a + Math.PI / 2, 0],
    });
  }

  // Twin curved oxidized-steel gimbal cradle arms & heavy iron trunnion bearings
  for (const sx of [-1, 1]) {
    f.tube(
      'gimbal_cradle',
      'darkIron',
      [
        [sx * 0.54, 0.8, 0],
        [sx * 1.12, 1.42, 0],
        [sx * 1.26, 2.35, 0],
      ],
      0.08,
      10,
      8,
    );
    f.cyl('trunnion_hubs', 'oxidizedSteel', 0.13, 0.13, 0.18, 10, {
      p: [sx * 1.26, 2.35, 0],
      r: [0, 0, Math.PI / 2],
    });
  }

  const center = [0, 2.35, 0];
  // Heavy solid oxidized-steel, dark-iron & weathered-brass astronomical rings (no glowing neon hoops)
  f.torus('outer_ring_frame', 'darkIron', 1.14, 0.058, 6, 28, { p: center, r: [0.32, 0.18, 0] });
  f.torus('outer_ring_inlay', 'ochre', 1.07, 0.018, 5, 28, { p: center, r: [0.32, 0.18, 0] });

  // Middle gyroscopic ring (oxidized steel + matte crimson degree ring)
  f.torus('mid_ring_frame', 'oxidizedSteel', 0.86, 0.045, 6, 24, { p: center, r: [-0.65, 0.52, 0.3] });
  f.torus('mid_ring_band', 'crimsonPaint', 0.8, 0.016, 5, 24, { p: center, r: [-0.65, 0.52, 0.3] });

  // Inner meridian ring + matte dark-iron core sphere with restrained UV calibration collar
  f.torus('inner_ring_frame', 'gunmetal', 0.58, 0.036, 6, 22, { p: center, r: [1.1, -0.4, 0.7] });
  f.torus('inner_ring_tick', 'chalkWhite', 0.53, 0.012, 5, 22, { p: center, r: [1.1, -0.4, 0.7] });
  f.sphere('core_orb', 'darkIron', 0.28, 14, 10, { p: center });
  f.torus('core_equator', 'emVioletSubtle', 0.29, 0.012, 5, 20, { p: center, r: [Math.PI / 2 - 0.25, 0, 0] });
  return f;
}

// ---------------------------------------------------------------------------
// 7. biome_violet_truss (ref-19 — Triptych Monolith Gallery Truss)
// ---------------------------------------------------------------------------
function buildVioletTruss() {
  const f = new PartForge('biome_violet_truss');

  // Freestanding riveted dark-iron gallery ceiling truss rig (5.2m wide)
  const spanHalf = 2.4;
  const towerH = 3.7;

  // Twin slender dark-iron vertical box-truss stanchions on weathered concrete anchor pads
  for (const sx of [-spanHalf, spanHalf]) {
    f.chamferBox('base_plates', 'weatheredConcrete', 0.68, 0.12, 0.68, 0.02, { p: [sx, 0.06, 0] });
    f.box('base_gussets', 'rust', 0.52, 0.06, 0.52, { p: [sx, 0.14, 0] });
    for (const cx of [-0.16, 0.16]) {
      for (const cz of [-0.16, 0.16]) {
        f.cyl('tower_chords', 'darkIron', 0.03, 0.03, towerH, 6, { p: [sx + cx, 0.12 + towerH / 2, cz] });
      }
    }
    for (const ty of [0.95, 1.9, 2.85, 3.68]) {
      f.box('tower_bracing', 'oxidizedSteel', 0.36, 0.045, 0.36, { p: [sx, ty, 0] });
    }
  }

  // Overhead horizontal 4-chord gallery ceiling space-frame truss
  const yBot = 3.76;
  const yTop = 4.24;
  const zHalf = 0.22;
  const beamLen = 5.4;
  for (const cy of [yBot, yTop]) {
    for (const cz of [-zHalf, zHalf]) {
      f.cyl('overhead_chords', 'darkIron', 0.038, 0.038, beamLen, 6, {
        p: [0, cy, cz],
        r: [0, 0, Math.PI / 2],
      });
    }
  }

  // Diagonal web struts along front, back, and underside of overhead truss
  const bays = 8;
  const dx = beamLen / bays;
  for (let i = 0; i < bays; i++) {
    const x0 = -beamLen / 2 + i * dx;
    const x1 = x0 + dx;
    for (const cz of [-zHalf, zHalf]) {
      f.strut('truss_webs', 'oxidizedSteel', [x0, yBot, cz], [x1, yTop, cz], 0.018, 5, true);
      f.strut('truss_webs', 'oxidizedSteel', [x0, yTop, cz], [x1, yBot, cz], 0.018, 5, true);
    }
    f.box('truss_crossbars', 'rust', 0.045, 0.04, zHalf * 2 + 0.06, { p: [x0, yBot, 0] });
  }
  f.box('truss_crossbars', 'rust', 0.045, 0.04, zHalf * 2 + 0.06, { p: [beamLen / 2, yBot, 0] });

  // Heavy steel cable tray + draped power feeder along overhead beam (replaces glowing neon tube)
  f.box('cable_tray', 'darkIron', 4.6, 0.06, 0.16, { p: [0, yBot - 0.03, 0] });
  f.tube(
    'feeder_cable',
    'rubber',
    [
      [-2.35, 0.4, -0.18],
      [-2.35, 3.7, -0.16],
      [-1.0, 3.74, -0.05],
      [1.0, 3.74, 0.05],
      [2.35, 3.7, 0.16],
    ],
    0.024,
    16,
    5,
  );

  // 5 Caged industrial Fresnel par-cans clamped under truss with dim recessed filament lenses
  for (const lx of [-1.8, -0.9, 0, 0.9, 1.8]) {
    f.cyl('rig_cans', 'darkIron', 0.07, 0.08, 0.2, 8, { p: [lx, yBot - 0.15, 0.16], r: [0.32, 0, 0] });
    f.cyl('rig_lens', 'emVioletSubtle', 0.052, 0.052, 0.02, 8, {
      p: [lx, yBot - 0.23, 0.19],
      r: [0.32, 0, 0],
    });
  }
  return f;
}

// ---------------------------------------------------------------------------
// 8. biome_prism_spire (ref-38 — Polarized Prism)
// ---------------------------------------------------------------------------
function buildPrismSpire() {
  const f = new PartForge('biome_prism_spire');

  // Weathered dark concrete & iron hexagonal plinth + corroded steel survey clamp brackets
  f.cyl('plinth_base', 'weatheredConcrete', 0.96, 1.08, 0.22, 6, { p: [0, 0.11, 0] });
  f.cyl('plinth_ruby_step', 'darkIron', 0.72, 0.82, 0.2, 6, { p: [0, 0.32, 0] });
  f.torus('clamp_collar', 'rust', 0.68, 0.052, 6, 6, { p: [0, 0.44, 0], r: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    f.chamferBox('plinth_claws', 'oxidizedSteel', 0.13, 0.36, 0.19, 0.015, {
      p: [Math.cos(a) * 0.7, 0.38, Math.sin(a) * 0.7],
      r: [0, -a + Math.PI / 2, 0.22],
    });
  }

  // Main towering faceted obsidian-basalt & dark ruby crystal spire + secondary shards
  f.cyl('main_crystal_shaft', 'rubyCrystal', 0.25, 0.52, 3.25, 6, { p: [0, 2.02, 0], r: [0.03, 0.2, -0.04] });
  f.cone('main_crystal_tip', 'rubyCrystal', 0.25, 0.86, 6, { p: [-0.08, 4.06, 0.05], r: [0.03, 0.2, -0.04] });
  f.cyl('inner_obsidian_core', 'rubyBlack', 0.16, 0.36, 2.6, 6, {
    p: [0.02, 1.7, -0.02],
    r: [0.03, 0.5, -0.04],
  });

  f.cyl('shard_left_shaft', 'rubyBlack', 0.15, 0.3, 2.1, 5, {
    p: [-0.46, 1.34, 0.16],
    r: [0.08, 0.3, 0.22],
  });
  f.cone('shard_left_tip', 'rubyCrystal', 0.15, 0.56, 5, {
    p: [-0.7, 2.6, 0.25],
    r: [0.08, 0.3, 0.22],
  });

  f.cyl('shard_right_shaft', 'rubyBlack', 0.14, 0.27, 1.74, 5, {
    p: [0.46, 1.18, -0.14],
    r: [-0.06, -0.2, -0.24],
  });
  f.cone('shard_right_tip', 'rubyCrystal', 0.14, 0.48, 5, {
    p: [0.68, 2.22, -0.19],
    r: [-0.06, -0.2, -0.24],
  });

  f.cyl('shard_rear_shaft', 'rubyBlack', 0.11, 0.22, 1.4, 5, {
    p: [-0.14, 1.0, -0.46],
    r: [-0.22, 0.1, 0.08],
  });
  f.cone('shard_rear_tip', 'rubyCrystal', 0.11, 0.38, 5, {
    p: [-0.2, 1.84, -0.64],
    r: [-0.22, 0.1, 0.08],
  });

  // Bolted iron survey tension collars + razor-thin polarized fracture seams (ref-38)
  for (const cy of [1.42, 2.64]) {
    f.torus('survey_collars', 'darkIron', cy < 2 ? 0.44 : 0.34, 0.032, 6, 6, {
      p: [0, cy, 0],
      r: [Math.PI / 2, 0, 0],
    });
  }
  const chevronPairs = [
    [
      [-0.34, 0.84, 0.4],
      [0.02, 1.48, 0.44],
    ],
    [
      [0.02, 1.48, 0.44],
      [0.36, 0.94, 0.34],
    ],
    [
      [-0.3, 1.92, 0.35],
      [0.0, 2.66, 0.38],
    ],
    [
      [0.0, 2.66, 0.38],
      [0.31, 2.04, 0.3],
    ],
  ];
  for (const [a, b] of chevronPairs) {
    f.strut('turquoise_chevron_edge', 'emCyan', a, b, 0.013, 5);
  }
  // Thin oxidized brass & muted amber stress-fracture rods
  f.strut('amber_prism_seam', 'ochre', [0.34, 0.72, -0.35], [0.06, 3.25, -0.25], 0.014, 5);
  f.strut('amber_prism_seam', 'emAmber', [-0.46, 0.65, 0.22], [-0.56, 2.15, 0.24], 0.011, 5);
  f.box('base_survey_plate', 'darkIron', 0.76, 0.1, 0.08, { p: [0, 0.32, 0.75] });
  f.box('base_prism_slit', 'emCyan', 0.44, 0.022, 0.04, { p: [0, 0.32, 0.77] });
  return f;
}

// ---------------------------------------------------------------------------
// Catalog + GLTFExporter -> gltf-transform optimize (meshopt) -> validate
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'biome_corroded_pylon', build: buildCorrodedPylon },
  { id: 'biome_cyanotype_arch', build: buildCyanotypeArch },
  { id: 'biome_sodium_pa_stack', build: buildSodiumPaStack },
  { id: 'biome_ferrofluid_vat', build: buildFerrofluidVat },
  { id: 'biome_amber_resin_pillar', build: buildAmberResinPillar },
  { id: 'biome_armillary_ring', build: buildArmillaryRing },
  { id: 'biome_violet_truss', build: buildVioletTruss },
  { id: 'biome_prism_spire', build: buildPrismSpire },
];

async function exportAndOptimize(entry, exporter, io, tmpDir) {
  const forge = entry.build();
  forge.groundCenter();
  const { scene, dispose } = forge.buildScene();

  const glbBuffer = await exporter.parseAsync(scene, { binary: true });
  dispose();

  const rawPath = path.join(tmpDir, `${entry.id}.raw.glb`);
  const outPath = path.join(OUT_DIR, `${entry.id}.glb`);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(rawPath, Buffer.from(glbBuffer));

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
    throw new Error(`${entry.id}: ${tris} tris exceeds budget (${TRI_BUDGET})`);
  }
  if (Math.abs(minY) > 0.05) {
    throw new Error(`${entry.id}: ground pivot off-center (minY=${minY.toFixed(3)})`);
  }

  return {
    id: entry.id,
    file: path.relative(ROOT, outPath),
    tris,
    materials,
    bytes,
    kb: (bytes / 1024).toFixed(2),
    minY: Number(minY.toFixed(3)),
    valid,
  };
}

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const exporter = new GLTFExporter();

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-biomes-a-'));
process.on('exit', () => fs.rmSync(tmpDir, { recursive: true, force: true }));

const results = [];
for (const entry of CATALOG) {
  const res = await exportAndOptimize(entry, exporter, io, tmpDir);
  results.push(res);
  console.log(
    `[forge-biomes-a] ${res.file} | ${res.tris}/${TRI_BUDGET} tris | ${res.materials} mats | ${res.kb} KB | minY=${res.minY} | valid=${res.valid}`,
  );
}

console.log(`\n[forge-biomes-a] Forged and validated ${results.length} biome landmark GLBs.`);
