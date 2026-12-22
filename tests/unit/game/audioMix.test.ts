import { afterAll, describe, expect, test, vi } from 'vitest';
import type { AudioEngine } from '../../../src/engine/audio/api';
import type { MusicLoopDriver } from '../../../src/engine/audio/musicHook';
import { applyVolumes, createAudioMix } from '../../../src/game/game/audioMix';
import { createSim, destroySim } from '../../../src/sim/create';
import { Enemy, Position, Run } from '../../../src/sim/traits';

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
});
