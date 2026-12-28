import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { PostControls } from '../../../src/engine/look';
import { createFlashLimiter } from '../../../src/game/flashLimiter';
import { createZoneTension } from '../../../src/game/game/zoneTension';
import { createSim, destroySim } from '../../../src/sim/create';
import type { Sim } from '../../../src/sim/world/sim';
import { Enemy, Health, Position, Run } from '../../../src/sim/world/traits';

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
      settings: () => ({ reducedMotion, reduceFlashing: false, shakeScale: 1, flashScale: 1 }),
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

describe('zone tension under the calm settings', () => {
  let sim: Sim;
  beforeEach(() => {
    sim = createSim({ seed: 7, scene: 'hub' });
  });
  afterEach(() => destroySim(sim));

  const climax = (settings: { reduceFlashing: boolean; shakeScale: number; flashScale: number }) => {
    const dip = vi.fn();
    const addShake = vi.fn();
    const burst = vi.fn();
    const screenFlash = createFlashLimiter();
    const tension = createZoneTension({
      sim,
      scene: new THREE.Scene(),
      controls: { setClimaxExposureDip: dip } as unknown as PostControls,
      rig: { addShake },
      screenFlash,
      particles: { burst },
      musicDriver: null,
      settings: () => ({ reducedMotion: false, ...settings }),
      collapsing: () => false,
    });
    tension.triggerClimax(1, 2);
    tension.update(HERO, 0.3);
    const shaken = addShake.mock.calls;
    return { dip, burst, shaken, screenFlash, tension };
  };
  const calm = { reduceFlashing: false, shakeScale: 1, flashScale: 1 };

  test('default sliders: as before', () => {
    const { shaken, screenFlash, dip } = climax(calm);
    expect(shaken[0]).toEqual([0.16]);
    expect(screenFlash.level).toBeCloseTo(0.24);
    expect(dip.mock.lastCall?.[0]).toBeGreaterThan(0.3);
  });

  // Scenario: Boss climax with Reduce flashing
  test('Reduce flashing: no exposure dip, no flash, no pulse', () => {
    const { dip, screenFlash, burst } = climax({ ...calm, reduceFlashing: true });
    expect(Math.max(...dip.mock.calls.map(([v]) => v as number))).toBe(0);
    expect(screenFlash.starts).toBe(0);
    expect(screenFlash.pulse).toBe(0);
    expect(burst).toHaveBeenCalledWith(1, 1.25, 2, 0xff2442, 10);
  });

  // Scenario: Sliders at zero
  test('Camera shake and Screen flash sliders scale the climax', () => {
    const half = climax({ ...calm, shakeScale: 0.5, flashScale: 0.5 });
    expect(half.shaken[0]).toEqual([0.08]);
    expect(half.screenFlash.level).toBeCloseTo(0.12);
    const off = climax({ ...calm, shakeScale: 0, flashScale: 0 });
    expect(off.shaken).toHaveLength(0);
    expect(off.screenFlash.starts).toBe(0);
  });

  test('levelChanged() resets prevBand and prevBossPhase so a new level boss triggers climax VFX', () => {
    const combatSim = createSim({ seed: 11, scene: 'tenement' });
    const dip = vi.fn();
    const addShake = vi.fn();
    const burst = vi.fn();
    const screenFlash = createFlashLimiter();
    const tension = createZoneTension({
      sim: combatSim,
      scene: new THREE.Scene(),
      controls: { setClimaxExposureDip: dip } as unknown as PostControls,
      rig: { addShake },
      screenFlash,
      particles: { burst },
      musicDriver: null,
      settings: () => ({ reducedMotion: false, reduceFlashing: false, shakeScale: 1, flashScale: 1 }),
      collapsing: () => false,
    });
    try {
      const r = combatSim.world.get(Run);
      if (r) combatSim.world.set(Run, { ...r, scene: 'tenement' });

      // Boss in phase 2 (low HP) drives prevBand='boss_climax' and prevBossPhase >= 2.
      const boss1 = combatSim.world.spawn(
        Enemy({ kind: 'understudy', awake: true, pack: 9999 }),
        Health({ hp: 40, max: 100 }),
        Position({ x: 5, z: 5 }),
      );
      tension.update(HERO, 0.016);
      expect(tension.state.band).toBe('boss_climax');
      expect(tension.telemetry().bossPhase).toBeGreaterThanOrEqual(2);
      expect(tension.telemetry().climaxVfxTriggerCount).toBe(1);

      // Travel to a new level where a fresh phase-1 boss is immediately active.
      boss1.destroy();
      tension.levelChanged();
      combatSim.world.spawn(
        Enemy({ kind: 'understudy', awake: true, pack: 9999 }),
        Health({ hp: 100, max: 100 }),
        Position({ x: 8, z: 8 }),
      );
      tension.update(HERO, 0.016);
      expect(tension.state.band).toBe('boss_climax');
      expect(tension.telemetry().bossPhase).toBe(1);
      expect(tension.telemetry().climaxVfxTriggerCount).toBe(2);
    } finally {
      tension.dispose();
      destroySim(combatSim);
    }
  });
});
