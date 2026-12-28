import type * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import type { AudioEngine } from '../../../src/engine/audio/api';
import type { PostControls } from '../../../src/engine/look';
import { COLLAPSE, createCollapseController, shouldPauseGameAudio } from '../../../src/game/collapse';
import { collapseSound } from '../../../src/game/game/audioMix';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';

function stubCamera(): THREE.PerspectiveCamera {
  return {
    fov: 46,
    position: { set: vi.fn() },
    updateProjectionMatrix: vi.fn(),
    lookAt: vi.fn(),
  } as unknown as THREE.PerspectiveCamera;
}

function stubControls(): PostControls {
  return {
    collapse: 0,
    collapseSnap: 0,
    collapseTime: 0,
    fade: 0,
  } as unknown as PostControls;
}

describe('Collex-ae9: collapse audio pause & visibility guard', () => {
  it('invokes onEnter once on collapse entry, not on repeated starts or per-frame updates', () => {
    const onEnter = vi.fn();
    const collapse = createCollapseController({ onEnter });
    const camera = stubCamera();
    const controls = stubControls();

    expect(collapse.phase).toBe('idle');
    expect(onEnter).not.toHaveBeenCalled();

    collapse.start();
    expect(collapse.phase).toBe('running');
    expect(onEnter).toHaveBeenCalledTimes(1);

    // Calling start() again or stepping many frames must not re-fire onEnter.
    collapse.start();
    for (let i = 0; i < 10; i++) {
      collapse.update(1 / 60, camera, controls, { x: 0, z: 0 });
    }
    expect(onEnter).toHaveBeenCalledTimes(1);

    collapse.dispose();
  });

  it('keeps main game audio paused while tab is hidden or while the Collapse runs, not at its prompt', () => {
    expect(shouldPauseGameAudio('visible', 'idle')).toBe(false);
    expect(shouldPauseGameAudio('hidden', 'idle')).toBe(true);
    expect(shouldPauseGameAudio('visible', 'running')).toBe(true);
    expect(shouldPauseGameAudio('visible', 'hold')).toBe(true);
    expect(shouldPauseGameAudio('visible', 'prompt')).toBe(false);
    expect(shouldPauseGameAudio('hidden', 'prompt')).toBe(true);
    expect(shouldPauseGameAudio('hidden', 'running')).toBe(true);
  });

  it('sleeps through the Collapse and wakes once at the prompt with only the music audible', () => {
    vi.stubGlobal('document', { visibilityState: 'visible' });
    const audio = { setPaused: vi.fn(), setVolumes: vi.fn() };
    const settings = { ...DEFAULT_SETTINGS, master: 0.6 };
    const collapse = createCollapseController(collapseSound(audio as unknown as AudioEngine, () => settings));
    const step = (dt: number) => collapse.update(dt, stubCamera(), stubControls(), { x: 0, z: 0 });
    collapse.start();
    step(COLLAPSE.duration + 5);
    expect(collapse.phase).toBe('hold');
    expect(audio.setPaused.mock.calls).toEqual([[true]]);
    step(10);
    step(1);
    expect(collapse.phase).toBe('prompt');
    expect(audio.setPaused.mock.calls).toEqual([[true], [false]]);
    expect(audio.setVolumes.mock.calls).toEqual([[{ master: 0.6, effects: 0, ambience: 0 }]]);
    vi.unstubAllGlobals();
  });

  it('Collapse at volume zero: its sound follows master, effects and mute', () => {
    const targets: number[] = [];
    const node = () => {
      const param = { value: 0, setTargetAtTime() {}, cancelScheduledValues() {}, setValueAtTime() {} };
      return { gain: { ...param }, frequency: { ...param }, connect() {}, start() {}, stop() {} };
    };
    let gains = 0;
    vi.stubGlobal('window', {
      AudioContext: class {
        currentTime = 0;
        createOscillator = node;
        createBiquadFilter = node;
        createGain() {
          const gain = node();
          if (gains++ === 0)
            gain.gain.setTargetAtTime = (...[level]: number[]) => void targets.push(level ?? -1);
          return gain;
        }
        close = async () => {};
      },
    });
    let settings = { ...DEFAULT_SETTINGS, master: 1, effects: 1, muted: false };
    const collapse = createCollapseController(collapseSound(null, () => settings));
    const frame = () => {
      collapse.update(1 / 60, stubCamera(), stubControls(), { x: 0, z: 0 });
      return targets.at(-1);
    };
    collapse.start();
    expect(frame()).toBeGreaterThan(0.07);
    for (const change of [{ master: 0 }, { effects: 0 }, { muted: true }]) {
      settings = { ...DEFAULT_SETTINGS, master: 1, effects: 1, muted: false, ...change };
      expect(frame(), JSON.stringify(change)).toBe(0);
    }
    collapse.dispose();
    vi.unstubAllGlobals();
  });

  it('setPaused(true/false) suspends and resumes the standalone Collapse AudioContext', () => {
    const suspend = vi.fn(() => Promise.resolve());
    const resume = vi.fn(() => Promise.resolve());
    const close = vi.fn(() => Promise.resolve());
    const node = () => {
      const param = { value: 0, setTargetAtTime() {}, cancelScheduledValues() {}, setValueAtTime() {} };
      return { gain: { ...param }, frequency: { ...param }, connect() {}, start() {}, stop() {} };
    };
    vi.stubGlobal('window', {
      AudioContext: class {
        currentTime = 0;
        createOscillator = node;
        createBiquadFilter = node;
        createGain = node;
        suspend = suspend;
        resume = resume;
        close = close;
      },
    });
    const collapse = createCollapseController();
    collapse.start();
    collapse.setPaused(true);
    expect(suspend).toHaveBeenCalledTimes(1);
    collapse.setPaused(false);
    expect(resume).toHaveBeenCalledTimes(1);
    collapse.dispose();

    // Starting while already paused also suspends immediately.
    suspend.mockClear();
    const prePaused = createCollapseController();
    prePaused.setPaused(true);
    prePaused.start();
    expect(suspend).toHaveBeenCalledTimes(1);
    prePaused.dispose();
    vi.unstubAllGlobals();
  });
});
