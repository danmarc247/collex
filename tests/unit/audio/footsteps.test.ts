import { expect, test } from 'vitest';
import { EVENT_SOUNDS, pitchFor, SOUNDS } from '../../../src/engine/audio/sounds';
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

test('the right foot always sounds higher than the left, whatever the random share', () => {
  const at = { type: 'step', x: 0, z: 0, surface: 1, wet: false } as const;
  const left = pitchFor({ ...at, foot: 'l' });
  const right = pitchFor({ ...at, foot: 'r' });
  for (const id of new Set(steps)) {
    const spread = SOUNDS[id]?.pitchVar ?? 1;
    expect(left + spread, id).toBeLessThan(right - spread);
  }
  expect(right - left).toBeLessThan(0.15);
  expect(pitchFor({ type: 'dodge', x: 0, z: 0, angle: 0 })).toBe(1);
});
