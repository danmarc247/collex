import { expect, test } from 'vitest';
import { SOUNDS } from '../../../src/engine/audio/sounds';
import { createUiCues } from '../../../src/engine/audio/uiCues';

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
