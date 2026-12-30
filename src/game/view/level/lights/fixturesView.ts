/**
 * Fixtures view: every level light drawn as its fixture model, instanced per light kind, plus
 * one instanced mesh of poles (unit cylinder scaled to each lamp's height).
 *
 * `setLevels(levels, frustum)` copies this frame's flicker levels (indexed like level.lights) into the
 * per-instance aLevel attributes. No allocation per frame.
 */

import * as THREE from 'three/webgpu';
import { freezeStaticSubtree } from '../../../../engine/freezeStatic';
import type { Level, LevelLight } from '../../../../sim/level';
import { castModel } from '../../actors/foundry';
import { instanceCapacity } from '../../instances';
import { recolour } from '../harmony/finishes';
import { isNeon } from '../harmony/zoneLights';
import { ZONE_PALETTES, type ZonePalette } from '../harmony/zonePalettes';
import { FX } from '../kit/partKit';
import { castKit } from '../props/propBuilders';
import { buildFixtureGeometry, FIXTURES } from './fixtureBuilders';
import { createBarrelFireMaterial, getFixtureUniforms } from './fixtureMaterial';

type LightKind = LevelLight['kind'];
export type HubFixtureVariant = 'foundry' | 'gallery' | 'bleach' | 'collapse';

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

export function buildHubPoleGeometry(variant: HubFixtureVariant) {
  return castModel(`pole_${variant}`);
}

/** Lamp posts in the metal of the Zone. */
export function createPoleMaterial(palette: ZonePalette): THREE.MeshStandardNodeMaterial {
  const material = new THREE.MeshStandardNodeMaterial({
    color: palette.pale ? palette.metal : palette.second,
    roughness: palette.pale ? 0.42 : 0.55,
    metalness: palette.pale ? 0.35 : 0.6,
  });
  material.name = 'fixture-poles';
  return material;
}

export function buildHubFixtureGeometry(kind: LightKind, variant: HubFixtureVariant) {
  return kind === 'flood' || kind === 'sodium'
    ? castKit(`fixture_${variant}_${kind}`, FX.LAMP)
    : buildFixtureGeometry(kind);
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
  palette?: ZonePalette,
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
  let hubPoleMat: THREE.Material | null = null;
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
    if (palette) recolour(geo, palette, isNeon(kind) ? 'housing' : 'furniture');
    const tint = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
    const lvl = new THREE.InstancedBufferAttribute(new Float32Array(list.length).fill(1), 1);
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
    if (hubVariant) {
      poleGeo = buildHubPoleGeometry(hubVariant);
      hubPoleMat = createPoleMaterial(ZONE_PALETTES[`hub_${hubVariant}`]);
    } else {
      poleGeo = castModel('pole_base');
    }
    const poleMesh = new THREE.InstancedMesh(
      poleGeo,
      hubPoleMat ?? poleMaterial,
      instanceCapacity(poles.length),
    );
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
        // Without a copy on screen it would still pass through the renderer, and once more for its shadow.
        b.mesh.visible = n > 0;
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
      hubPoleMat?.dispose();
      ownedBarrelFireMat?.dispose();
    },
  };
}
