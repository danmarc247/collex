import { expect, test, vi } from 'vitest';
import { SOUNDS } from '../../../src/engine/audio/sounds';
import { levels, renderSound } from '../../../src/engine/audio/synth';

test('one shots render at finite levels with a silent tail', async () => {
  vi.stubGlobal('AudioContext', class {});
  try {
    const { ZZFX } = await import('zzfx');

    for (const [id, def] of Object.entries(SOUNDS)) {
      const samples = renderSound(def, 44100, 99, (...params) => ZZFX.buildSamples(...params));
      const { peak, rms } = levels(samples);
      expect.soft(Math.abs(samples[0] ?? 0), id).toBeLessThanOrEqual(0.05);
      expect.soft(peak, id).toBeLessThanOrEqual(1);
      expect.soft(rms, id).toBeGreaterThan(0);
      expect.soft(samples.at(-1), id).toBeCloseTo(0, 6);
    }
  } finally {
    vi.unstubAllGlobals();
  }
}, 30000);
