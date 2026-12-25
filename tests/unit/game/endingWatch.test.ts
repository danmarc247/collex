import { describe, expect, test } from 'vitest';
import { createCollapseTrigger, createEndingWatch } from '../../../src/game/game/endingWatch';

const story = (ending: string) => ({ ending: () => ending });

describe('the Collapse starts once per reached refusal', () => {
  test.each(['quiet', 'courtesy', 'audit'])(
    '%s: reported in the frame it is reached, then never again',
    (kind) => {
      const reached = createEndingWatch();
      expect(reached(story(''))).toBeNull();
      expect(reached(story(''))).toBeNull();
      expect(reached(story(kind))).toBe(kind);
      for (let i = 0; i < 5; i++) expect(reached(story(kind))).toBeNull();
    },
  );

  test.each(['quiet', 'courtesy', 'audit'])('%s: a character loaded after it is not sent back', (kind) => {
    const reached = createEndingWatch();
    for (let i = 0; i < 5; i++) expect(reached(story(kind))).toBeNull();
  });

  test('a story that loads after the first frames is still not a reached ending', () => {
    const reached = createEndingWatch();
    expect(reached(null)).toBeNull();
    expect(reached(undefined)).toBeNull();
    expect(reached(story('quiet'))).toBeNull();
  });

  test('renewal is reached and saved like the others, but never starts it', () => {
    const trigger = createCollapseTrigger();
    trigger({ ...story(''), conversation: () => null });
    expect(trigger({ ...story('renewal'), conversation: () => null })).toBe('reached');
    expect(trigger({ ...story('renewal'), conversation: () => null })).toBeNull();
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
