import { afterAll, describe, expect, test, vi } from 'vitest';
import type { AudioEngine } from '../../../src/engine/audio/api';
import type { MusicLoopDriver } from '../../../src/engine/audio/musicHook';
import { applyVolumes, bindUiAudio, createAudioMix } from '../../../src/game/game/audioMix';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { enterFinale, finaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import { Enemy, Health, Position, Run } from '../../../src/sim/world/traits';

describe('volumes', () => {
  const heard = (muted: boolean) => {
    const setVolumes = vi.fn();
    const setVolume = vi.fn();
    applyVolumes(
      { setVolumes } as unknown as AudioEngine,
      () => ({ setVolume }) as unknown as MusicLoopDriver,
      {
        master: 0.5,
        effects: 0.8,
        ambience: 0.6,
        music: 0.4,
        muted,
      },
    );
    return { sound: setVolumes.mock.calls[0]?.[0], music: setVolume.mock.calls[0]?.[0] };
  };

  test('music follows the master volume; mute silences both and keeps the other values', () => {
    expect(heard(false)).toEqual({ sound: { master: 0.5, effects: 0.8, ambience: 0.6 }, music: 0.2 });
    expect(heard(true)).toEqual({ sound: { master: 0, effects: 0.8, ambience: 0.6 }, music: 0 });
  });

  test('works without sound and without music', () => {
    const settings = { master: 1, effects: 1, ambience: 1, music: 1, muted: false };
    expect(() => applyVolumes(null, () => undefined, settings)).not.toThrow();
  });
});

describe('sound mix', () => {
  const FAR = 5000;
  const sim = createSim({ seed: 7, scene: 'hub' });
  afterAll(() => destroySim(sim));
  let rumble = 0;
  let menu = false;
  const mixFor = createAudioMix({ sim, rumble: () => rumble, inMenu: () => menu });

  test('only awake enemies within 14 m count; the rumble alone stops at 0.65', () => {
    for (const x of [1, 5, 13.9, 14.1])
      sim.world.spawn(Enemy({ awake: true }), Position({ x: FAR + x, z: 0 }));
    sim.world.spawn(Enemy({ awake: false }), Position({ x: FAR, z: 0 }));
    expect(mixFor({ x: FAR, z: 0 }).combat).toBeCloseTo(3 / 8);
    rumble = 9;
    expect(mixFor({ x: FAR, z: 0 }).combat).toBeCloseTo(0.65);
  });

  test('meters are shares of one, the room under the hero is marked, an open menu is passed on', () => {
    const run = sim.world.get(Run);
    if (!run) throw new Error('no run');
    sim.world.set(Run, { ...run, compliance: 50, friction: 25 });
    menu = true;
    const at = sim.level.start;
    const mix = mixFor(at);
    expect(mix).toMatchObject({ compliance: 0.5, friction: 0.25, menu: true });
    expect(Object.values(mix.zones)).toEqual([1]);
    expect(Object.values(mixFor({ x: FAR, z: FAR }).zones)).toEqual([]);
  });

  test('the nearest awake, living boss sets the distance; the capstone is marked', () => {
    const at = { x: -FAR, z: 0 };
    const boss = (x: number, awake: boolean, hp: number) =>
      sim.world.spawn(Enemy({ awake, pack: 9999 }), Position({ x: x - FAR, z: 0 }), Health({ hp, max: 10 }));
    boss(5, false, 10);
    boss(8, true, 0);
    expect(mixFor(at).bossDistance).toBe(Infinity);
    boss(25, true, 10);
    expect(mixFor(at)).toMatchObject({ bossDistance: 25, capstoneBoss: false });
    const capstone = boss(20, true, 10);
    (sim as SimInternal).sector2EntityMeta = {
      [Number(capstone)]: { isBoss: true, isCapstone: true },
    } as unknown as SimInternal['sector2EntityMeta'];
    expect(mixFor(at)).toMatchObject({ bossDistance: 20, capstoneBoss: true });
  });

  test('attaches finaleSilence and forces combat to 0 during Silence', () => {
    expect(mixFor({ x: FAR, z: 0 }).finaleSilence).toBeUndefined();

    const fSim = createSim({ seed: 7, scene: 'reference' });
    try {
      enterFinale(fSim, { freeRoam: false, chapterTold: true, sovereignRisen: false });
      let fRumble = 1;
      const fMix = createAudioMix({ sim: fSim, rumble: () => fRumble, inMenu: () => false });
      const rt = finaleRuntime(fSim);
      if (!rt) throw new Error('no finale');
      const hero = fSim.level.start;

      expect(fMix(hero).finaleSilence).toEqual({
        emitterOn: false,
        emitterOff: false,
        waterStill: false,
      });
      expect(fMix(hero).combat).toBeGreaterThan(0);

      rt.finale.phase = 'silence';
      rt.finale.step = 0;
      fRumble = 2;
      expect(fMix(hero).combat).toBe(0);
      expect(fMix(hero).finaleSilence).toEqual({
        emitterOn: true,
        emitterOff: false,
        waterStill: false,
      });

      rt.finale.step = 360;
      expect(fMix(hero).combat).toBe(0);
      expect(fMix(hero).finaleSilence).toEqual({
        emitterOn: false,
        emitterOff: true,
        waterStill: false,
      });

      rt.finale.step = 480;
      expect(fMix(hero).combat).toBe(0);
      expect(fMix(hero).finaleSilence).toEqual({
        emitterOn: false,
        emitterOff: true,
        waterStill: true,
      });

      rt.finale.phase = 'ending';
      rt.finale.defeated = false;
      expect(fMix(hero).finaleSilence).toEqual({
        emitterOn: false,
        emitterOff: true,
        waterStill: true,
      });
    } finally {
      destroySim(fSim);
    }
  });
});

describe('bindUiAudio listener retention until unlocked', () => {
  test('does not abort unlock listeners when unlock() resolves with audio.unlocked still false', async () => {
    const win = new EventTarget();
    vi.stubGlobal('window', win);
    let unlocked = false;
    let attempt = 0;
    const unlock = vi.fn(async () => {
      attempt++;
      if (attempt >= 2) unlocked = true;
    });
    const audio = {
      get unlocked() {
        return unlocked;
      },
      context: { state: 'suspended' },
      unlock,
    } as unknown as AudioEngine;

    const unbind = bindUiAudio(audio, false);
    try {
      // First gesture fails to unlock (e.g. blocked autoplay or paused) -> listener must remain active!
      win.dispatchEvent(new Event('pointerdown'));
      await Promise.resolve();
      await Promise.resolve();
      expect(unlock).toHaveBeenCalledTimes(1);
      expect(unlocked).toBe(false);

      // Second gesture succeeds -> unlocks audio and aborts listeners!
      win.dispatchEvent(new Event('keydown'));
      await Promise.resolve();
      await Promise.resolve();
      expect(unlock).toHaveBeenCalledTimes(2);
      expect(unlocked).toBe(true);

      // Third gesture after unlock -> listeners aborted, unlock not called again.
      win.dispatchEvent(new Event('pointerdown'));
      await Promise.resolve();
      expect(unlock).toHaveBeenCalledTimes(2);
    } finally {
      unbind();
      vi.unstubAllGlobals();
    }
  });
});
