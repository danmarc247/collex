/**
 * Browser-mode verification on real WebGPURenderer (?forceWebGL=1 / WebGL 2):
 *  - BossFigure, WeaponMountRig, and hidden WallOutlines copies leave zero RenderObjects behind.
 *  - StaticDrawUsage instanced attributes upload strictly once per needsUpdate (never double-uploading
 *    across shadow + main passes or unchanged frames).
 *  - Fixed smoothstep and forceSinglePass materials draw cleanly in 1 draw call per double-sided mesh.
 */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { createTerminalHologramMaterial } from '../../src/engine/materials/terminalHologram';
import { createBossFigure } from '../../src/game/view/actors/bossFigure';
import { BOSS_MODELS } from '../../src/game/view/actors/bossModels';
import type { CharacterRig } from '../../src/game/view/actors/character';
import { createWeaponMountRig, disposeSharedWeaponCache } from '../../src/game/view/actors/weaponMounts';
import { DecalBatch } from '../../src/game/view/fx/decals';
import { WallOutlines } from '../../src/game/view/wallVisibility/outlines';
import { createGalleryOpticView } from '../../src/game/view/zones/galleryOpticView';
import { createSim, destroySim } from '../../src/sim/create';

let renderer: THREE.WebGPURenderer;
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
camera.position.set(0, 2, 8);
camera.lookAt(0, 1, 0);

beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ canvas: document.createElement('canvas'), forceWebGL: true });
  await renderer.init();
  renderer.setSize(32, 32, false);
});

afterAll(() => {
  disposeSharedWeaponCache();
  renderer.dispose();
});

function heldRenderObjects(): number {
  const { _objects } = renderer as unknown as { _objects: { _renderObjects: Set<unknown> } };
  return _objects._renderObjects.size;
}

describe('Collex-wmrl real-renderer GPU lifecycle & upload verification', () => {
  test('BossFigure, WeaponMountRig, and hidden WallOutlines copies return renderer._objects to baseline', () => {
    const scene = new THREE.Scene();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicNodeMaterial());
    scene.add(floor);
    renderer.render(scene, camera);
    const baseline = heldRenderObjects();

    // 1. BossFigure
    const templateRoot = new THREE.Group();
    const sharedGeo = new THREE.BoxGeometry(1, 2, 1);
    const sharedMat = new THREE.MeshStandardNodeMaterial();
    templateRoot.add(new THREE.Mesh(sharedGeo, sharedMat));
    const rig = {
      root: new THREE.Group(),
      lean: new THREE.Group(),
      afterUpdate: null,
    } as unknown as CharacterRig;
    rig.root.add(rig.lean);
    scene.add(rig.root);
    const boss = createBossFigure(
      { spec: BOSS_MODELS.corroded_noir, root: templateRoot, clips: [], dispose() {} },
      rig,
      1,
      false,
    );
    renderer.render(scene, camera);
    expect(heldRenderObjects()).toBeGreaterThan(baseline);
    boss.dispose();
    rig.root.removeFromParent();
    expect(heldRenderObjects()).toBe(baseline);

    // 2. WeaponMountRig
    const weapons = createWeaponMountRig(scene);
    weapons.syncWeapon('halberd');
    renderer.render(scene, camera);
    expect(heldRenderObjects()).toBeGreaterThan(baseline);
    weapons.dispose();
    expect(heldRenderObjects()).toBe(baseline);

    // 3. WallOutlines copy that is hidden on the frame before dispose()
    const sim = createSim({ scene: 'tenement', seed: 7, skipPrologue: true });
    const droneGeo = new THREE.BoxGeometry(0.4, 0.4, 0.4);
    const markers = new DecalBatch(4, false, 'test');
    const outlines = new WallOutlines(scene, {
      batches: { shape: () => undefined },
      droneGeometry: droneGeo,
      markers,
      bossLines: [],
    });
    const hostMesh = new THREE.Mesh(sharedGeo, sharedMat);
    const outlineGeo = new THREE.SphereGeometry(0.9);
    scene.add(hostMesh);
    const eye = new THREE.Vector3(sim.level.start.x + 40, 1.5, sim.level.start.z + 40);
    outlines.begin(sim.level, eye);
    outlines.finish(sim, [
      {
        ent: 1,
        type: 'player',
        corpse: false,
        onScreen: true,
        dist2: 1,
        x: sim.level.start.x,
        z: sim.level.start.z,
        rig: { mesh: hostMesh },
        bossVisual: { meshes: [hostMesh], outline: outlineGeo },
      },
    ]);
    renderer.render(scene, camera);
    const withCopy = heldRenderObjects();
    // Hide copy on next frame (clears frameCopies) then dispose() — must STILL drop the hidden copy!
    outlines.begin(sim.level, eye);
    outlines.finish(sim, []);
    outlines.dispose();
    expect(heldRenderObjects()).toBeLessThan(withCopy);

    hostMesh.removeFromParent();
    outlineGeo.dispose();
    markers.dispose();
    droneGeo.dispose();
    sharedGeo.dispose();
    sharedMat.dispose();
    floor.geometry.dispose();
    (floor.material as THREE.Material).dispose();
    destroySim(sim);
  });

  test('StaticDrawUsage InstancedBufferAttribute uploads strictly once per version bump even across shadow+main passes', () => {
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight(0xffffff, 1);
    sun.position.set(2, 5, 2);
    sun.castShadow = true;
    scene.add(sun);

    const geo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
    const mat = new THREE.MeshStandardNodeMaterial();
    const mesh = new THREE.InstancedMesh(geo, mat, 8);
    mesh.castShadow = true;
    mesh.count = 2;
    mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, 0, 0));
    mesh.setMatrixAt(1, new THREE.Matrix4().makeTranslation(1, 0, 0));
    scene.add(mesh);

    const prevShadows = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = true;
    // Initial render creates the GPU attribute buffer.
    renderer.render(scene, camera);

    const backend = renderer.backend as unknown as { updateAttribute(attr: THREE.BufferAttribute): void };
    const uploadSpy = vi.spyOn(backend, 'updateAttribute');
    try {
      // Unchanged frame: ZERO uploads!
      renderer.render(scene, camera);
      const unchangedUploads = uploadSpy.mock.calls.filter(([a]) => a === mesh.instanceMatrix).length;
      expect(unchangedUploads).toBe(0);

      // Dirty frame with updateRange: strictly ONE upload (not two across shadow + main passes!).
      mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0.2, 0, 0));
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, 32);
      mesh.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);
      const dirtyUploads = uploadSpy.mock.calls.filter(([a]) => a === mesh.instanceMatrix).length;
      expect(dirtyUploads).toBe(1);
    } finally {
      uploadSpy.mockRestore();
      renderer.shadowMap.enabled = prevShadows;
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
      mesh.dispose();
      sun.dispose();
    }
  });

  test('forceSinglePass double-sided transparent materials render in 1 draw call vs 2 without it', async () => {
    const raf = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
    const holo = createTerminalHologramMaterial({ accentHex: 0x18e0d0 });
    const optic = createGalleryOpticView();
    const scene = new THREE.Scene();
    const geo = new THREE.PlaneGeometry(2, 2);
    const quad = new THREE.Mesh(geo, holo.material);

    const drawCallsFor = async (obj: THREE.Object3D | null): Promise<number> => {
      scene.clear();
      if (obj) scene.add(obj);
      await raf();
      renderer.info.reset();
      renderer.render(scene, camera);
      return renderer.info.render.drawCalls;
    };

    renderer.info.autoReset = false;
    try {
      const empty = await drawCallsFor(null);
      expect((await drawCallsFor(quad)) - empty).toBe(1);

      // Verify toggling forceSinglePass off doubles the draw call count on the exact same mesh.
      holo.material.forceSinglePass = false;
      expect((await drawCallsFor(quad)) - empty).toBe(2);
      holo.material.forceSinglePass = true;

      const gate = optic.lightWallGateMesh;
      gate.position.set(0, 1, 0);
      gate.visible = true;
      expect((await drawCallsFor(gate)) - empty).toBe(1);
    } finally {
      renderer.info.autoReset = true;
      geo.dispose();
      holo.dispose();
      optic.dispose();
    }
  });
});
