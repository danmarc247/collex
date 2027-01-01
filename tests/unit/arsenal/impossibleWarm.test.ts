import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { warmImpossible } from '../../../src/game/view/actors/arsenal/impossible/warm';

test('warm-up uses filtered maps like the equipped model so WebGPU builds sampler bindings', () => {
  const scene = new THREE.Scene();
  const warm = warmImpossible(scene);
  try {
    const mesh = scene.getObjectByName('impossible_warm') as THREE.SkinnedMesh<
      THREE.BufferGeometry,
      THREE.MeshStandardNodeMaterial
    >;
    for (const map of [mesh.material.map, mesh.material.normalMap, mesh.material.roughnessMap]) {
      expect(map?.magFilter).toBe(THREE.LinearFilter);
      expect(map?.minFilter).toBe(THREE.LinearFilter);
    }
  } finally {
    warm.dispose();
  }
});
