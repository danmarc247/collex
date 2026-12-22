import { expect, test } from 'vitest';
import { paintDuration } from '../../../src/game/game/paintDecay';
import { loadUiOptionsSync, SettingsSchema, storeUiOptionsSync } from '../../../src/game/storage';

test('legacy settings keep permanent paint and all three choices survive storage', () => {
  let data = '{"subtitles":false}';
  const storage = {
    getItem: () => data,
    setItem: (_: string, s: string) => {
      data = s;
    },
  };
  expect(SettingsSchema.parse(JSON.parse(data)).paintDecay).toBe('off');
  const settings = loadUiOptionsSync(storage);
  expect(settings.paintDecay).toBe('off');
  for (const paintDecay of ['fast', 'slow', 'off'] as const) {
    storeUiOptionsSync({ ...settings, paintDecay }, storage);
    expect(loadUiOptionsSync(storage)).toMatchObject({ paintDecay, subtitles: false });
  }
});
test('only test mode accepts the boot query and invalid durations fall back to the profile', () => {
  expect(paintDuration('off', false, '?paintDecay=fast')).toBe(0);
  expect(paintDuration('slow', true, '?paintDecay=unknown')).toBe(18000);
  expect(paintDuration('fast', true, '?paintDecay=off')).toBe(0);
  expect(paintDuration('off', true, '?paintDecay=slow')).toBe(18000);
  expect(paintDuration('off', true, '?paintDecay=fast')).toBe(3600);
});
