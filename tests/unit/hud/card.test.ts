import { describe, expect, test } from 'vitest';
import { createHudStore } from '../../../src/game/hud';
import { parseCard } from '../../../src/game/hud/card';

describe('chapter title card text', () => {
  test('Card text splits into chapter label and title', () => {
    expect(parseCard('CHAPTER NINE: FOUR OH FOUR', 'Week Zero.')).toEqual({
      label: 'CHAPTER NINE',
      title: 'FOUR OH FOUR',
      note: 'Week Zero.',
    });
  });
  test('Only the first colon splits; no colon gives a title without label', () => {
    expect(parseCard('CHAPTER TWO: A: B').title).toBe('A: B');
    expect(parseCard('PROLOGUE')).toEqual({ label: '', title: 'PROLOGUE', note: '' });
  });
  test('The initial HUD state has no card and no echo', () => {
    const s = createHudStore().getState();
    expect(s.card).toBeNull();
    expect(s.echo).toBeNull();
  });
});
