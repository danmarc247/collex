import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { createStoryDirector, type StoryContext } from '../../../src/game/story';
import { FINALE_CUE_KNOTS } from '../../../src/game/story/finaleCues';
import { FINALE_CUES, finaleStart } from '../../../src/sim/systems/finale';

const json = readFileSync('public/story/collex.json', 'utf8');
const CTX: StoryContext = {
  scene: 'hub',
  depth: 0,
  sectorsCleared: 5,
  deaths: 0,
  friction: 40,
  compliance: 30,
  kills: 200,
  bestDepth: 0,
  level: 30,
  tick: 1000,
} as StoryContext;

describe('finale cues', () => {
  test('every moment has lines in the story', () => {
    for (const cue of FINALE_CUES) {
      const knot = FINALE_CUE_KNOTS[cue];
      if (knot === null) continue;
      expect(createStoryDirector(json, 21).speakKnot(knot, CTX).length, cue).toBeGreaterThan(0);
    }
  });

  test('the last words open a choice, from the Ensemble and from the Sovereign phase', () => {
    for (const cue of ['last_words', 'last_words_sovereign'] as const) {
      const d = createStoryDirector(json, 21);
      d.speakKnot(FINALE_CUE_KNOTS[cue] ?? '', CTX);
      expect(d.conversation()?.choices.length, cue).toBeGreaterThan(0);
    }
  });

  test('Retry after a death: a reloaded story still knows that the Sovereign has risen', () => {
    const start = (d: ReturnType<typeof createStoryDirector>) =>
      finaleStart({
        freeRoam: false,
        chapterTold: d.visitCount('chapter_16') > 0,
        sovereignRisen: d.visitCount('chapter_16_sovereign_rises') > 0,
      });
    const d = createStoryDirector(json, 21);
    expect(start(d)).toBe('approach');
    d.speakKnot('chapter_16_sovereign_rises', CTX);
    const later = createStoryDirector(json, 21);
    later.load(d.save());
    expect(start(later)).toBe('sovereign');
  });
});
