import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import {
  activateLevelAssets,
  getAssetMemoryStats,
  loadPropModel,
  loadSurface,
} from '../../src/engine/assets/loader';
import type { SurfaceId } from '../../src/engine/assets/manifest';
import type { AssetScope } from '../../src/engine/assets/memoryBudget';

const samples: readonly [AssetScope, SurfaceId][] = [
  ['sector-1', 'ph_extra_clean_asphalt'],
  ['sector-2', 'ph_rusty_metal'],
  ['sector-3', 'ph_extra_ribbed_concrete_wall'],
  ['sector-4', 'forge_drafting_vellum'],
  ['sector-5', 'ph_slate'],
];

test('20 sector loads restore both renderer resources and loader accounting on every unload', async () => {
  const renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  renderer.setSize(64, 64);
  await renderer.init();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 10);
  camera.position.set(0, 0.5, 2);
  const draw = async () => {
    await new Promise(requestAnimationFrame);
    renderer.render(scene, camera);
  };
  activateLevelAssets('core', 'low');
  const core = await loadSurface('concrete_wall');
  const anchor = new THREE.Mesh(
    new THREE.BoxGeometry(),
    new THREE.MeshStandardNodeMaterial({ map: core.color, normalMap: core.normal, roughnessMap: core.orm }),
  );
  anchor.position.x = -0.75;
  scene.add(anchor, new THREE.DirectionalLight());
  try {
    await draw();
    const baseline = getAssetMemoryStats();
    const { textures, geometries } = renderer.info.memory;
    expect(textures).toBeGreaterThan(0);
    for (let round = 0; round < 4; round++) {
      for (const [scope, id] of samples) {
        activateLevelAssets(scope, 'low');
        const [maps, prop] = await Promise.all([loadSurface(id), loadPropModel('ph_b3_power_box_01', 1)]);
        if (!prop) throw new Error('Missing power box fixture');
        const mesh = new THREE.Mesh(
          prop.geometry,
          new THREE.MeshStandardNodeMaterial({
            map: maps.color,
            normalMap: maps.normal,
            roughnessMap: maps.orm,
          }),
        );
        scene.add(mesh);
        await draw();
        expect(renderer.info.memory.textures).toBeGreaterThanOrEqual(textures + 3);
        expect(renderer.info.memory.geometries).toBeGreaterThan(geometries);
        const loaded = getAssetMemoryStats();
        expect(loaded.bytesByScope[scope]).toBeGreaterThan(0);
        expect(loaded.entryCount).toBe(baseline.entryCount + 2);
        expect(loaded.estimatedVramMB).toBeLessThan(256);
        scene.remove(mesh);
        mesh.material.dispose();
        activateLevelAssets('core', 'low');
        await draw();
        const after = getAssetMemoryStats();
        expect(after.bytesByScope, scope).toEqual(baseline.bytesByScope);
        expect(after.countsByKind, scope).toEqual(baseline.countsByKind);
        expect(after.totalFreedBytes).toBe(loaded.totalFreedBytes + loaded.bytesByScope[scope]);
        expect(renderer.info.memory.textures, scope).toBe(textures);
        expect(renderer.info.memory.geometries, scope).toBe(geometries);
        expect(await loadSurface('concrete_wall')).toBe(core);
      }
    }
  } finally {
    activateLevelAssets('core', 'mid');
    anchor.geometry.dispose();
    anchor.material.dispose();
    renderer.dispose();
  }
}, 60000);
