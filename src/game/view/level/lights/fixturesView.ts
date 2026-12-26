/**
 * Fixtures view: every level light drawn as its fixture model, instanced per light kind, plus
 * one instanced mesh of poles (unit cylinder scaled to each lamp's height).
 *
 * `setLevels(levels, frustum)` copies this frame's flicker levels (indexed like level.lights) into the
 * per-instance aLevel attributes. No allocation per frame.
 */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { freezeStaticSubtree } from '../../../../engine/freezeStatic';
import type { Level, LevelLight } from '../../../../sim/level';
import { instanceCapacity } from '../../instances';
import { DETAIL, FX, PartKit } from '../kit/partKit';
import { C } from '../props/propBuilders';
import { buildFixtureGeometry, FIXTURES } from './fixtureBuilders';
import { createBarrelFireMaterial, getFixtureUniforms } from './fixtureMaterial';

type LightKind = LevelLight['kind'];
export type HubFixtureVariant = 'foundry' | 'gallery' | 'bleach' | 'collapse';

const HUB_METAL = { roughness: 0.5, metalness: 0.7 };
const HUB_LAMP = { emissive: 1, fx: FX.LAMP, roughness: 0.3 };

/**
 * Selects a sector-distinct instanced fixture silhouette for Outposts II–V (`hub` at `depth >= 1`).
 * Always returns `null` for depth-0 hub (`projection_sanctuary`), `reference`, `tenement`,
 * `foundry`, and `stacks` so all 5 `@visual` golden scenes remain pixel-identical.
 */
export function resolveHubFixtureVariant(
  level: Partial<Pick<Level, 'theme' | 'depth' | 'tilesetId'>>,
): HubFixtureVariant | null {
  if (level.theme !== 'hub') return null;
  if (level.tilesetId === 'projection_sanctuary') return null;
  if (level.tilesetId === 'hub_foundry') return 'foundry';
  if (level.tilesetId === 'hub_gallery') return 'gallery';
  if (level.tilesetId === 'hub_bleach') return 'bleach';
  if (level.tilesetId === 'hub_collapse') return 'collapse';
  const depth = level.depth ?? 0;
  if (depth <= 0) return null;
  const mod = Math.abs(depth) % 5;
  if (mod === 1) return 'foundry';
  if (mod === 2) return 'gallery';
  if (mod === 3) return 'bleach';
  if (mod === 4) return 'collapse';
  return null;
}

function boxPart(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rotZ = 0,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rotZ !== 0) g.rotateZ(rotZ);
  g.translate(x, y, z);
  return g;
}

/** Unit-height `[0..1]` instanced stanchion geometry per later hub sector (0 extra draw calls). */
function buildHubPoleGeometry(variant: HubFixtureVariant): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  if (variant === 'foundry') {
    // Sector II Kiln Yard: heavy double-bar industrial hooded gantry frame (7 boxes = 252 verts).
    parts.push(boxPart(0.46, 0.055, 0.24, 0, 0.0275, 0));
    parts.push(boxPart(0.065, 0.945, 0.08, -0.15, 0.5275, 0));
    parts.push(boxPart(0.065, 0.945, 0.08, 0.15, 0.5275, 0));
    parts.push(boxPart(0.32, 0.03, 0.06, 0, 0.26, 0));
    parts.push(boxPart(0.32, 0.03, 0.06, 0, 0.58, 0));
    parts.push(boxPart(0.32, 0.03, 0.06, 0, 0.86, 0));
    parts.push(boxPart(0.42, 0.04, 0.11, 0, 0.98, 0));
  } else if (variant === 'gallery') {
    // Sector III Glass Walk: slim twin-column gallery stanchion (4 boxes = 144 verts).
    parts.push(boxPart(0.34, 0.045, 0.18, 0, 0.0225, 0));
    parts.push(boxPart(0.045, 0.955, 0.055, -0.09, 0.5225, 0));
    parts.push(boxPart(0.045, 0.955, 0.055, 0.09, 0.5225, 0));
    parts.push(boxPart(0.26, 0.035, 0.09, 0, 0.9825, 0));
  } else if (variant === 'bleach') {
    // Sector IV White Annex: pale brushed architectural drafting gantry mast (5 boxes = 180 verts).
    parts.push(boxPart(0.36, 0.045, 0.28, 0, 0.0225, 0));
    parts.push(boxPart(0.075, 0.955, 0.12, 0, 0.5225, -0.03));
    parts.push(boxPart(0.024, 0.78, 0.16, 0, 0.48, 0.06));
    parts.push(boxPart(0.06, 0.045, 0.34, 0, 0.96, 0.08));
    parts.push(boxPart(0.38, 0.025, 0.055, 0, 0.88, 0.02));
  } else {
    // Sector V Sump 5: weathered angular tripod work stanchion (6 boxes = 216 verts).
    parts.push(boxPart(0.38, 0.04, 0.34, 0, 0.02, 0));
    parts.push(boxPart(0.075, 0.96, 0.075, 0, 0.52, 0));
    parts.push(boxPart(0.045, 0.42, 0.05, -0.11, 0.21, 0.05, -0.34));
    parts.push(boxPart(0.045, 0.42, 0.05, 0.11, 0.21, -0.05, 0.34));
    parts.push(boxPart(0.15, 0.055, 0.15, 0, 0.48, 0));
    parts.push(boxPart(0.24, 0.035, 0.09, 0.04, 0.84, 0.04));
  }
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) throw new Error(`fixtures: failed to merge hub pole geometry (${variant})`);
  merged.computeBoundingSphere();
  return merged;
}

function createHubPoleMaterial(variant: HubFixtureVariant): THREE.MeshStandardNodeMaterial {
  const mat =
    variant === 'bleach'
      ? new THREE.MeshStandardNodeMaterial({ color: 0xc2c8d2, roughness: 0.36, metalness: 0.55 })
      : variant === 'foundry'
        ? new THREE.MeshStandardNodeMaterial({ color: 0x34281f, roughness: 0.68, metalness: 0.62 })
        : variant === 'gallery'
          ? new THREE.MeshStandardNodeMaterial({ color: 0x2a2434, roughness: 0.42, metalness: 0.72 })
          : new THREE.MeshStandardNodeMaterial({ color: 0x3b2c26, roughness: 0.82, metalness: 0.42 });
  mat.name = `fixture-poles-${variant}`;
  return mat;
}

function buildHubFixtureGeometry(kind: LightKind, variant: HubFixtureVariant): THREE.BufferGeometry {
  if (kind !== 'flood' && kind !== 'sodium') return buildFixtureGeometry(kind);
  const k = new PartKit();
  if (variant === 'bleach' && kind === 'flood') {
    // Pale brushed aluminum drafting flood cassette + recessed lens + rear fin.
    const alu = { roughness: 0.34, metalness: 0.58 };
    const yoke = { roughness: 0.46, metalness: 0.5 };
    k.box(0.86, 0.22, 0.36, 0, -0.14, 0.04, 0xcdd2da, { ...alu, rot: [0.78, 0, 0] });
    k.box(0.92, 0.06, 0.14, 0, -0.02, -0.08, 0x9aa2b0, yoke);
    k.box(0.05, 0.28, 0.08, -0.44, -0.26, -0.04, 0x8c94a0, yoke);
    k.box(0.05, 0.28, 0.08, 0.44, -0.26, -0.04, 0x8c94a0, yoke);
    k.add(new THREE.PlaneGeometry(0.74, 0.26), 0, -0.22, 0.14, 0xffffff, {
      ...HUB_LAMP,
      rot: [0.78 - Math.PI / 2, 0, 0],
    });
    return k.build();
  }
  if (variant === 'foundry' && kind === 'sodium') {
    // Heavy hooded industrial kiln sodium luminaire with side baffles and cooling fins.
    const iron = { roughness: 0.64, metalness: 0.64, detail: DETAIL.RUST };
    k.box(0.94, 0.18, 0.48, 0, 0.03, 0, 0x2c241e, iron);
    k.box(0.98, 0.08, 0.06, 0, -0.05, 0.22, C.darkSteel, HUB_METAL);
    k.box(0.98, 0.08, 0.06, 0, -0.05, -0.22, C.darkSteel, HUB_METAL);
    k.box(0.06, 0.16, 0.48, -0.46, -0.04, 0, 0x3b2d22, iron);
    k.box(0.06, 0.16, 0.48, 0.46, -0.04, 0, 0x3b2d22, iron);
    k.add(new THREE.PlaneGeometry(0.76, 0.3), 0, -0.06, 0, 0xffffff, {
      ...HUB_LAMP,
      rot: [Math.PI / 2, 0, 0],
    });
    return k.build();
  }
  if (variant === 'collapse' && (kind === 'flood' || kind === 'sodium')) {
    // Caged angular sump work flood/sodium housing with heavy protective guard bars.
    const worn = { roughness: 0.78, metalness: 0.48, detail: DETAIL.RUST };
    k.box(0.76, 0.34, 0.34, 0, -0.16, 0, 0x3a2b24, { ...worn, rot: [0.82, 0, 0] });
    k.box(0.84, 0.05, 0.05, 0, -0.3, 0.16, C.rust, worn);
    k.box(0.84, 0.05, 0.05, 0, -0.1, 0.18, C.rust, worn);
    k.box(0.05, 0.34, 0.06, -0.38, -0.22, 0.14, C.darkSteel, HUB_METAL);
    k.box(0.05, 0.34, 0.06, 0.38, -0.22, 0.14, C.darkSteel, HUB_METAL);
    k.box(0.12, 0.36, 0.12, 0, -0.34, -0.1, C.darkSteel, HUB_METAL);
    k.add(new THREE.PlaneGeometry(0.62, 0.28), 0, -0.22, 0.13, 0xffffff, {
      ...HUB_LAMP,
      rot: [0.82 - Math.PI / 2, 0, 0],
    });
    return k.build();
  }
  return buildFixtureGeometry(kind);
}

interface KindBatch {
  mesh: THREE.InstancedMesh;
  lamp?: {
    lights: Int32Array;
    level: THREE.InstancedBufferAttribute;
    tint: THREE.InstancedBufferAttribute;
    colors: Float32Array;
    uploaded: boolean;
  };
  transforms: Float32Array;
  bounds: THREE.Sphere[];
  slots: Int32Array;
}

export interface FixturesPart {
  readonly meshes: THREE.Mesh[];
  /** Fixture instance count (equals level.lights.length). */
  readonly count: number;
  setLevels(levels: Float32Array, frustum: THREE.Frustum): void;
  dispose(): void;
}

export function createFixtures(
  level: Pick<Level, 'lights'> & Partial<Pick<Level, 'theme' | 'depth' | 'tilesetId'>>,
  material: THREE.Material,
  poleMaterial: THREE.Material,
  barrelFireMaterial?: THREE.Material,
): FixturesPart {
  const hubVariant = resolveHubFixtureVariant(level);
  const byKind = new Map<LightKind, number[]>();
  level.lights.forEach((l, i) => {
    const list = byKind.get(l.kind) ?? [];
    list.push(i);
    byKind.set(l.kind, list);
  });
  const batches: KindBatch[] = [];
  const meshes: THREE.Mesh[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3(1, 1, 1);
  const color = new THREE.Color();
  const poles: { x: number; z: number; h: number; rot: number }[] = [];
  let ownedPoleMat: THREE.Material | null = null;
  let ownedBarrelFireMat: THREE.Material | null = null;
  const fixtureU = getFixtureUniforms(material);
  if (byKind.has('barrel_fire') && !barrelFireMaterial && fixtureU) {
    ownedBarrelFireMat = createBarrelFireMaterial(fixtureU);
  }
  const activeBarrelFireMat = barrelFireMaterial ?? ownedBarrelFireMat ?? material;

  for (const kind of [...byKind.keys()].sort()) {
    const list = byKind.get(kind) ?? [];
    const spec = FIXTURES[kind];
    const geo = hubVariant ? buildHubFixtureGeometry(kind, hubVariant) : buildFixtureGeometry(kind);
    const tint = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
    const lvl = new THREE.InstancedBufferAttribute(new Float32Array(list.length).fill(1), 1);
    lvl.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aTint', tint);
    geo.setAttribute('aLevel', lvl);
    const meshMat = kind === 'barrel_fire' ? activeBarrelFireMat : material;
    const mesh = new THREE.InstancedMesh(geo, meshMat, instanceCapacity(list.length));
    mesh.count = list.length;
    mesh.name = `fixture-${kind}`;
    mesh.castShadow = kind === 'barrel_fire';
    mesh.receiveShadow = false;
    geo.computeBoundingSphere();
    const bounds: THREE.Sphere[] = [];
    list.forEach((li, slot) => {
      const l = level.lights[li];
      if (!l) return;
      q.setFromAxisAngle(up, (l.rot * Math.PI) / 2);
      pos.set(l.x, spec.anchor === 'light' ? l.y : 0, l.z);
      m.compose(pos, q, scale);
      mesh.setMatrixAt(slot, m);
      const sphere = (geo.boundingSphere as THREE.Sphere).clone().applyMatrix4(m);
      // The key casts a barrel shadow less than one barrel height along the ground.
      if (mesh.castShadow) sphere.radius += 2;
      bounds.push(sphere);
      color.setHex(l.color);
      tint.setXYZ(slot, color.r, color.g, color.b);
      if (spec.poleTop !== null) {
        poles.push({ x: l.x, z: l.z, h: Math.max(0.2, l.y + spec.poleTop), rot: l.rot });
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    batches.push({
      mesh,
      lamp: {
        lights: Int32Array.from(list),
        level: lvl,
        tint,
        colors: new Float32Array(tint.array),
        uploaded: false,
      },
      bounds,
      transforms: new Float32Array(mesh.instanceMatrix.array),
      slots: Int32Array.from(list, (_, i) => i),
    });
    meshes.push(mesh);
  }

  if (poles.length > 0) {
    let poleGeo: THREE.BufferGeometry;
    let activePoleMat = poleMaterial;
    if (hubVariant) {
      poleGeo = buildHubPoleGeometry(hubVariant);
      ownedPoleMat = createHubPoleMaterial(hubVariant);
      activePoleMat = ownedPoleMat;
    } else {
      poleGeo = new THREE.CylinderGeometry(0.05, 0.07, 1, 6, 1, true);
      poleGeo.translate(0, 0.5, 0);
    }
    const poleMesh = new THREE.InstancedMesh(poleGeo, activePoleMat, instanceCapacity(poles.length));
    poleMesh.count = poles.length;
    poleMesh.name = 'fixture-poles';
    poleMesh.castShadow = true;
    poleMesh.receiveShadow = true;
    const bounds: THREE.Sphere[] = [];
    poles.forEach((p, i) => {
      if (hubVariant) {
        q.setFromAxisAngle(up, (p.rot * Math.PI) / 2);
        pos.set(p.x, 0, p.z);
        scale.set(1, p.h, 1);
        m.compose(pos, q, scale);
      } else {
        m.makeScale(1, p.h, 1).setPosition(p.x, 0, p.z);
      }
      poleMesh.setMatrixAt(i, m);
      // Include the full pole and the reach of its ground shadow.
      bounds.push(new THREE.Sphere(new THREE.Vector3(p.x, 0, p.z), p.h + (hubVariant ? 0.5 : 0.2)));
    });
    poleMesh.instanceMatrix.needsUpdate = true;
    poleMesh.computeBoundingSphere();
    batches.push({
      mesh: poleMesh,
      bounds,
      transforms: new Float32Array(poleMesh.instanceMatrix.array),
      slots: Int32Array.from(poles, (_, i) => i),
    });
    meshes.push(poleMesh);
  }

  for (const mesh of meshes) freezeStaticSubtree(mesh);

  return {
    meshes,
    count: level.lights.length,
    setLevels(levels, frustum) {
      for (const b of batches) {
        const lamp = b.lamp;
        let n = 0;
        let changed = false;
        let levelDirty = false;
        const levelArr = lamp ? (lamp.level.array as Float32Array) : null;
        for (let i = 0; i < b.bounds.length; i++) {
          const bound = b.bounds[i];
          if (!bound || !frustum.intersectsSphere(bound)) continue;
          if (b.slots[n] !== i) {
            b.slots[n] = i;
            m.fromArray(b.transforms, i * 16);
            b.mesh.setMatrixAt(n, m);
            if (lamp) {
              color.fromArray(lamp.colors, i * 3);
              lamp.tint.setXYZ(n, color.r, color.g, color.b);
            }
            changed = true;
          }
          if (lamp && levelArr) {
            const nextLvl = levels[lamp.lights[i] ?? 0] ?? 1;
            if (levelArr[n] !== nextLvl) {
              levelArr[n] = nextLvl;
              levelDirty = true;
            }
          }
          n++;
        }
        b.mesh.count = n;
        if (changed && n > 0) {
          b.mesh.instanceMatrix.clearUpdateRanges();
          b.mesh.instanceMatrix.addUpdateRange(0, n * 16);
          b.mesh.instanceMatrix.needsUpdate = true;
          if (lamp) {
            lamp.tint.clearUpdateRanges();
            lamp.tint.addUpdateRange(0, n * 3);
            lamp.tint.needsUpdate = true;
          }
        }
        if (n && lamp && (levelDirty || changed || !lamp.uploaded)) {
          lamp.uploaded = true;
          lamp.level.clearUpdateRanges();
          lamp.level.addUpdateRange(0, n);
          lamp.level.needsUpdate = true;
        }
      }
    },
    dispose() {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        (mesh as THREE.InstancedMesh).dispose?.();
      }
      ownedPoleMat?.dispose();
      ownedBarrelFireMat?.dispose();
    },
  };
}
