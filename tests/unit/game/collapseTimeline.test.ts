import type * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { PostControls } from '../../../src/engine/look';
import { COLLAPSE, createCollapseController } from '../../../src/game/collapse';

const camera = () =>
  ({
    fov: 46,
    position: { set: vi.fn() },
    updateProjectionMatrix: vi.fn(),
    lookAt: vi.fn(),
  }) as unknown as THREE.PerspectiveCamera;
const post = () => ({ collapse: 0, collapseSnap: 0, collapseTime: 0, fade: 0 }) as unknown as PostControls;
const focus = { x: 0, z: 0 };

function stubAudio() {
  const stop = vi.fn();
  const close = vi.fn(() => Promise.resolve());
  const masterValues: number[] = [];
  const targets: number[] = [];
  const param = () => ({
    value: 0,
    setTargetAtTime: vi.fn((v: number) => targets.push(v)),
    cancelScheduledValues: vi.fn(),
    setValueAtTime: vi.fn((v: number) => masterValues.push(v)),
  });
  const node = () => ({
    gain: param(),
    frequency: param(),
    type: '',
    connect: vi.fn(),
    start: vi.fn(),
    stop,
  });
  class Ctx {
    currentTime = 0;
    destination = {};
    createGain = node;
    createOscillator = node;
    createBiquadFilter = node;
    close = close;
  }
  vi.stubGlobal('window', { AudioContext: Ctx });
  return { stop, close, masterValues, targets };
}

afterEach(() => vi.unstubAllGlobals());

describe('collapse timeline', () => {
  test('update before start does nothing', () => {
    const c = createCollapseController();
    const controls = post();
    c.update(10, camera(), controls, focus);
    expect(c.phase).toBe('idle');
    expect(c.elapsed).toBe(0);
    expect(controls.collapse).toBe(0);
  });

  test('FOV widens from 46 to past 160 degrees and progress tracks elapsed time', () => {
    const c = createCollapseController();
    const cam = camera();
    const controls = post();
    c.start();
    c.update(0, cam, controls, focus);
    expect(cam.fov).toBe(46);
    c.update(24, cam, controls, focus);
    expect(controls.collapse).toBeCloseTo(0.5);
    c.update(23.99, cam, controls, focus);
    expect(cam.fov).toBeGreaterThan(160);
    expect(cam.fov).toBeLessThan(180);
    expect(controls.fade).toBe(0);
  });

  test('snap, then black hold, then prompt at the exact boundaries', () => {
    const c = createCollapseController();
    const controls = post();
    c.start();
    c.update(COLLAPSE.duration + COLLAPSE.snapDuration / 2, camera(), controls, focus);
    expect(c.phase).toBe('running');
    expect(controls.collapseSnap).toBeCloseTo(0.5);
    c.update(COLLAPSE.snapDuration / 2 + 0.001, camera(), controls, focus);
    expect(c.phase).toBe('hold');
    expect(controls.fade).toBe(1);
    expect(controls.collapse).toBe(0);
    c.update(COLLAPSE.holdDuration - 0.01, camera(), controls, focus);
    expect(c.phase).toBe('hold');
    c.update(0.02, camera(), controls, focus);
    expect(c.phase).toBe('prompt');
  });

  test('audio hard-mutes once, late in the snap, and dispose does not mute twice', () => {
    const a = stubAudio();
    const c = createCollapseController();
    c.start();
    c.update(COLLAPSE.duration + COLLAPSE.snapDuration * 0.5, camera(), post(), focus);
    expect(a.close).not.toHaveBeenCalled();
    c.update(COLLAPSE.snapDuration * 0.4, camera(), post(), focus);
    expect(a.masterValues).toEqual([0]);
    c.update(1, camera(), post(), focus);
    c.dispose();
    expect(a.close).toHaveBeenCalledTimes(1);
    expect(a.stop).toHaveBeenCalledTimes(2);
  });

  test('a failing AudioContext does not stop the sequence', () => {
    vi.stubGlobal('window', {
      AudioContext: class {
        constructor() {
          throw new Error('blocked');
        }
      },
    });
    const c = createCollapseController();
    c.start();
    c.update(1, camera(), post(), focus);
    expect(c.phase).toBe('running');
  });
});

test('3600 headless frames read neither clock and land on the exact collapse boundaries', () => {
  const c = createCollapseController(),
    cam = camera(),
    controls = post();
  const advance = (n: number) => {
    for (let i = 0; i < n; i++) c.update(1 / 60, cam, controls, focus);
  };
  const wall = vi.spyOn(Date, 'now'),
    high = vi.spyOn(performance, 'now');
  try {
    c.start();
    advance(720);
    const pull = [c.phase, cam.fov];
    advance(2160);
    const end = [cam.fov, controls.collapse];
    advance(33);
    const snap = [c.phase, controls.fade];
    advance(659);
    const before = c.phase;
    advance(1);
    const after = c.phase;
    advance(27);
    const calls = [wall.mock.calls.length, high.mock.calls.length];
    expect(calls).toEqual([0, 0]);
    expect(pull[0]).toBe('running');
    expect(pull[1]).toBeGreaterThanOrEqual(62);
    expect(end).toEqual([168, 1]);
    expect(snap).toEqual(['hold', 1]);
    expect([before, after]).toEqual(['hold', 'prompt']);
  } finally {
    wall.mockRestore();
    high.mockRestore();
    c.dispose();
  }
});
test('halfway through the collapse the master gain and sine sweep have independent targets', () => {
  const { targets } = stubAudio();
  const c = createCollapseController(),
    cam = camera(),
    controls = post();
  c.start();
  for (let i = 0; i < 1440; i++) c.update(1 / 60, cam, controls, focus);
  expect(targets.at(-2)).toBeCloseTo(0.24, 8);
  expect(Math.abs((targets.at(-1) ?? 0) - 536)).toBeLessThan(1);
  c.dispose();
});
