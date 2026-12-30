import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createCameraRig } from '../../src/game/camera';
import { ComplianceTerminalView, TerminalInteractionController } from '../../src/game/worldUi';
import { createSim, destroySim } from '../../src/sim/create';
import { Player, Position, Run } from '../../src/sim/world/traits';

let renderer: THREE.WebGPURenderer;
let scene: THREE.Scene;
let canvas: HTMLCanvasElement;

beforeAll(async () => {
  canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  document.body.appendChild(canvas);
  const webgpu = import.meta.env.VITE_GRADE_WEBGPU === '1';
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: !webgpu });
  await renderer.init();
  expect(Boolean((renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend)).toBe(webgpu);
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07090c);
  const ambient = new THREE.AmbientLight(0xffffff, 0.8);
  scene.add(ambient);
});

afterAll(() => {
  renderer.dispose();
  canvas.remove();
});

async function renderFrame(camera: THREE.Camera): Promise<void> {
  await new Promise(requestAnimationFrame);
  renderer.render(scene, camera);
}

describe('browser integration: Outpost-04 world-space Compliance Terminal', () => {
  test('renders through WebGPURenderer, handles real UV raycast clicks, camera zoom/tilt, and accessible DOM mirror', async () => {
    const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
    const mirrorHost = document.createElement('div');
    document.body.appendChild(mirrorHost);
    const rig = createCameraRig(16 / 9, { testMode: true });
    const placement = { x: 0, z: 0, rotationY: 0 };
    const ctrl = new TerminalInteractionController(sim, {
      viewOptions: { placement },
      narrativeExperimentEnabled: false,
      mirrorHost,
    });

    try {
      scene.add(ctrl.view.group);
      const player = sim.world.queryFirst(Player, Position);
      if (player) player.set(Position, { x: 0, z: 1.8 });

      // 1. Proximity state renders cleanly and populates accessible DOM mirror
      ctrl.update(sim, { timeSec: 0, reducedMotion: false, overlayOpen: false });
      expect(ctrl.getSnapshot().state).toBe('proximity');
      const mirror = mirrorHost.querySelector('.collex-world-ui-a11y-mirror');
      expect(mirror?.getAttribute('aria-live')).toBe('polite');
      expect(mirror?.textContent).toContain('Compliance Terminal available');

      // 2. Activate terminal & engage zoom/tilt camera override
      expect(ctrl.tryActivate()).toBe(true);
      rig.setFocusOverride({
        x: placement.x,
        y: 1.65,
        z: placement.z,
        azimuth: placement.rotationY,
        pitch: THREE.MathUtils.degToRad(20),
        distance: 2.95,
      });
      rig.update({ x: 0, z: 1.8 }, null, 1 / 60, 0.05);
      ctrl.update(sim, { timeSec: 0.05, reducedMotion: false, overlayOpen: false });
      await renderFrame(rig.camera);

      // Zero additional texture uploads on repeated unchanged frames
      const uploadsAfterActive = ctrl.view.adapter.getTextureUploadCount();
      for (let i = 1; i <= 5; i++) {
        ctrl.update(sim, { timeSec: 0.05 + i * 0.016, reducedMotion: false, overlayOpen: false });
        await renderFrame(rig.camera);
      }
      expect(ctrl.view.adapter.getTextureUploadCount()).toBe(uploadsAfterActive);

      // 3. Project the 2nd menu item (Equipment Register) UV target to NDC and click via real raycaster
      const eqTarget = ctrl.view.getHitTargets().find((t) => t.id === 'equipment_register');
      expect(eqTarget).toBeDefined();
      const targetU = ((eqTarget?.uMin ?? 0.5) + (eqTarget?.uMax ?? 0.5)) * 0.5;
      const targetV = ((eqTarget?.vMin ?? 0.5) + (eqTarget?.vMax ?? 0.5)) * 0.5;
      // Convert local PlaneGeometry(1.52, 1.14) UV to world space then project through camera
      const localPt = new THREE.Vector3((targetU - 0.5) * 1.52, (targetV - 0.5) * 1.14, 0);
      ctrl.view.screenMesh.updateMatrixWorld(true);
      const worldPt = localPt.applyMatrix4(ctrl.view.screenMesh.matrixWorld);
      const ndcPt = worldPt.project(rig.camera);

      expect(ctrl.handlePointerMove(ndcPt.x, ndcPt.y, rig.camera)).toBe(true);
      expect(ctrl.handlePointerClick(ndcPt.x, ndcPt.y, rig.camera)).toBe(true);
      expect(ctrl.getSnapshot().menu).toBe('equipment_register');
      expect(mirror?.textContent).toContain('equipment_register');

      // 4. Narrative experiment flag stays off by default even at high friction
      const run = sim.world.get(Run);
      if (run) sim.world.set(Run, { ...run, friction: 95 });
      ctrl.update(sim, { timeSec: 0.3, reducedMotion: false, overlayOpen: false });
      expect(ctrl.getSnapshot().narrativeFragment).toBeNull();

      // Enabling the flag surfaces the extreme Entropy fragment
      ctrl.presentation.setNarrativeExperimentEnabled(true);
      ctrl.update(sim, { timeSec: 0.35, reducedMotion: false, overlayOpen: false });
      expect(ctrl.getSnapshot().narrativeFragment).toBe('THIS INTERFACE WAS NOT INTENDED FOR YOU');
      await renderFrame(rig.camera);
    } finally {
      ctrl.dispose();
      rig.dispose();
      destroySim(sim);
      expect(mirrorHost.querySelector('.collex-world-ui-a11y-mirror')).toBeNull();
      mirrorHost.remove();
    }
  });

  test('ComplianceTerminalView.dispose returns renderer geometries and textures to baseline across cycles', async () => {
    const cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
    cam.position.set(0, 2.2, 4);
    cam.lookAt(0, 1.65, 0);

    // Warm up renderer baseline with a control mesh
    const warm = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardNodeMaterial());
    scene.add(warm);
    await renderFrame(cam);
    scene.remove(warm);
    warm.geometry.dispose();
    (warm.material as THREE.Material).dispose();
    await renderFrame(cam);

    const base = { ...renderer.info.memory };
    for (let i = 0; i < 2; i++) {
      const view = new ComplianceTerminalView({ placement: { x: 0, z: 0, rotationY: 0 } });
      scene.add(view.group);
      await renderFrame(cam);
      view.dispose();
      await renderFrame(cam);

      expect(renderer.info.memory.geometries, `geometries after cycle ${i}`).toBe(base.geometries);
      expect(renderer.info.memory.textures, `textures after cycle ${i}`).toBe(base.textures);
    }
  });
});
