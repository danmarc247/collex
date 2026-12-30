#!/usr/bin/env node
/**
 * Sector I–III Biome Landmark GLB Forge for Collex (`Collex-at7.1`–`9`).
 *
 * Generates 2 multi-part, PBR-authored, meshopt-compressed GLB landmarks in
 * `public/assets/landmarks/biome_*.glb` (<= 3,000 tris each, ground-centered pivot):
 *  1. biome_amber_resin_pillar.glb  (ref-29:    amber_dew)
 *  2. biome_armillary_ring.glb      (ref-62:    bloom_gallery / hub_gallery)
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
// 1. biome_amber_resin_pillar (ref-29 — Amber Dew)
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
// 2. biome_armillary_ring (ref-62 — Bloom Gallery / White Void Monument)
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
// Catalog + GLTFExporter -> gltf-transform optimize (meshopt) -> validate
// ---------------------------------------------------------------------------
const CATALOG = [
  { id: 'biome_amber_resin_pillar', build: buildAmberResinPillar },
  { id: 'biome_armillary_ring', build: buildArmillaryRing },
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
