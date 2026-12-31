import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createGalleryOpticView } from '../../src/game/view/zones/galleryOpticView';
import { createHubGalleryView } from '../../src/game/view/zones/hubGalleryView';
import {
  createPolarizedPrismState,
  POLARIZED_PRISM_FLOOR_MATERIAL,
  stepLaserPrismSystem,
} from '../../src/sim/systems/laserPrism';
import { createSector3ProgressState } from '../../src/sim/systems/sector3Progress';
import {
  createHubGalleryState,
  HUB_GALLERY_PORTAL_ANCHORS,
  HUB_GALLERY_TERMINALS,
  stepHubGalleryState,
} from '../../src/sim/systems/zones/hubGallery';
import {
  activateTriptychMonolith,
  createTriptychMonolithState,
  generateBloomGalleryLayout,
  MIRROR_FLOOR_PHYSICS,
  stepTriptychMonolithState,
} from '../../src/sim/systems/zones/opticZones';

const raf = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

let canvas: HTMLCanvasElement;
let renderer: THREE.WebGPURenderer;
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;
const errors: string[] = [];
const onError = (event: ErrorEvent) => errors.push(String(event.message));

beforeAll(async () => {
  window.addEventListener('error', onError);
  canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  document.body.appendChild(canvas);

  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();

  scene = new THREE.Scene();
  const ambient = new THREE.AmbientLight(0x6b5b95, 0.9);
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(18, 28, 22);
  scene.add(ambient, key);

  camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 160);
  camera.position.set(24, 24, 34);
  camera.lookAt(20, 1, 14);
});

afterAll(() => {
  window.removeEventListener('error', onError);
  renderer.dispose();
  canvas.remove();
});

describe('Sector III Hub & Gallery Optic Views (?forceWebGL=1)', () => {
  test('hubGalleryView builds the console of the gate, 3 portal frames, and landmarks, renders on WebGL 2, and disposes cleanly', async () => {
    const progress = createSector3ProgressState({
      outpost3Authorized: true,
    });
    const initialHub = createHubGalleryState(42, progress);
    const hubView = createHubGalleryView(initialHub);
    scene.add(hubView.group);

    // The other six stations are models (view/level/stations); a console there would cut through them.
    const consoles = HUB_GALLERY_TERMINALS.filter((t) =>
      hubView.group.getObjectByName(`hub_terminal_${t.id}`),
    ).map((t) => t.stationKind);
    expect(consoles).toEqual(['gate']);
    expect(hubView.portalCount).toBe(HUB_GALLERY_PORTAL_ANCHORS.length);
    expect(hubView.portalCount).toBe(3);

    const steppedHub = stepHubGalleryState(initialHub, 5);

    hubView.update(steppedHub, 1.25);

    await raf();
    renderer.render(scene, camera);
    expect(renderer.info.render.triangles).toBeGreaterThan(0);

    hubView.dispose();
    expect(hubView.group.parent).toBeNull();
    // Safe no-op after dispose
    hubView.update(steppedHub, 2.0);

    await raf();
    renderer.render(scene, camera);
    expect(errors).toEqual([]);
  });

  test('galleryOpticView enforces mirror floor PBR (roughness 0.05, metalness 0.95) and renders TSL crystal refraction under WebGL 2', async () => {
    const opticView = createGalleryOpticView();
    scene.add(opticView.group);

    expect(opticView.mirrorFloorMaterial.roughness).toBe(0.05);
    expect(opticView.mirrorFloorMaterial.metalness).toBe(0.95);
    expect(opticView.mirrorFloorMaterial.roughness).toBe(MIRROR_FLOOR_PHYSICS.roughness);
    expect(opticView.mirrorFloorMaterial.metalness).toBe(POLARIZED_PRISM_FLOOR_MATERIAL.metalness);

    const prismState = createPolarizedPrismState(42);
    opticView.updatePrism(prismState, 0.5);

    await raf();
    renderer.render(scene, camera);
    expect(renderer.info.render.triangles).toBeGreaterThan(0);

    opticView.dispose();
    expect(opticView.group.parent).toBeNull();
    expect(errors).toEqual([]);
  });

  test('galleryOpticView syncs laser beam instanced meshes deterministically with stepLaserPrismSystem', async () => {
    const opticViewA = createGalleryOpticView();
    const opticViewB = createGalleryOpticView();
    scene.add(opticViewA.group);

    const stateA0 = createPolarizedPrismState(77);
    const stateB0 = createPolarizedPrismState(77);

    const stepA = stepLaserPrismSystem(stateA0, [], 12);
    const stepB = stepLaserPrismSystem(stateB0, [], 12);

    expect(stepA.state.beams.length).toBeGreaterThan(0);
    expect(stepA.state.beams.length).toBe(stepB.state.beams.length);

    opticViewA.updatePrism(stepA.state, 12 / 60);
    opticViewB.updatePrism(stepB.state, 12 / 60);

    expect(opticViewA.getActiveBeamCount()).toBe(stepA.state.beams.length);
    expect(opticViewA.laserBeamMesh.count).toBe(stepA.state.beams.length);
    expect(opticViewB.getActiveBeamCount()).toBe(stepB.state.beams.length);

    const matA = new THREE.Matrix4();
    const matB = new THREE.Matrix4();
    for (let i = 0; i < stepA.state.beams.length; i++) {
      opticViewA.laserBeamMesh.getMatrixAt(i, matA);
      opticViewB.laserBeamMesh.getMatrixAt(i, matB);
      expect(matA.elements).toEqual(matB.elements);
    }

    await raf();
    renderer.render(scene, camera);
    expect(renderer.info.render.triangles).toBeGreaterThan(0);

    opticViewA.dispose();
    opticViewB.dispose();
    expect(opticViewA.getActiveBeamCount()).toBe(0);
    expect(opticViewA.laserBeamMesh.count).toBe(0);
    expect(errors).toEqual([]);
  });

  test('galleryOpticView syncs Triptych Monolith alignment pillars, light-wall gate, and Bloom Gallery flora', async () => {
    const bloomLayout = generateBloomGalleryLayout(42);
    const opticView = createGalleryOpticView({ bloomLayout });
    scene.add(opticView.group);

    let triptych = createTriptychMonolithState(42, { syncDurationTicks: 2 });
    opticView.updateTriptych(triptych, 0.25);
    expect(opticView.lightWallGateMesh.visible).toBe(true);
    await raf();
    renderer.render(scene, camera);
    expect(renderer.info.render.triangles).toBeGreaterThan(0);

    triptych = activateTriptychMonolith(triptych, 'left_panel').state;
    triptych = activateTriptychMonolith(triptych, 'center_panel').state;
    triptych = activateTriptychMonolith(triptych, 'right_panel').state;
    expect(triptych.gate.status).toBe('synchronizing');

    const synced = stepTriptychMonolithState(triptych, 2);
    expect(synced.gateOpened).toBe(true);
    expect(synced.state.gate.status).toBe('open');

    opticView.updateTriptych(synced.state, 0.5);
    expect(opticView.lightWallGateMesh.visible).toBe(false);

    opticView.updateBloom(bloomLayout, 0.75);
    expect(opticView.bloomGroup.visible).toBe(true);

    await raf();
    renderer.render(scene, camera);
    expect(renderer.info.render.triangles).toBeGreaterThan(0);

    opticView.dispose();
    expect(opticView.group.parent).toBeNull();
    expect(errors).toEqual([]);
  });
});

test('the three gate panes fill separately as their monoliths align', async () => {
  const view = createGalleryOpticView({});
  const glass = view.lightWallGateMesh;
  const glassScene = new THREE.Scene();
  const pane = new THREE.Mesh(glass.geometry, glass.material);
  glassScene.add(pane);
  const front = new THREE.OrthographicCamera(-3.6, 3.6, 1.9, -1.9, 0.1, 10);
  front.position.z = 3;
  const target = new THREE.RenderTarget(192, 96);
  const read = async (state: ReturnType<typeof createTriptychMonolithState>) => {
    view.updateTriptych(state, 0.25);
    await raf();
    renderer.setRenderTarget(target);
    renderer.render(glassScene, front);
    renderer.setRenderTarget(null);
    const px = await renderer.readRenderTargetPixelsAsync(target, 0, 0, 192, 96);
    return [32, 96, 160].map((x) => Number(px[4 * (48 * 192 + x)]));
  };
  try {
    let state = createTriptychMonolithState(42, { syncDurationTicks: 2 });
    const off = await read(state);
    for (const [index, id] of (['left_panel', 'center_panel', 'right_panel'] as const).entries()) {
      state = activateTriptychMonolith(state, id).state;
      const on = await read(state);
      for (const [i, v] of on.entries()) {
        if (i <= index) expect(v).toBeGreaterThan((off[i] ?? 0) + 30);
        else expect(v).toBe(off[i]);
      }
    }
  } finally {
    renderer.setRenderTarget(null);
    target.dispose();
    view.dispose();
  }
});
