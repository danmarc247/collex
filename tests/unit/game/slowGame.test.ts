import { expect, test, vi } from 'vitest';
import { createSlowGame, lowerTier } from '../../../src/game/game/slowGame';

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}
type Game = ReturnType<typeof createSlowGame>;
const play = (game: Game, seconds: number, ms = 100) => {
  for (let t = 0; t < seconds * 1000; t += ms) game.frame(ms, true);
};

test('ten slow seconds offer the lower tier once per session, also after a reload', () => {
  const tab = storage();
  const setState = vi.fn();
  const make = () => createSlowGame({ store: { setState }, tier: 'high', storage: tab });
  const game = make();
  play(game, 9);
  expect(setState).not.toHaveBeenCalled();
  play(game, 60);
  expect(setState.mock.calls).toEqual([[{ slowGame: { lower: 'low' } }]]);
  play(make(), 60);
  expect(setState).toHaveBeenCalledOnce();
});

test('loading, hidden tabs and menus do not count', () => {
  const setState = vi.fn();
  const game = createSlowGame({ store: { setState }, tier: 'mid', storage: storage() });
  for (let i = 0; i < 10; i++) {
    play(game, 6);
    for (let n = 0; n < 200; n++) game.frame(100, false);
  }
  expect(setState).not.toHaveBeenCalled();
});

test('the lower tier is low, then minimal, and then there is none', () => {
  expect((['ultra', 'high', 'mid', 'low', 'minimal'] as const).map(lowerTier)).toEqual([
    'low',
    'low',
    'low',
    'minimal',
    null,
  ]);
});

test('the review jump shows it with the first played frame, and leaves the session alone', () => {
  const tab = storage();
  const setState = vi.fn();
  const game = createSlowGame({ store: { setState }, tier: 'ultra', review: 'slow-notice', storage: tab });
  game.frame(16, false);
  expect(setState).not.toHaveBeenCalled();
  game.frame(16, true);
  game.frame(16, true);
  expect(setState).toHaveBeenCalledOnce();
  expect(tab.getItem('collex:slow-notice')).toBeNull();
});

test('blocked storage still asks once', () => {
  const blocked = () => {
    throw new Error('blocked');
  };
  const setState = vi.fn();
  const game = createSlowGame({
    store: { setState },
    tier: 'low',
    storage: { getItem: blocked, setItem: blocked },
  });
  play(game, 60);
  expect(setState.mock.calls).toEqual([[{ slowGame: { lower: 'minimal' } }]]);
});

test('a REVIEW jump touches no storage', () => {
  const tab = { getItem: vi.fn(() => null), setItem: vi.fn() };
  const setState = vi.fn();
  play(createSlowGame({ store: { setState }, tier: 'high', review: 'talk', storage: tab }), 20);
  expect(setState).toHaveBeenCalledOnce();
  expect(tab.getItem).not.toHaveBeenCalled();
  expect(tab.setItem).not.toHaveBeenCalled();
});
