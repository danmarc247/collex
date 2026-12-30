/** The full-screen pattern of the Collapse keeps to the limits of the photosensitive-safety spec. */
import type * as THREE from 'three/webgpu';
import { describe, expect, test, vi } from 'vitest';
import { CORRIDOR } from '../../../src/engine/collapseNode';
import type { PostControls } from '../../../src/engine/look';
import { COLLAPSE, createCollapseController } from '../../../src/game/collapse';
import { collapseSound } from '../../../src/game/game/audioMix';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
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

function run(options: { calm?: boolean; still?: boolean }) {
  const camera = {
    fov: 46,
    position: { set: vi.fn() },
    updateProjectionMatrix: vi.fn(),
    lookAt: vi.fn(),
  };
  const controls = { collapse: 0, collapseSnap: 0, collapseTime: 0, collapseFade: 0 };
  const collapse = createCollapseController({
    calm: () => options.calm ?? false,
    still: () => options.still ?? false,
  });
  collapse.start();
  const frames = Array.from({ length: 60 * 60 }, () => {
    collapse.update(
      1 / 60,
      camera as unknown as THREE.PerspectiveCamera,
      controls as unknown as PostControls,
      { x: 0, z: 0 },
    );
    return { ...controls, phase: collapse.phase };
  });
  return { frames, camera };
}

describe('Collapse under the calm settings', () => {
  // Scenario: Collapse with Reduce flashing
  test('Reduce flashing: no whiteout and no snap line, only a slow fade to black', () => {
    const { frames } = run({ calm: true });
    const picture = frames.filter((f) => f.phase === 'running');
    expect(Math.max(...picture.map((f) => f.collapse))).toBeLessThanOrEqual(0.65);
    expect(picture.every((f) => f.collapseSnap === 0)).toBe(true);
    expect(picture.at(-1)?.collapseFade).toBe(1);
    const steps = picture.slice(1).map((f, i) => f.collapseFade - (picture[i]?.collapseFade ?? 0));
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...steps)).toBeLessThan(0.01);
    expect(frames.at(-1)).toMatchObject({ collapseSnap: 1, collapse: 0 });
  });

  // Scenario: Collapse with Reduced motion
  test('Reduced motion: the camera is left alone', () => {
    const { camera } = run({ still: true });
    expect(camera.position.set).not.toHaveBeenCalled();
    expect(camera.lookAt).not.toHaveBeenCalled();
    expect(camera.fov).toBe(46);
  });

  test('both off: whiteout, snap and camera flight as before', () => {
    const { frames, camera } = run({});
    expect(Math.max(...frames.map((f) => f.collapse))).toBe(1);
    expect(frames.some((f) => f.collapseSnap > 0 && f.collapseSnap < 1)).toBe(true);
    expect(frames.every((f) => f.collapseFade === 0)).toBe(true);
    expect(camera.position.set).toHaveBeenCalled();
  });

  test('the game hands both settings to the Collapse', () => {
    const options = collapseSound(null, () => ({
      ...DEFAULT_SETTINGS,
      reducedMotion: true,
      reduceFlashing: false,
    }));
    expect(options.still?.()).toBe(true);
    expect(options.calm?.()).toBe(false);
  });
});
