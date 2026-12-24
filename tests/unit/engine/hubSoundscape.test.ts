import * as fc from 'fast-check';
import { afterEach, describe, expect, test } from 'vitest';
import {
  computeDuckingGain,
  computeHubEmitterGains,
  computeHubZoneWeights,
  createHubSoundscape,
  flickerToBallastCue,
  HUB_ACOUSTIC_ZONES,
  HUB_DUCK_DB,
  HUB_DUCK_GAIN,
  HUB_DUCK_RAMP_MS,
  HUB_FOLEY_SPECS,
  HUB_GAIN_CEILING_LINEAR,
  HUB_TARGET_LUFS,
  HUB_ZONE_IDS,
  type HubFoleyKind,
  renderFoleyBuffer,
} from '../../../src/engine/audio/hubSoundscape';
import {
  type AudioEngine,
  type AudioMix,
  attachHubSoundscape,
  type ListenerState,
} from '../../../src/engine/audio/index';
import { flickerLevel } from '../../../src/engine/flicker';
import { readModuleSource } from '../fixtures/moduleSource';

describe('hubSoundscape', () => {
  const originalLocation = (globalThis as { location?: { search: string } }).location;

  afterEach(() => {
    if (originalLocation === undefined) {
      delete (globalThis as { location?: { search: string } }).location;
    } else {
      (globalThis as { location?: { search: string } }).location = originalLocation;
    }
  });

  test('zero music: pure procedural/foley emitters only, no tone or zzfx', () => {
    const src = readModuleSource('src/engine/audio/hubSoundscape.ts');
    expect(src).not.toMatch(/from\s+['"](tone|zzfx)['"]/);
    expect(JSON.stringify(HUB_ACOUSTIC_ZONES)).not.toMatch(/melody|chord|tempo|bpm|notes|sequence/i);
    expect(JSON.stringify(HUB_FOLEY_SPECS)).not.toMatch(/melody|chord|tempo|bpm|notes|sequence/i);
    expect(HUB_TARGET_LUFS).toBe(-18);
    expect(HUB_GAIN_CEILING_LINEAR).toBeCloseTo(10 ** (-18 / 20), 6);
  });

  test('computeHubZoneWeights is deterministic, bounded, and covers all 5 Outpost-04 zones', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -20, max: 70, noNaN: true }),
        fc.double({ min: -20, max: 60, noNaN: true }),
        (x, z) => {
          const a = computeHubZoneWeights(x, z);
          const b = computeHubZoneWeights(x, z);
          expect(a).toEqual(b);

          let sum = 0;
          for (const id of HUB_ZONE_IDS) {
            expect(a[id]).toBeGreaterThanOrEqual(0);
            expect(a[id]).toBeLessThanOrEqual(1);
            sum += a[id];
          }
          expect(sum).toBeLessThanOrEqual(1 + 1e-9);
        },
      ),
      { numRuns: 150 },
    );

    expect(computeHubZoneWeights(Number.NaN, 17.5)).toEqual({
      rotunda_hum: 0,
      skylight_rain: 0,
      conduit_water: 0,
      gaffer_buzz: 0,
      gate_resonance: 0,
    });
  });

  test('Scenario: Crossfade near rotunda generator (smooth increase within 5m to max)', () => {
    const center = HUB_ACOUSTIC_ZONES.rotunda_hum;
    const far = computeHubZoneWeights(center.x + 12, center.z);
    const edge5m = computeHubZoneWeights(center.x + 5, center.z);
    const inner2m = computeHubZoneWeights(center.x + 2, center.z);
    const atGen = computeHubZoneWeights(center.x, center.z);

    expect(far.rotunda_hum).toBeLessThan(edge5m.rotunda_hum);
    expect(edge5m.rotunda_hum).toBeLessThan(inner2m.rotunda_hum);
    expect(inner2m.rotunda_hum).toBeLessThanOrEqual(atGen.rotunda_hum);
    expect(atGen.rotunda_hum).toBeCloseTo(1, 5);
    expect(atGen.skylight_rain).toBe(0);
    expect(atGen.gate_resonance).toBe(0);
  });

  test('Scenario: Rain patter under skylight is dominant with ambient reverb send', () => {
    const sky = HUB_ACOUSTIC_ZONES.skylight_rain;
    const w = computeHubZoneWeights(sky.x, sky.z);
    expect(w.skylight_rain).toBeGreaterThan(0.75);
    for (const id of HUB_ZONE_IDS) {
      if (id !== 'skylight_rain') expect(w.skylight_rain).toBeGreaterThan(w[id]);
    }
    expect(sky.reverbSend).toBeGreaterThan(0.5);
  });

  test('all 5 Outpost-04 zones dominate at their own anchors and respect -18 LUFS ceiling', () => {
    for (const id of HUB_ZONE_IDS) {
      const anchor = HUB_ACOUSTIC_ZONES[id];
      const w = computeHubZoneWeights(anchor.x, anchor.z);
      for (const other of HUB_ZONE_IDS) {
        if (other !== id) expect(w[id], `${id} vs ${other}`).toBeGreaterThan(w[other]);
      }

      const emitterGains = computeHubEmitterGains(anchor.x, anchor.z, 1);
      const totalGain = HUB_ZONE_IDS.reduce((acc, k) => acc + emitterGains[k], 0);
      expect(totalGain).toBeLessThanOrEqual(HUB_GAIN_CEILING_LINEAR + 1e-9);
    }
  });

  test('flickerToBallastCue triggers click on dropout and ignition, proportional buzz otherwise', () => {
    const dropout = flickerToBallastCue(0.95, 0.04);
    expect(dropout.triggerClick).toBe(true);
    expect(dropout.kind).toBe('dropout');
    expect(dropout.clickGain).toBeGreaterThan(0.5);
    expect(dropout.crackleGain).toBeGreaterThan(0.5);

    const ignition = flickerToBallastCue(0.04, 1.0);
    expect(ignition.triggerClick).toBe(true);
    expect(ignition.kind).toBe('ignition');
    expect(ignition.clickGain).toBeGreaterThan(0.5);

    const buzzDip = flickerToBallastCue(0.96, 0.45);
    expect(buzzDip.triggerClick).toBe(true);
    expect(buzzDip.kind).toBe('dropout');

    // Gentle pulse sine crossing should not emit a sharp ballast click.
    const gentlePulse = flickerToBallastCue(0.61, 0.59);
    expect(gentlePulse.triggerClick).toBe(false);
    expect(gentlePulse.kind).toBe('none');
    expect(gentlePulse.clickGain).toBe(0);

    // Continuous flicker buzz proportional to intensity.
    const off = flickerToBallastCue(0, 0);
    const dim = flickerToBallastCue(0.35, 0.35);
    const bright = flickerToBallastCue(0.85, 0.85);
    expect(off.buzzGain).toBe(0);
    expect(dim.buzzGain).toBeGreaterThan(0);
    expect(bright.buzzGain).toBeGreaterThan(dim.buzzGain);
  });

  test('flicker.ts dying sequence drives synchronized ballast cues inside HubSoundscapeController', () => {
    const ctrl = createHubSoundscape({ context: null, testMode: false, seed: 42 });
    const light = { id: 3, flicker: 'dying' as const, x: 23.5, z: 17.5 };
    let sawTrigger = false;

    for (let tick = 1; tick <= 120; tick++) {
      const prev = flickerLevel('dying', 3, tick - 1);
      const next = flickerLevel('dying', 3, tick);
      const expected = flickerToBallastCue(prev, next);
      const snap = ctrl.update({ x: 23.5, z: 17.5, tick }, 16.67, [light]);
      if (expected.triggerClick && tick > 1) {
        sawTrigger = true;
        expect(snap.lightCues[3]?.triggerClick).toBe(true);
      }
    }
    expect(sawTrigger).toBe(true);
    expect(ctrl.getSnapshot().recentFoley.some((e) => e.kind === 'ballast_click')).toBe(true);
    ctrl.dispose();
  });

  test('Station & UI foley cues synthesize cleanly in Node with <10ms attack', () => {
    const kinds: HubFoleyKind[] = [
      'terminal_click',
      'mechanical_relay',
      'locker_latch',
      'calibration_servo',
      'ballast_click',
    ];
    for (const kind of kinds) {
      const spec = HUB_FOLEY_SPECS[kind];
      expect(spec.attackSec).toBeLessThan(0.01);

      const bufA = renderFoleyBuffer(kind, 44100, 1234);
      const bufB = renderFoleyBuffer(kind, 44100, 1234);
      expect(bufA).toEqual(bufB);
      expect(bufA.length).toBeGreaterThan(100);

      let peak = 0;
      for (let i = 0; i < bufA.length; i++) {
        const s = bufA[i] ?? 0;
        expect(Number.isFinite(s)).toBe(true);
        peak = Math.max(peak, Math.abs(s));
      }
      expect(peak).toBeGreaterThan(0.1);
      expect(peak).toBeLessThanOrEqual(0.91);
    }
  });

  test('computeDuckingGain smoothly ramps -6 dB over 200 ms and restores on close', () => {
    expect(HUB_DUCK_DB).toBe(-6);
    expect(HUB_DUCK_RAMP_MS).toBe(200);
    expect(HUB_DUCK_GAIN).toBeCloseTo(10 ** (-6 / 20), 6);

    // 2-arg elapsed-time ramp
    expect(computeDuckingGain(true, 0)).toBeCloseTo(1, 6);
    const midOpen = computeDuckingGain(true, 100);
    expect(midOpen).toBeGreaterThan(HUB_DUCK_GAIN);
    expect(midOpen).toBeLessThan(1);
    expect(computeDuckingGain(true, 200)).toBeCloseTo(HUB_DUCK_GAIN, 6);
    expect(computeDuckingGain(true, 500)).toBeCloseTo(HUB_DUCK_GAIN, 6);

    expect(computeDuckingGain(false, 0)).toBeCloseTo(HUB_DUCK_GAIN, 6);
    const midClose = computeDuckingGain(false, 100);
    expect(midClose).toBeGreaterThan(HUB_DUCK_GAIN);
    expect(midClose).toBeLessThan(1);
    expect(computeDuckingGain(false, 200)).toBeCloseTo(1, 6);

    // Incremental stepping from currentGain
    let g = 1;
    g = computeDuckingGain(true, 50, g, false);
    expect(g).toBeLessThan(1);
    expect(g).toBeGreaterThan(HUB_DUCK_GAIN);
    g = computeDuckingGain(true, 150, g, false);
    expect(g).toBeCloseTo(HUB_DUCK_GAIN, 6);
    g = computeDuckingGain(false, 200, g, false);
    expect(g).toBeCloseTo(1, 6);
  });

  test('computeDuckingGain and controller snap instantly and mute in ?test=1 mode', async () => {
    expect(computeDuckingGain(true, 0, 1, true)).toBeCloseTo(HUB_DUCK_GAIN, 6);
    expect(computeDuckingGain(false, 0, HUB_DUCK_GAIN, true)).toBeCloseTo(1, 6);

    // URL ?test=1 auto-detection
    (globalThis as { location?: { search: string } }).location = { search: '?test=1&seed=7' };
    expect(computeDuckingGain(true, 0)).toBeCloseTo(HUB_DUCK_GAIN, 6);

    const ctrl = createHubSoundscape();
    expect(ctrl.testMode).toBe(true);
    expect(ctrl.audioAvailable).toBe(false);
    await expect(ctrl.unlock()).resolves.toBe(true);

    ctrl.setOverlayOpen(true);
    expect(ctrl.getSnapshot().duckGain).toBeCloseTo(HUB_DUCK_GAIN, 6);

    const foley = ctrl.playFoley('terminal_click');
    expect(foley.gain).toBe(0);
    expect(ctrl.getSnapshot().masterGain).toBe(0);

    ctrl.setOverlayOpen(false);
    expect(ctrl.getSnapshot().duckGain).toBeCloseTo(1, 6);
    ctrl.dispose();
  });

  test('Headless operation without AudioContext never throws across full lifecycle', async () => {
    const ctrl = createHubSoundscape({ context: null, testMode: false });
    expect(ctrl.audioAvailable).toBe(false);
    await expect(ctrl.unlock()).resolves.toBe(true);
    expect(ctrl.unlocked).toBe(true);

    ctrl.setOverlayOpen(true);
    const snap1 = ctrl.update({ x: 23.5, z: 5.5, azimuth: 0.4, tick: 1 }, 100);
    expect(snap1.weights.skylight_rain).toBeGreaterThan(0.75);
    expect(snap1.duckGain).toBeGreaterThan(HUB_DUCK_GAIN);
    expect(snap1.duckGain).toBeLessThan(1);

    const snap2 = ctrl.update({ x: 23.5, z: 5.5, azimuth: 0.4, tick: 2 }, 100);
    expect(snap2.duckGain).toBeCloseTo(HUB_DUCK_GAIN, 6);

    const cue = ctrl.triggerFlicker(7, 1, 0.04, 23.5, 5.5);
    expect(cue.triggerClick).toBe(true);
    expect(ctrl.playFoley('locker_latch', 23.5, 5.5).gain).toBeGreaterThan(0);

    ctrl.dispose();
  });

  /** An engine with a real-looking context, to see who wakes it. */
  function pausableHub() {
    const created: ReturnType<typeof createHubSoundscape>[] = [];
    let unlocked = false;
    const base: AudioEngine = {
      async unlock() {
        unlocked = true;
      },
      get unlocked() {
        return unlocked;
      },
      setVolumes() {},
      setScene() {},
      update() {},
      handle() {},
      ui() {},
      setPaused() {},
      debug: () => ({ layers: 0, audible: [], context: 'mock' }),
      dispose() {},
    };
    const wired = attachHubSoundscape(base, (opts) => {
      const ctrl = createHubSoundscape({ ...opts, context: null, testMode: false, seed: 7 });
      created.push(ctrl);
      return ctrl;
    });
    return { wired, created };
  }

  // The hub controller's unlock() resumes the shared context, so it must not run during a pause.
  test('a first gesture during a pause leaves the hub asleep until the pause ends (Collex-k27w)', async () => {
    const { wired, created } = pausableHub();
    wired.setScene('hub', 0, []);
    wired.setPaused(true);
    await wired.unlock();
    expect(created[0]?.unlocked).toBe(false);
    wired.setPaused(false);
    expect(created[0]?.unlocked).toBe(true);
  });

  test('a hub entered during a pause stays asleep until the pause ends (Collex-k27w)', async () => {
    const { wired, created } = pausableHub();
    await wired.unlock();
    wired.setPaused(true);
    wired.setScene('hub', 0, []);
    expect(created[0]?.unlocked).toBe(false);
    wired.setPaused(false);
    expect(created[0]?.unlocked).toBe(true);
  });

  test('the end of a pause does not unlock the hub before the first gesture', () => {
    const { wired, created } = pausableHub();
    wired.setScene('hub', 0, []);
    wired.setPaused(true);
    wired.setPaused(false);
    expect(created[0]?.unlocked).toBe(false);
  });

  // Its output does not pass the engine's volume buses; the Collapse prompt mutes both and then wakes the engine.
  test('the hub is gone while effects and ambience are both off, and returns with them', async () => {
    const { wired, created } = pausableHub();
    const pose: ListenerState = { x: 23.5, z: 5.5, azimuth: 0, tick: 1 };
    const mix: AudioMix = { zones: {}, combat: 0, compliance: 0, friction: 0, menu: false };
    await wired.unlock();
    wired.setScene('hub', 0, []);
    wired.setPaused(true);
    wired.setVolumes({ master: 1, effects: 0, ambience: 0 });
    wired.setPaused(false);
    wired.update(pose, mix, 0.016);
    expect(created).toHaveLength(1);
    expect(created[0]?.unlocked).toBe(false);
    wired.setVolumes({ master: 1, effects: 1, ambience: 0 });
    wired.update(pose, mix, 0.016);
    expect(created).toHaveLength(2);
    expect(created[1]?.unlocked).toBe(true);
  });

  test('attachHubSoundscape wires AudioEngine hub lifecycle, ducking, optional hook, and dispose cleanly', async () => {
    const created: ReturnType<typeof createHubSoundscape>[] = [];
    let unlocked = false;
    let baseDisposed = false;
    const baseEngine: AudioEngine = {
      async unlock() {
        unlocked = true;
      },
      get unlocked() {
        return unlocked;
      },
      setVolumes() {},
      setScene() {},
      update() {},
      handle() {},
      ui() {},
      setPaused() {},
      debug() {
        return { layers: 0, audible: [], context: 'mock' };
      },
      dispose() {
        baseDisposed = true;
      },
    };

    const wired = attachHubSoundscape(baseEngine, (opts) => {
      const ctrl = createHubSoundscape({ ...opts, context: null, testMode: false, seed: 7 });
      created.push(ctrl);
      return ctrl;
    });

    const mix: AudioMix = { zones: {}, combat: 0, compliance: 0, friction: 0, menu: false };
    const pose: ListenerState = { x: 23.5, z: 5.5, azimuth: 0.25, tick: 1 };

    await wired.unlock();
    wired.setScene('hub', 0, [
      {
        kind: 'tube',
        x: 23.5,
        y: 3,
        z: 17.5,
        color: 0xffffff,
        intensity: 1,
        radius: 6,
        flicker: 'dying',
        rot: 0,
      },
    ]);
    expect(created).toHaveLength(1);
    const hubCtrl = created[0];
    expect(hubCtrl?.unlocked).toBe(true);

    // Update drives hub zone weights + -6 dB menu ducking when in hub.
    wired.update(pose, { ...mix, menu: true }, 0.2);
    expect(hubCtrl?.getSnapshot().weights.skylight_rain).toBeGreaterThan(0.75);
    expect(hubCtrl?.getSnapshot().duckGain).toBeCloseTo(HUB_DUCK_GAIN, 6);

    // Direct optional hook updates coordinates and ducking state cleanly.
    wired.updateHubSoundscape?.(44.5, 17.5, false);
    expect(hubCtrl?.getSnapshot().weights.gate_resonance).toBeGreaterThan(0.75);
    expect(hubCtrl?.getSnapshot().overlayOpen).toBe(false);

    // Leaving hub disposes the active hub soundscape controller without disposing baseEngine.
    wired.setScene('tenement', 1, []);
    expect(baseDisposed).toBe(false);

    // Re-entering via mix.hub or updateHubSoundscape recreates and disposes on AudioEngine.dispose().
    wired.update(pose, { ...mix, hub: true }, 0.016);
    expect(created).toHaveLength(2);
    wired.dispose();
    expect(baseDisposed).toBe(true);
  });
});

describe('hub soundscape follows the Master and Ambience sliders', () => {
  const hubGain = (volumes: { master: number; effects: number; ambience: number }) => {
    let ctrl: ReturnType<typeof createHubSoundscape> | undefined;
    const core = {
      unlocked: true,
      unlock: async () => {},
      setScene: () => {},
      setVolumes: () => {},
      update: () => {},
      setPaused: () => {},
      dispose: () => {},
    } as unknown as AudioEngine;
    const engine = attachHubSoundscape(core, () => {
      ctrl = createHubSoundscape({ context: null, testMode: false });
      return ctrl;
    });
    engine.setVolumes(volumes);
    engine.setScene('hub', 0, []);
    return async () => {
      await engine.unlock();
      const gain = () => ctrl?.getSnapshot().masterGain ?? 0;
      return { engine, gain };
    };
  };
  const defaults = { master: 0.8, effects: 0.9, ambience: 0.8 };

  test('default sliders: the loudness of before', async () => {
    const { gain } = await hubGain(defaults)();
    expect(gain()).toBeCloseTo(HUB_GAIN_CEILING_LINEAR);
  });

  // Scenario: Half Master
  test('both sliders scale it, also while it plays', async () => {
    const { engine, gain } = await hubGain({ ...defaults, master: 0.4 })();
    expect(gain()).toBeCloseTo(HUB_GAIN_CEILING_LINEAR / 2);
    engine.setVolumes({ ...defaults, master: 0.4, ambience: 0.2 });
    expect(gain()).toBeCloseTo(HUB_GAIN_CEILING_LINEAR / 8);
    engine.setVolumes(defaults);
    expect(gain()).toBeCloseTo(HUB_GAIN_CEILING_LINEAR);
  });

  // Scenario: Ambience off
  test('Ambience at zero silences it while effects stay on', async () => {
    const { gain } = await hubGain({ ...defaults, ambience: 0 })();
    expect(gain()).toBe(0);
  });
});
