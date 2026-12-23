import { expect, test } from 'vitest';
import { EVENT_SOUNDS, SOUNDS } from '../../../src/engine/audio/sounds';
import { renderSound } from '../../../src/engine/audio/synth';

const steps = Object.entries(EVENT_SOUNDS)
  .filter(([key]) => /^step(:|$)/.test(key))
  .flatMap(([, ids]) => ids);

test.each([...new Set(steps)])(
  '%s is shaped noise without a tone, and starts and ends without a click',
  (id) => {
    const def = SOUNDS[id];
    if (!def) throw new Error(`no sound ${id}`);
    for (const layer of def.layers) expect(layer).not.toHaveProperty('zzfx');
    const wave = renderSound(def, 44100, 7);
    const peak = wave.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
    expect(peak).toBeGreaterThan(0);
    expect(Math.abs(wave[0] ?? 1)).toBeLessThan(peak * 0.05);
    expect(Math.abs(wave.at(-1) ?? 1)).toBeLessThan(peak * 0.05);
  },
);
