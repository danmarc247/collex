/**
 * Fixtures view: every level light drawn as its fixture model, instanced per light kind, plus
 * one instanced mesh of poles (unit cylinder scaled to each lamp's height).
 *
 * `setLevels(levels)` copies this frame's flicker levels (indexed like level.lights) into the
 * per-instance aLevel attributes. No allocation per frame.
 */
import * as THREE from 'three/webgpu';
import type { Level, LevelLight } from '../../../../sim/level/schema';
import { buildFixtureGeometry, FIXTURES } from './fixtureBuilders';

type LightKind = LevelLight['kind'];

interface KindBatch {
  mesh: THREE.InstancedMesh;
  lights: Int32Array;
  level: THREE.InstancedBufferAttribute;
}

export interface FixturesPart {
  readonly meshes: THREE.Mesh[];
  /** Fixture instance count (equals level.lights.length). */
  readonly count: number;
  setLevels(levels: Float32Array): void;
  dispose(): void;
}

export function createFixtures(
  level: Level,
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
    const mesh = new THREE.InstancedMesh(geo, material, list.length);
    mesh.name = `fixture-${kind}`;
    mesh.castShadow = kind === 'barrel_fire';
    mesh.receiveShadow = false;
    list.forEach((li, slot) => {
      const l = level.lights[li];
      if (!l) return;
      q.setFromAxisAngle(up, (l.rot * Math.PI) / 2);
      pos.set(l.x, spec.anchor === 'light' ? l.y : 0, l.z);
      m.compose(pos, q, scale);
      mesh.setMatrixAt(slot, m);
      color.setHex(l.color);
      tint.setXYZ(slot, color.r, color.g, color.b);
      if (spec.poleTop !== null) poles.push({ x: l.x, z: l.z, h: Math.max(0.2, l.y + spec.poleTop) });
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    batches.push({ mesh, lights: Int32Array.from(list), level: lvl });
    meshes.push(mesh);
  }

  if (poles.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.05, 0.07, 1, 6, 1, true);
    poleGeo.translate(0, 0.5, 0);
    const poleMesh = new THREE.InstancedMesh(poleGeo, poleMaterial, poles.length);
    poleMesh.name = 'fixture-poles';
    poleMesh.castShadow = true;
    poleMesh.receiveShadow = true;
    poles.forEach((p, i) => {
      m.makeScale(1, p.h, 1).setPosition(p.x, 0, p.z);
      poleMesh.setMatrixAt(i, m);
    });
    poleMesh.instanceMatrix.needsUpdate = true;
    poleMesh.computeBoundingSphere();
    meshes.push(poleMesh);
  }

  return {
    meshes,
    count: level.lights.length,
    setLevels(levels) {
      for (const b of batches) {
        const arr = b.level.array as Float32Array;
        for (let s = 0; s < b.lights.length; s++) arr[s] = levels[b.lights[s] ?? 0] ?? 1;
        b.level.needsUpdate = true;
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
