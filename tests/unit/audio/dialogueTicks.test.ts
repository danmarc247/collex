import { expect, test } from 'vitest';
import { SOUNDS } from '../../../src/engine/audio/sounds';
import { createUiCues } from '../../../src/engine/audio/sounds/uiAndCues';

test('the tone of a word in an overlay text is soft: above the typing ticks, below a menu click', () => {
  const word = SOUNDS.ui_word?.gain ?? 0;
  expect(word).toBeGreaterThan(SOUNDS.ui_typing?.gain ?? 1);
  expect(word).toBeLessThan((SOUNDS.ui_click?.gain ?? 0) / 2);
  expect(createUiCues()('word', 1, new Map())).toBe('ui_word');
});

test('terminal ticks are quieter than hover and do not pile up when the animation catches up', () => {
  const cue = createUiCues();
  const counts = new Map<string, number>();
  expect(SOUNDS.ui_typing?.gain).toBeLessThan(SOUNDS.ui_hover?.gain ?? 0);
  expect(cue('typing', 1, counts)).toBe('ui_typing');
  counts.set('ui_typing', 1);
  expect(cue('typing', 1, counts)).toBeUndefined();
  expect(cue('click', 1, counts)).toBe('ui_click');
  expect(cue('typing', 1.018, counts)).toBe('ui_typing');
  expect(counts.has('ui_typing')).toBe(false);
});
