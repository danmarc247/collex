import { describe, expect, test } from 'vitest';
import { mergeBindings } from '../../../src/engine/input';
import { computeReboundKeybinds } from '../../../src/game/hud/settings';

import { loadUiOptionsSync, UI_OPTIONS_STORAGE_KEY } from '../../../src/game/storage';

/** Loads settings as an earlier session left them in localStorage. */
function load(keybinds: Record<string, string[]>) {
  const text = JSON.stringify({ keybinds });
  const layout = loadUiOptionsSync({
    getItem: (k) => (k === UI_OPTIONS_STORAGE_KEY ? text : null),
    setItem: () => {},
  }).bindings;
  const defaults = mergeBindings();
  const changed = Object.entries(layout).filter(
    ([a, b]) => b.join() !== defaults[a as keyof typeof defaults].join(),
  );
  return changed.length ? Object.fromEntries(changed) : undefined;
}

describe('Saved dodge key', () => {
  test('Old dodge key: Shift only stands still, every other chosen key stays', () => {
    const keys = load({ dodge: ['KeyV', 'ShiftLeft'], stim: ['KeyR'] });
    expect(keys).toEqual({ dodge: ['KeyV'], stim: ['KeyR'] });
    expect(mergeBindings(keys).standGround).toEqual(['ShiftLeft']);
  });

  test('Only Shift was saved: dodge goes back to Space', () => {
    expect(load({ dodge: ['ShiftLeft'], stim: ['KeyR'] })).toEqual({ stim: ['KeyR'] });
    expect(load({ dodge: ['ShiftLeft'] })).toBeUndefined();
  });

  test('Only Shift was saved and Space is taken: dodge gets a free key', () => {
    const saved = { dodge: ['ShiftLeft'], stim: ['Space'], interact: ['KeyR'] };
    expect(load(saved)).toEqual({ ...saved, dodge: ['KeyL'] });
  });

  test('Shift chosen again: dodge keeps it after a reload', () => {
    const chosen = computeReboundKeybinds(undefined, 'dodge', 'ShiftLeft') as Record<string, string[]>;
    expect(load(chosen)).toEqual({ dodge: ['ShiftLeft'], standGround: ['Space'] });
  });

  test('a save without a dodge key is untouched', () => {
    expect(load({ stim: ['KeyR'] })).toEqual({ stim: ['KeyR'] });
  });
});
