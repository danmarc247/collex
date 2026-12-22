import { describe, expect, test } from 'vitest';
import { mergeSettings } from '../../../src/game/game/intents/settings';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';

describe('changing settings', () => {
  test('one scale moves the other, the HUD only between 0.85 and 1.25', () => {
    expect(mergeSettings(DEFAULT_SETTINGS, { hudScale: 1.4 })).toMatchObject({
      hudScale: 1.4,
      textScale: 1.4,
    });
    expect(mergeSettings(DEFAULT_SETTINGS, { textScale: 1.1 })).toMatchObject({
      hudScale: 1.1,
      textScale: 1.1,
    });
    expect(mergeSettings(DEFAULT_SETTINGS, { textScale: 2 })).toMatchObject({ hudScale: 1.25, textScale: 2 });
    expect(mergeSettings(DEFAULT_SETTINGS, { textScale: 0.5 })).toMatchObject({
      hudScale: 0.85,
      textScale: 0.5,
    });
  });

  test('both given: both are taken as they are; anything else leaves the scales alone', () => {
    const both = { hudScale: 0.9, textScale: 1.6 };
    expect(mergeSettings(DEFAULT_SETTINGS, both)).toMatchObject(both);
    expect(mergeSettings(DEFAULT_SETTINGS, { muted: true })).toEqual({ ...DEFAULT_SETTINGS, muted: true });
  });
});

test('keyboard and pad edits take effect independently and reset without stale overrides', () => {
  const first = mergeSettings(DEFAULT_SETTINGS, { keybinds: { stim: ['KeyV'] } });
  expect(first.bindings.stim).toEqual(['KeyV']);
  const next = mergeSettings(first, { padBindings: { ...first.padBindings, interact: [0] } });
  expect(next.padBindings.attack).toEqual([7]);
  expect(next.padBindings.interact).toEqual([0]);
  expect(next.bindings.stim).toEqual(['KeyV']);
  const reset = mergeSettings(next, { keybinds: undefined });
  expect(reset.bindings.stim).toEqual(['KeyQ']);
  expect(reset.padBindings.interact).toEqual([0]);
  expect(DEFAULT_SETTINGS.padBindings.attack).toEqual([0, 7]);
});
