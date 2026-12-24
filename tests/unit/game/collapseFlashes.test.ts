/** The full-screen pattern of the Collapse keeps to the limits of the photosensitive-safety spec. */
import type * as THREE from 'three/webgpu';
import { describe, expect, test, vi } from 'vitest';
import { CORRIDOR, type PostControls } from '../../../src/engine/look';
import { COLLAPSE, createCollapseController } from '../../../src/game/collapse';
import { mostFlashes } from '../fixtures/flashes';

/** Most flashes a second at any point of the picture, by the corridor formula of `look.ts` at full strength. */
function worst(rates: { x: number; y: number }): number {
  let most = 0;
  for (let x = 0; x <= 0.5; x += 0.05)
    for (let y = -0.5; y <= 0.5; y += 0.05) {
      const series = Array.from({ length: 1200 }, (_, tick) => {
        const t = tick / 60;
        const wave =
          (0.5 + 0.5 * Math.sin(38 * x - rates.x * t)) * (0.5 + 0.5 * Math.cos(22 * y + rates.y * t));
        return Math.min(1, wave * 1.2);
      });
      most = Math.max(most, mostFlashes(series));
    }
  return most;
}

function patternTimes(calm: () => boolean, frames: number): number[] {
  const camera = {
    fov: 46,
    position: { set: vi.fn() },
    updateProjectionMatrix: vi.fn(),
    lookAt: vi.fn(),
  } as unknown as THREE.PerspectiveCamera;
  const controls = { collapse: 0, collapseSnap: 0, collapseTime: 0 } as unknown as PostControls;
  const collapse = createCollapseController({ calm });
  collapse.start();
  return Array.from({ length: frames }, () => {
    collapse.update(1 / 60, camera, controls, { x: 0, z: 0 });
    return controls.collapseTime;
  });
}

describe('Collapse corridor', () => {
  test('no point of the picture flashes more than 3 times a second', () => {
    expect(worst({ x: 18, y: 12 })).toBeGreaterThan(3);
    expect(worst(CORRIDOR)).toBeLessThanOrEqual(3);
  });

  test('Reduce flashing holds the pattern still through the run and the snap', () => {
    const frames = Math.ceil((COLLAPSE.duration + COLLAPSE.snapDuration) * 60);
    expect(new Set(patternTimes(() => true, frames))).toEqual(new Set([0]));
  });

  test('Applies at once: the frame after the switch stands still', () => {
    let calm = false;
    let frame = 0;
    const times = patternTimes(() => {
      calm = ++frame > 30;
      return calm;
    }, 60);
    expect(times[29]).toBeCloseTo(0.5, 5);
    expect(times.slice(30).every((t) => t === 0)).toBe(true);
  });
});
