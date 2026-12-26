// Scenario: Shared-material kit props collapse into one BatchedMesh draw call with working culling and breaking
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { keyShadowReach } from '../../../src/game/view/level/lights/keyLight';
import { createProps, type PropOverride } from '../../../src/game/view/level/props/propsView';
import { buildLevel } from '../../../src/sim/level/index';
import type { Level, PropKind } from '../../../src/sim/level/schema';

function makeLevel(
  props: readonly { kind: PropKind; x: number; z: number; rot?: number; yaw?: number }[],
): Level {
  return {
    props: props.map((p) => ({
      kind: p.kind,
      x: p.x,
      z: p.z,
      rot: p.rot ?? 0,
      ...(p.yaw !== undefined ? { yaw: p.yaw } : {}),
    })),
  } as unknown as Level;
}

const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 120);
camera.position.set(0, 3, 0);
camera.lookAt(0, 2, -20);

describe('propsView BatchedMesh draw-call collapse', () => {
  test('collapses multiple shared-material kit prop kinds into one BatchedMesh', () => {
    const kitMat = new THREE.MeshStandardNodeMaterial();
    const level = makeLevel([
      { kind: 'crate', x: 0, z: -8 },
      { kind: 'barrel', x: 2, z: -8 },
      { kind: 'barrel_red', x: 4, z: -8 },
      { kind: 'locker', x: -2, z: -8 },
      { kind: 'table', x: -4, z: -8 },
      { kind: 'telescreen', x: 0, z: -12 },
    ]);
    const props = createProps(level, kitMat);
    try {
      const propMeshes = props.meshes.filter((m) => m.name !== 'prop-rubble-overlay');
      expect(propMeshes).toHaveLength(1);
      const batched = propMeshes[0];
      expect(batched).toBeInstanceOf(THREE.BatchedMesh);
      expect(batched?.name).toBe('props-kit-batched');
      expect(batched?.castShadow).toBe(true);
      expect(batched?.receiveShadow).toBe(true);
      expect(batched?.frustumCulled).toBe(false);
      if (batched instanceof THREE.BatchedMesh) {
        expect(batched.perObjectFrustumCulled).toBe(false);
        expect(batched.sortObjects).toBe(false);
        expect(batched.instanceCount).toBe(6);
      }
      expect(props.count).toBe(6);
      expect(props.drawn).toBe(6);
    } finally {
      props.dispose();
      kitMat.dispose();
    }
  });

  test('cull() toggles BatchedMesh instance visibility for in-frustum, shadow-reach, and far props', () => {
    const kitMat = new THREE.MeshStandardNodeMaterial();
    // Kinds in alphabetical order so BatchedMesh instId matches prop index 0..3.
    const level = makeLevel([
      { kind: 'barrel', x: 0, z: -10 }, // in frustum
      { kind: 'crate', x: 0, z: 12 }, // behind camera, inside shadow reach
      { kind: 'locker', x: 0, z: 80 }, // far behind camera -> culled
      { kind: 'table', x: 90, z: 90 }, // far off-screen -> culled
    ]);
    const props = createProps(level, kitMat);
    try {
      const batched = props.meshes.find((m) => m.name === 'props-kit-batched') as THREE.BatchedMesh;
      expect(batched).toBeInstanceOf(THREE.BatchedMesh);

      props.cull(camera, 0, 0, keyShadowReach());
      expect(props.drawn).toBe(2);
      expect(batched.visible).toBe(true);
      expect(batched.getVisibleAt(0)).toBe(true);
      expect(batched.getVisibleAt(1)).toBe(true);
      expect(batched.getVisibleAt(2)).toBe(false);
      expect(batched.getVisibleAt(3)).toBe(false);

      // Moving focus far away keeps only the in-frustum barrel at (0, -10).
      props.cull(camera, 0, 500, 1);
      expect(props.drawn).toBe(1);
      expect(batched.visible).toBe(true);
      expect(batched.getVisibleAt(0)).toBe(true);
      expect(batched.getVisibleAt(1)).toBe(false);

      // Aiming a camera away with tiny shadow radius culls everything.
      const awayCam = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 50);
      awayCam.position.set(0, 3, -200);
      awayCam.lookAt(0, 2, -250);
      props.cull(awayCam, 0, -200, 1);
      expect(props.drawn).toBe(0);
      expect(batched.visible).toBe(false);
    } finally {
      props.dispose();
      kitMat.dispose();
    }
  });

  test('hide(index) and breakByTag() hide batched props cleanly and decrement drawn', () => {
    const kitMat = new THREE.MeshStandardNodeMaterial();
    // Kinds in alphabetical order so BatchedMesh instId matches prop index 0..2.
    const level = makeLevel([
      { kind: 'barrel', x: 2, z: -8 },
      { kind: 'crate', x: 0, z: -8 },
      { kind: 'locker', x: -2, z: -8 },
    ]);
    const props = createProps(level, kitMat);
    try {
      const batched = props.meshes.find((m) => m.name === 'props-kit-batched') as THREE.BatchedMesh;
      const overlay = props.meshes.find((m) => m.name === 'prop-rubble-overlay') as THREE.InstancedMesh;
      expect(props.drawn).toBe(3);

      expect(props.hide(0)).toBe(true);
      expect(props.drawn).toBe(2);
      expect(batched.getVisibleAt(0)).toBe(false);
      expect(overlay.count).toBe(1);
      expect(overlay.visible).toBe(true);

      // Idempotent repeat hide
      expect(props.hide(0)).toBe(true);
      expect(props.drawn).toBe(2);
      expect(overlay.count).toBe(1);

      expect(props.breakByTag('crate#1')).toBe(true);
      expect(props.drawn).toBe(1);
      expect(batched.getVisibleAt(1)).toBe(false);
      expect(overlay.count).toBe(2);

      // Culling never resurrects broken props.
      props.cull(camera, 0, 0, keyShadowReach());
      expect(props.drawn).toBe(1);
      expect(batched.getVisibleAt(0)).toBe(false);
      expect(batched.getVisibleAt(1)).toBe(false);
      expect(batched.getVisibleAt(2)).toBe(true);

      expect(props.breakByTag('locker#2')).toBe(true);
      expect(props.drawn).toBe(0);
      expect(batched.visible).toBe(false);

      // Invalid index/tag returns false.
      expect(props.hide(999)).toBe(false);
      expect(props.breakByTag('invalid')).toBe(false);
    } finally {
      props.dispose();
      kitMat.dispose();
    }
  });

  test('GLB overrides create per-material InstancedMeshes alongside the kit BatchedMesh', () => {
    const kitMat = new THREE.MeshStandardNodeMaterial();
    const glbMat = new THREE.MeshStandardNodeMaterial();
    const glbGeo = new THREE.BoxGeometry(1, 1, 1);
    const overrides: Partial<Record<PropKind, PropOverride>> = {
      dumpster: { geometry: glbGeo, material: glbMat },
    };
    const level = makeLevel([
      { kind: 'crate', x: 0, z: -8 },
      { kind: 'barrel', x: 2, z: -8 },
      { kind: 'dumpster', x: 4, z: -8 },
    ]);
    const props = createProps(level, kitMat, overrides);
    try {
      const batched = props.meshes.find((m) => m.name === 'props-kit-batched');
      const glbMesh = props.meshes.find((m) => m.name === 'prop-dumpster');
      expect(batched).toBeInstanceOf(THREE.BatchedMesh);
      expect(glbMesh).toBeInstanceOf(THREE.InstancedMesh);
      expect(glbMesh?.material).toBe(glbMat);
      expect(props.drawn).toBe(3);

      expect(props.breakByTag('dumpster#2')).toBe(true);
      expect(props.drawn).toBe(2);
    } finally {
      props.dispose();
      glbGeo.dispose();
      glbMat.dispose();
      kitMat.dispose();
    }
  });

  test('collapses full generated reference level kit props into one BatchedMesh', () => {
    const kitMat = new THREE.MeshStandardNodeMaterial();
    const level = buildLevel('reference', 7, 0);
    const uniqueShadowKitKinds = new Set(level.props.filter((p) => p.kind !== 'rubble').map((p) => p.kind));
    const hasRubble = level.props.some((p) => p.kind === 'rubble');
    const props = createProps(level, kitMat);
    try {
      const drawMeshes = props.meshes.filter((m) => m.name !== 'prop-rubble-overlay');
      expect(uniqueShadowKitKinds.size).toBeGreaterThanOrEqual(2);
      expect(drawMeshes).toHaveLength(hasRubble ? 2 : 1);
      expect(drawMeshes.find((m) => m.name === 'props-kit-batched')).toBeInstanceOf(THREE.BatchedMesh);
      if (hasRubble) {
        const rubbleMesh = drawMeshes.find((m) => m.name === 'prop-rubble');
        expect(rubbleMesh).toBeInstanceOf(THREE.InstancedMesh);
        expect(rubbleMesh?.castShadow).toBe(false);
      }
      expect(props.count).toBe(level.props.length);
      expect(props.drawn).toBe(level.props.length);
    } finally {
      props.dispose();
      kitMat.dispose();
    }
  });

  test('dispose() runs cleanly without errors', () => {
    const kitMat = new THREE.MeshStandardNodeMaterial();
    const level = makeLevel([
      { kind: 'crate', x: 0, z: -8 },
      { kind: 'barrel', x: 2, z: -8 },
      { kind: 'rubble', x: 4, z: -8 },
    ]);
    const props = createProps(level, kitMat);
    expect(() => props.dispose()).not.toThrow();
    kitMat.dispose();
  });
});
