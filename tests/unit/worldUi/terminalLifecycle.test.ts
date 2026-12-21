import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { ComplianceTerminalView, TerminalInteractionController } from '../../../src/game/worldUi';
import { noActions } from '../../../src/sim/actions';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';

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
});
