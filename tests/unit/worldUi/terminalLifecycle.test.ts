import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { createCameraRig } from '../../../src/game/camera';
import { ComplianceTerminalView, TerminalInteractionController } from '../../../src/game/worldUi';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { noActions } from '../../../src/sim/world/actions';

describe('world-space UI: lifecycle, determinism, and scaling', () => {
  test('repeated scene reload and rapid activation/cancellation leave no stale state', () => {
    const scene = new THREE.Scene();
    const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
    try {
      for (let cycle = 0; cycle < 5; cycle++) {
        const ctrl = new TerminalInteractionController(sim);
        scene.add(ctrl.view.group);
        for (let r = 0; r < 6; r++) {
          ctrl.forceActivate();
          ctrl.update(sim, { timeSec: r * 0.05, reducedMotion: false, overlayOpen: false });
          ctrl.disconnect();
        }
        ctrl.view.adapter.resize(1280, 720);
        ctrl.update(sim, { timeSec: 0.5, reducedMotion: false, overlayOpen: false });
        ctrl.dispose();

        expect(ctrl.isDisposed()).toBe(true);
        expect(ctrl.isCaptured()).toBe(false);
        expect(ctrl.view.isDisposed()).toBe(true);
        expect(ctrl.view.adapter.isDisposed()).toBe(true);
        expect(scene.children.length).toBe(0);
      }
    } finally {
      destroySim(sim);
    }
  });

  test('simulation with and without terminal rendering produces identical deterministic state', () => {
    const simA = createSim({ seed: 42, scene: 'hub', skipPrologue: true });
    const simB = createSim({ seed: 42, scene: 'hub', skipPrologue: true });
    const ctrl = new TerminalInteractionController(simB);
    try {
      for (let i = 0; i < 90; i++) {
        const a1 = { ...noActions(), moveX: i < 40 ? 0.8 : -0.4, moveZ: 0.25 };
        const a2 = { ...noActions(), moveX: i < 40 ? 0.8 : -0.4, moveZ: 0.25 };
        step(simA, a1);
        step(simB, a2);
        ctrl.update(simB, { timeSec: i / 60, reducedMotion: false, overlayOpen: false });
      }
      expect(summarize(simB)).toEqual(summarize(simA));
    } finally {
      ctrl.dispose();
      destroySim(simA);
      destroySim(simB);
    }
  });

  test('scaling check: 1, 5, and 20 terminals each stay within <= 5 draw calls and dispose cleanly', () => {
    for (const count of [1, 5, 20]) {
      const views: ComplianceTerminalView[] = [];
      for (let i = 0; i < count; i++) {
        const v = new ComplianceTerminalView({
          placement: { x: i * 3, z: 0, rotationY: 0 },
        });
        expect(v.getDrawCallBudgetCount()).toBeLessThanOrEqual(5);
        views.push(v);
      }
      for (const v of views) {
        v.dispose();
        expect(v.isDisposed()).toBe(true);
      }
    }
  });

  test('camera focus override zooms/tilts onto terminal and restores gameplay framing cleanly', () => {
    const rig = createCameraRig(16 / 9, { testMode: true });
    try {
      rig.update({ x: 23, z: 17 }, null, 1 / 60, 0);
      const basePos = rig.camera.position.clone();
      const baseAz = rig.azimuth;

      rig.setFocusOverride({
        x: 27.8,
        y: 1.65,
        z: 14.4,
        azimuth: -Math.PI * 0.25,
        pitch: THREE.MathUtils.degToRad(20),
        distance: 2.95,
      });
      rig.update({ x: 23, z: 17 }, null, 1 / 60, 0.1);
      const focusedPos = rig.camera.position.clone();
      expect(focusedPos.distanceTo(new THREE.Vector3(27.8, 1.65, 14.4))).toBeLessThan(3.5);
      expect(focusedPos.distanceTo(basePos)).toBeGreaterThan(2);

      // Clear override restores exact previous gameplay framing
      rig.setFocusOverride(null);
      rig.update({ x: 23, z: 17 }, null, 1 / 60, 0.2);
      expect(rig.azimuth).toBeCloseTo(baseAz, 4);
      expect(rig.camera.position.distanceTo(basePos)).toBeLessThan(0.01);
    } finally {
      rig.dispose();
    }
  });
});

test('machined terminal leaves the full interactive display clear at the focus angle', () => {
  const view = new ComplianceTerminalView({ placement: { x: 0, z: 0, rotationY: 0 } });
  try {
    const origin = new THREE.Vector3(0, 1.65 + 2.95 * Math.sin(0.35), 2.95 * Math.cos(0.35));
    for (const x of [-0.75, -0.38, 0, 0.38, 0.75]) {
      for (const y of [-0.56, -0.28, 0, 0.28, 0.56]) {
        const point = view.screenMesh.localToWorld(new THREE.Vector3(x, y, 0));
        const ray = new THREE.Raycaster(origin, point.sub(origin).normalize());
        const first = ray.intersectObjects(view.group.children)[0];
        expect(first?.object.name).toBe('compliance-terminal-screen');
        expect(first?.uv?.x).toBeCloseTo(x / 1.52 + 0.5, 3);
        expect(first?.uv?.y).toBeCloseTo(y / 1.14 + 0.5, 3);
      }
    }
    expect(view.casingMesh.geometry.hasAttribute('pbr')).toBe(true);
  } finally {
    view.dispose();
  }
});
