import { describe, expect, test } from 'vitest';
import { replyForKey } from '../../../src/game/hud/conversation';
import { STR } from '../../../src/game/hud/strings';

const choices = [
  { index: 4, text: 'Three.' },
  { index: 7, text: 'Ask again.' },
];

describe('conversation keys', () => {
  test('digits pick the reply at that position, by story index', () => {
    expect(replyForKey(choices, '1')?.index).toBe(4);
    expect(replyForKey(choices, '2')?.index).toBe(7);
  });
  test('digits without a reply, zero and other keys pick nothing', () => {
    expect(replyForKey(choices, '3')).toBeNull();
    expect(replyForKey(choices, '0')).toBeNull();
    expect(replyForKey(choices, 'a')).toBeNull();
    expect(replyForKey([], '1')).toBeNull();
  });
  test('panel strings exist', () => {
    expect(STR.conversation.end.length).toBeGreaterThan(0);
  });
});
