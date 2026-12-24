/** The ambience ducks under a menu (openspec/specs/audio-ducking). */
import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { AudioMix, ListenerState } from '../../src/engine/audio/api';
import type { AudioEngineCore } from '../../src/engine/audio/engine';
import { createAudioEngine } from '../../src/engine/audio/index';

const mix = (menu: boolean): AudioMix => ({
  zones: { street: 1 },
  combat: 0,
  compliance: 0,
  friction: 0,
  menu,
});
const listener = (tick: number): ListenerState => ({ x: 0, z: 0, azimuth: 0, tick });

// Scenario: Open and close
// Scenario: Volume change while ducked
test('the ambience moves to 0.6 of its level under a menu, and a slider moved there takes effect at once', async () => {
  // A real user gesture, as the browser asks for before it lets audio start.
  await userEvent.click(document.body);
  const audio = (await createAudioEngine()) as AudioEngineCore;
  await audio.unlock();
  audio.setScene('tenement', 1, []);
  audio.setVolumes({ master: 1, effects: 1, ambience: 1 });
  const targets = vi.spyOn(AudioParam.prototype, 'setTargetAtTime');
  const jumps = vi.spyOn(AudioParam.prototype, 'value', 'set');
  try {
    // Dry, reverb send and delay send of the ambience, each reached with a time constant of 0.3 s.
    const moved = (level: number) =>
      targets.mock.calls.filter(([v, , tau]) => Math.abs(v - level) < 1e-6 && tau === 0.3);
    audio.update(listener(1), mix(true), 1 / 60);
    expect(moved(0.132)).toHaveLength(3);

    jumps.mockClear();
    audio.setVolumes({ master: 1, effects: 1, ambience: 0.5 });
    expect(jumps.mock.calls.filter(([v]) => Math.abs(v - 0.066) < 1e-6)).toHaveLength(3);

    audio.setVolumes({ master: 1, effects: 1, ambience: 1 });
    targets.mockClear();
    audio.update(listener(2), mix(false), 1 / 60);
    expect(moved(0.22)).toHaveLength(3);
  } finally {
    targets.mockRestore();
    jumps.mockRestore();
    audio.dispose();
  }
});
