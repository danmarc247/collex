/**
 * Fixtures view: every level light drawn as its fixture model, instanced per light kind, plus
 * one instanced mesh of poles (unit cylinder scaled to each lamp's height).
 *
 * `setLevels(levels, frustum)` copies this frame's flicker levels (indexed like level.lights) into the
 * per-instance aLevel attributes. No allocation per frame.
 */
import * as THREE from 'three/webgpu';
import type { Level, LevelLight } from '../../../../sim/level';
import { instanceCapacity } from '../../instances';
import { buildFixtureGeometry, FIXTURES } from './fixtureBuilders';

type LightKind = LevelLight['kind'];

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
  level: Pick<Level, 'lights'>,
  material: THREE.Material,
  poleMaterial: THREE.Material,
): FixturesPart {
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
  const poles: { x: number; z: number; h: number }[] = [];

  for (const kind of [...byKind.keys()].sort()) {
    const list = byKind.get(kind) ?? [];
    const spec = FIXTURES[kind];
    const geo = buildFixtureGeometry(kind);
    const tint = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
    const lvl = new THREE.InstancedBufferAttribute(new Float32Array(list.length).fill(1), 1);
    lvl.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aTint', tint);
    geo.setAttribute('aLevel', lvl);
    const mesh = new THREE.InstancedMesh(geo, material, instanceCapacity(list.length));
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
      if (spec.poleTop !== null) poles.push({ x: l.x, z: l.z, h: Math.max(0.2, l.y + spec.poleTop) });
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
    const poleGeo = new THREE.CylinderGeometry(0.05, 0.07, 1, 6, 1, true);
    poleGeo.translate(0, 0.5, 0);
    const poleMesh = new THREE.InstancedMesh(poleGeo, poleMaterial, instanceCapacity(poles.length));
    poleMesh.count = poles.length;
    poleMesh.name = 'fixture-poles';
    poleMesh.castShadow = true;
    poleMesh.receiveShadow = true;
    const bounds: THREE.Sphere[] = [];
    poles.forEach((p, i) => {
      m.makeScale(1, p.h, 1).setPosition(p.x, 0, p.z);
      poleMesh.setMatrixAt(i, m);
      // Include the full pole and the reach of its ground shadow.
      bounds.push(new THREE.Sphere(new THREE.Vector3(p.x, 0, p.z), p.h + 0.2));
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
        if (changed) {
          b.mesh.instanceMatrix.needsUpdate = true;
          if (lamp) lamp.tint.needsUpdate = true;
        }
        if (n && lamp && (levelDirty || changed || !lamp.uploaded)) {
          lamp.uploaded = true;
          lamp.level.needsUpdate = true;
        }
      }
    },
    dispose() {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        (mesh as THREE.InstancedMesh).dispose?.();
      }
    },
  };
}
