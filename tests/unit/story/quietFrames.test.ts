/** Frames in which nothing changed must not run ink: an answer costs up to half a millisecond. */
import { Story } from 'inkjs';
import { afterEach, expect, test, vi } from 'vitest';
import { compileStory } from '../../../scripts/story-build.mjs';
import { createStoryDirector, type StoryContext } from '../../../src/game/story';

const json = compileStory().json;
const ctx = (o: Partial<StoryContext>): StoryContext => ({
  scene: 'hub',
  depth: 0,
  tick: 1000,
  compliance: 10,
  friction: 0,
  deaths: 0,
  sectorsCleared: 0,
  kills: 0,
  ...o,
});
afterEach(() => vi.restoreAllMocks());

function asked() {
  const spy = vi.spyOn(Story.prototype, 'EvaluateFunction');
  const story = createStoryDirector(json, 7);
  const frame = (o: Partial<StoryContext>) => {
    spy.mockClear();
    const c = ctx(o);
    const lines = [...story.onEvents([], c), ...story.due(c)];
    return { lines, progress: story.progress(), calls: spy.mock.calls.length };
  };
  return { story, frame };
}

test('ink is asked once, and again only when a number it reads has changed', () => {
  const { frame } = asked();
  expect(frame({ tick: 1000 }).calls).toBeGreaterThan(0);
  for (let tick = 1001; tick < 1100; tick++) expect(frame({ tick }).calls).toBe(0);
  expect(frame({ tick: 1100, friction: 8 }).calls).toBeGreaterThan(0);
  expect(frame({ tick: 1101, friction: 8 }).calls).toBe(0);
});

test('a chapter still starts in the frame that makes it due, also when only time held it back', () => {
  const { frame } = asked();
  frame({ tick: 1000 });
  const first = frame({ tick: 1001, scene: 'tenement' });
  expect(first.lines[0]?.card).toBeDefined();
  // Chapter 3 is unlocked at once, but waits for the gap between two chapters.
  const wait = (tick: number) => frame({ tick, scene: 'tenement', kills: 40 }).lines.some((l) => l.card);
  expect(wait(1002)).toBe(false);
  expect(wait(1001 + 1199)).toBe(false);
  expect(wait(1001 + 1200)).toBe(true);
});

test('what ink itself changes is noticed: trades, talks and a loaded story', () => {
  const { story, frame } = asked();
  const before = frame({ tick: 1000, sectorsCleared: 1 }).progress;
  const empty = story.save();
  story.greet('merchant', ctx({ tick: 1001, sectorsCleared: 1 }));
  const told = frame({ tick: 1002, sectorsCleared: 1 }).progress;
  expect(told).toBeGreaterThan(before);
  story.load(empty);
  expect(frame({ tick: 1003, sectorsCleared: 1 }).progress).toBe(before);
});
