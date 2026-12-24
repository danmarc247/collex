/** The Collapse as the game runs it: 1/60 s per frame (openspec/specs/collapse-ending). */
import type * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { PostControls } from '../../../src/engine/look';
import { createCollapseController } from '../../../src/game/collapse';

const FOCUS = { x: 0, z: 0 };

function sequence(started = true) {
  const camera = {
    fov: 46,
    position: { set: vi.fn() },
    updateProjectionMatrix: vi.fn(),
    lookAt: vi.fn(),
  } as unknown as THREE.PerspectiveCamera;
  const controls = { collapse: 0, collapseSnap: 0, collapseTime: 0 } as unknown as PostControls;
  const c = createCollapseController();
  if (started) c.start();
  let frame = 0;
  const to = (target: number) => {
    for (; frame < target; frame++) c.update(1 / 60, camera, controls, FOCUS);
  };
  /** The first frame in the phase, at most one later than `expected`: `elapsed` is a sum of floats. */
  const begins = (phase: string, expected: number) => {
    to(expected - 1);
    expect(c.phase).not.toBe(phase);
    to(expected + 1);
    expect(c.phase).toBe(phase);
  };
  return { c, camera, controls, to, begins };
}

/** Records what the sequence does with sound. */
function fakeAudio() {
  const oscillators: { type: string; frequency: ReturnType<typeof param>; stop: ReturnType<typeof vi.fn> }[] =
    [];
  const gains: { gain: ReturnType<typeof param> }[] = [];
  let nodes = 0;
  const close = vi.fn(() => Promise.resolve());
  const param = () => ({
    value: 0,
    target: 0,
    setTargetAtTime(v: number) {
      this.target = v;
    },
    cancelScheduledValues: () => {},
    setValueAtTime: () => {},
  });
  const node = () => {
    nodes++;
    return { type: '', gain: param(), frequency: param(), connect: () => {}, start: () => {}, stop: vi.fn() };
  };
  class Ctx {
    currentTime = 0;
    destination = {};
    createGain = () => {
      const n = node();
      gains.push(n);
      return n;
    };
    createOscillator = () => {
      const n = node();
      oscillators.push(n);
      return n;
    };
    createBiquadFilter = node;
    close = close;
  }
  vi.stubGlobal('window', { AudioContext: Ctx });
  return { oscillators, gains, close, nodes: () => nodes };
}

afterEach(() => vi.unstubAllGlobals());

describe('checkpoints of the Collapse', () => {
  test('Run without a browser', () => {
    const now = vi.spyOn(performance, 'now');
    const date = vi.spyOn(Date, 'now');
    sequence().to(3600);
    expect(now).not.toHaveBeenCalled();
    expect(date).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  test('Idle does nothing', () => {
    const s = sequence(false);
    s.to(600);
    expect(s.c.phase).toBe('idle');
    expect(s.controls).toEqual({ collapse: 0, collapseSnap: 0, collapseTime: 0 });
  });

  // Scenario: End of pullback
  test('Pullback end', () => {
    const s = sequence();
    s.to(1);
    expect(s.controls.collapse).toBeCloseTo(1 / 2880, 6);
    s.to(720);
    expect(s.c.phase).toBe('running');
    expect(s.camera.fov).toBeGreaterThanOrEqual(61.99);
    // The pull term is 1: the camera has reached its full pulled-back height.
    expect(vi.mocked(s.camera.position.set).mock.lastCall?.[1]).toBeCloseTo(82, 0);
    s.to(1500);
    expect(s.camera.fov).toBeCloseTo(136, 0);
  });

  // Scenario: End of run
  test('Run end', () => {
    const s = sequence();
    s.to(2881);
    expect(s.camera.fov).toBeCloseTo(168, 0);
    expect(s.controls.collapse).toBe(1);
  });

  test('Hold begins', () => {
    const s = sequence();
    s.begins('hold', 2913);
    expect(s.controls).toMatchObject({ collapse: 0, collapseSnap: 1 });
  });

  test('Prompt at 59.55 s', () => sequence().begins('prompt', 3573));
});

describe('sound of the Collapse', () => {
  test('Halfway gain', () => {
    const a = fakeAudio();
    sequence().to(1440);
    expect(a.gains[0]?.gain.target).toBeCloseTo(0.24, 3);
  });

  test('Sweep value', () => {
    const a = fakeAudio();
    sequence().to(1440);
    expect(a.oscillators.map((o) => [o.type, o.frequency.value])).toEqual([
      ['sawtooth', 28],
      ['sine', 180],
    ]);
    expect(Math.abs((a.oscillators[1]?.frequency.target ?? 0) - 536)).toBeLessThan(1);
  });

  test('Hard mute', () => {
    const a = fakeAudio();
    const s = sequence();
    s.to(2907);
    expect(a.close).not.toHaveBeenCalled();
    const nodes = a.nodes();
    s.to(2910);
    for (const o of a.oscillators) expect(o.stop).toHaveBeenCalledTimes(1);
    s.to(3600);
    expect(a.close).toHaveBeenCalledTimes(1);
    expect(a.nodes()).toBe(nodes);
  });
});
