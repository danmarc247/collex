import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { PostControls } from '../../../src/engine/look';
import { createFlashLimiter } from '../../../src/game/flashLimiter';
import { createZoneTension } from '../../../src/game/game/zoneTension';
import { createSim, destroySim } from '../../../src/sim/create';
import type { Sim } from '../../../src/sim/world/sim';

const HERO = { x: 3, z: 4 };

describe('zone tension on screen', () => {
  let sim: Sim;
  beforeEach(() => {
    sim = createSim({ seed: 7, scene: 'hub' });
  });
  afterEach(() => destroySim(sim));

  const setup = (reducedMotion = false) => {
    const dip = vi.fn();
    const burst = vi.fn();
    const addShake = vi.fn();
    const music = { update: vi.fn(), dispose: vi.fn() };
    const scene = new THREE.Scene();
    let collapsing = false;
    const notifyTensionState = vi.fn();
    const tension = createZoneTension({
      audio: { notifyTensionState },
      sim,
      scene,
      controls: { setClimaxExposureDip: dip } as unknown as PostControls,
      rig: { addShake },
      screenFlash: createFlashLimiter(),
      particles: { burst },
      musicDriver: music,
      reducedMotion: () => reducedMotion,
      collapsing: () => collapsing,
    });
    return {
      notifyTensionState,
      tension,
      dip,
      burst,
      addShake,
      music,
      scene,
      collapse: () => (collapsing = true),
    };
  };

  test('a stable band only reaches the audio engine once', () => {
    const { tension, notifyTensionState } = setup();
    tension.update(HERO, 0.1);
    tension.update(HERO, 0.1);
    expect(notifyTensionState).toHaveBeenCalledTimes(1);
  });
  test('a climax bursts, shakes and dips the light, and the dip is over after 1.35 s', () => {
    const { tension, dip, burst, addShake } = setup();
    tension.triggerClimax(1, 2);
    expect(burst).toHaveBeenCalledWith(1, 1.25, 2, 0xff2442, 18);
    expect(addShake).toHaveBeenCalledWith(0.16);
    tension.update(HERO, 0.3);
    expect(dip.mock.lastCall?.[0]).toBeGreaterThan(0.3);
    expect(tension.telemetry()).toMatchObject({ climaxVfxActive: true, climaxVfxTriggerCount: 1 });
    tension.update(HERO, 1.35);
    expect(dip.mock.lastCall?.[0]).toBe(0);
    expect(tension.telemetry().climaxVfxActive).toBe(false);
  });

  test('reduced motion: no shake, fewer sparks', () => {
    const { tension, burst, addShake } = setup(true);
    tension.triggerClimax(1, 2);
    expect(addShake).not.toHaveBeenCalled();
    expect(burst).toHaveBeenCalledWith(1, 1.25, 2, 0xff2442, 10);
  });

  test('fog is scaled from its first density, not from frame to frame', () => {
    const { tension, scene } = setup();
    scene.fog = new THREE.FogExp2(0, 0.02);
    for (let i = 0; i < 5; i++) tension.update(HERO, 0.016);
    const mult = tension.state.visualHints.fogDensityMult;
    expect((scene.fog as THREE.FogExp2).density).toBeCloseTo(0.02 * mult);
  });

  test('music hears a change once; the Collapse keeps the light to itself', () => {
    const { tension, music, dip, collapse } = setup();
    for (let i = 0; i < 5; i++) tension.update(HERO, 0.016);
    expect(music.update).toHaveBeenCalledTimes(1);
    dip.mockClear();
    collapse();
    tension.update(HERO, 0.016);
    expect(dip).not.toHaveBeenCalled();
    tension.dispose();
    expect(dip).toHaveBeenCalledWith(0);
    expect(music.dispose).toHaveBeenCalledTimes(1);
  });
});
