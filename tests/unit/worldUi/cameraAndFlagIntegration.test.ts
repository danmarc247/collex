import * as THREE from 'three/webgpu';
import { describe, expect, test, vi } from 'vitest';
import { createTerminalScreenMaterial } from '../../../src/engine/materials/terminalScreen';
import { createCameraRig } from '../../../src/game/camera';
import {
  buildTerminalReadModel,
  DEFAULT_TERMINAL_THEME,
  renderTerminalCanvas,
  TerminalPresentationController,
} from '../../../src/game/worldUi';

function createMockCanvasCtx() {
  const textCalls: Array<{ text: string; x: number; y: number; maxWidth?: number }> = [];
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'middle',
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fillText: vi.fn((text: string, x: number, y: number, maxWidth?: number) => {
      textCalls.push({ text, x, y, maxWidth });
    }),
  } as unknown as CanvasRenderingContext2D;
  return { ctx, textCalls };
}

describe('world-space UI: camera framing, TSL uniform bounds, and canvas renderer', () => {
  test('CameraRig smoothly eases toward terminal focus override in live mode and restores on clear', () => {
    const rig = createCameraRig(16 / 9, { testMode: false });
    try {
      rig.snap(23, 17);
      rig.update({ x: 23, z: 17 }, null, 1 / 60, 0);
      const startPos = rig.camera.position.clone();
      const startAz = rig.azimuth;

      rig.setFocusOverride({
        x: 27.8,
        y: 1.65,
        z: 14.4,
        azimuth: -Math.PI * 0.25,
        pitch: THREE.MathUtils.degToRad(20),
        distance: 2.95,
      });

      // Step 30 frames (0.5s) -> camera should move close to the terminal screen
      for (let i = 1; i <= 30; i++) {
        rig.update({ x: 23, z: 17 }, null, 1 / 60, i / 60);
      }
      const focusedDist = rig.camera.position.distanceTo(new THREE.Vector3(27.8, 1.65, 14.4));
      expect(focusedDist).toBeLessThan(3.4);
      expect(rig.camera.position.distanceTo(startPos)).toBeGreaterThan(4);

      // Clearing override restores exact saved azimuth and returns smoothly toward player
      rig.setFocusOverride(null);
      expect(rig.azimuth).toBeCloseTo(startAz, 4);
      for (let i = 1; i <= 40; i++) {
        rig.update({ x: 23, z: 17 }, null, 1 / 60, 0.5 + i / 60);
      }
      expect(rig.camera.position.distanceTo(startPos)).toBeLessThan(0.35);
    } finally {
      rig.dispose();
    }
  });

  test('TerminalScreenMaterial clamps non-finite and out-of-range uniform inputs and disposes cleanly', () => {
    const tex = new THREE.CanvasTexture({ width: 256, height: 192 } as HTMLCanvasElement);
    const mat = createTerminalScreenMaterial({ map: tex, name: 'test_screen_mat' });
    try {
      mat.update({
        time: Number.NaN,
        intensity: 99,
        focus: -5,
        entropy: 4.2,
        reducedMotion: true,
      });
      expect(mat.uTime.value).toBe(0);
      expect(mat.uIntensity.value).toBeLessThanOrEqual(1.75);
      expect(mat.uFocus.value).toBe(0);
      expect(mat.uEntropy.value).toBe(1);
      expect(mat.uReducedMotion.value).toBe(1);
    } finally {
      mat.dispose();
      mat.dispose(); // idempotent
      tex.dispose();
    }
  });

  test('renderTerminalCanvas draws all states, respects narrative flag, and emits valid UV hit targets', () => {
    const baseModel = {
      ...buildTerminalReadModel(null),
      entropy: 92,
      equipped: [
        {
          slot: 'boots' as const,
          slotLabel: 'BOOTS',
          name: 'Standard-Issue Hydraulic Treads',
          tier: 1 as const,
          tierLabel: 'COMMON',
          tierHex: '#e4e7ea',
          itemLevel: 1,
          summary: 'STANDARD ISSUE',
        },
      ],
    };

    // Flag OFF: no narrative footer fragment
    const ctrlOff = new TerminalPresentationController(baseModel, {
      narrativeExperimentEnabled: false,
    });
    ctrlOff.activate();
    const { ctx: ctxOff, textCalls: callsOff } = createMockCanvasCtx();
    const rootHits = renderTerminalCanvas(ctxOff, ctrlOff.getSnapshot(), DEFAULT_TERMINAL_THEME, 1024, 768);
    expect(rootHits).toHaveLength(4);
    for (const h of rootHits) {
      expect(h.uMin).toBeGreaterThanOrEqual(0);
      expect(h.uMax).toBeLessThanOrEqual(1);
      expect(h.uMin).toBeLessThan(h.uMax);
      expect(h.vMin).toBeGreaterThanOrEqual(0);
      expect(h.vMax).toBeLessThanOrEqual(1);
      expect(h.vMin).toBeLessThan(h.vMax);
    }
    expect(callsOff.some((c) => c.text.includes('THIS INTERFACE WAS NOT INTENDED FOR YOU'))).toBe(false);

    // Flag ON: extreme Entropy narrative fragment appears at footer
    const ctrlOn = new TerminalPresentationController(baseModel, {
      narrativeExperimentEnabled: true,
    });
    ctrlOn.activate();
    const { ctx: ctxOn, textCalls: callsOn } = createMockCanvasCtx();
    renderTerminalCanvas(ctxOn, ctrlOn.getSnapshot(), DEFAULT_TERMINAL_THEME, 1024, 768);
    expect(callsOn.some((c) => c.text.includes('THIS INTERFACE WAS NOT INTENDED FOR YOU'))).toBe(true);

    // Equipment Register passes maxWidth to prevent long item name overlap
    ctrlOn.applyAction({ type: 'select_index', index: 1 }, true);
    const { ctx: ctxEq, textCalls: callsEq } = createMockCanvasCtx();
    const eqHits = renderTerminalCanvas(ctxEq, ctrlOn.getSnapshot(), DEFAULT_TERMINAL_THEME, 1024, 768);
    expect(eqHits).toHaveLength(2);
    const bootsCall = callsEq.find((c) => c.text.includes('Standard-Issue Hydraulic Treads'));
    expect(bootsCall?.maxWidth).toBeGreaterThan(100);
  });
});
