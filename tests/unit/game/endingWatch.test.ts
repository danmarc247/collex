import { describe, expect, test } from 'vitest';
import { createCollapseTrigger, createEndingWatch } from '../../../src/game/endingWatch';

const story = (ending: string) => ({ ending: () => ending });

describe('the Collapse starts once per reached refusal', () => {
  test.each(['quiet', 'courtesy', 'audit'])(
    '%s: reported in the frame it is reached, then never again',
    (kind) => {
      const reached = createEndingWatch();
      expect(reached(story(''))).toBe(false);
      expect(reached(story(''))).toBe(false);
      expect(reached(story(kind))).toBe(true);
      for (let i = 0; i < 5; i++) expect(reached(story(kind))).toBe(false);
    },
  );

  test.each(['quiet', 'courtesy', 'audit'])('%s: a character loaded after it is not sent back', (kind) => {
    const reached = createEndingWatch();
    for (let i = 0; i < 5; i++) expect(reached(story(kind))).toBe(false);
  });

  test('a story that loads after the first frames is still not a reached ending', () => {
    const reached = createEndingWatch();
    expect(reached(null)).toBe(false);
    expect(reached(undefined)).toBe(false);
    expect(reached(story('quiet'))).toBe(false);
  });

  test('renewal never starts it', () => {
    const reached = createEndingWatch();
    reached(story(''));
    expect(reached(story('renewal'))).toBe(false);
  });
});

describe('the Collapse waits for the closing conversation', () => {
  const at = (ending: string, open: boolean) => ({
    ending: () => ending,
    conversation: () => (open ? {} : null),
  });

  test('reached when the ending is chosen, start when the conversation is closed, each once', () => {
    const trigger = createCollapseTrigger();
    expect(trigger(at('', true))).toBeNull();
    expect(trigger(at('quiet', true))).toBe('reached');
    expect(trigger(at('quiet', true))).toBeNull();
    expect(trigger(at('quiet', false))).toBe('start');
    expect(trigger(at('quiet', false))).toBeNull();
  });

  test('a loaded refusal never starts it, not even when an old conversation is closed', () => {
    const trigger = createCollapseTrigger();
    expect(trigger(at('quiet', true))).toBeNull();
    expect(trigger(at('quiet', false))).toBeNull();
  });
});
