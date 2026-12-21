import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { FINALE_CUE_KNOTS, FINALE_LINE_STEPS } from '../../../src/game/story/finaleCues';
import { createNarrator, type NarratorLine, type StoryNarrator } from '../../../src/game/story/narrator';
import type { FinaleCue } from '../../../src/shared/worldVocab';
import { createSim, destroySim } from '../../../src/sim/create';
import type { SimEvent } from '../../../src/sim/events';
import { Clock } from '../../../src/sim/traits';

const json = readFileSync('public/story/collex.json', 'utf8');
const root = (JSON.parse(json.replace(/^\uFEFF/, '')) as { root: unknown[] }).root;
const knots = root[root.length - 1] as Record<string, unknown>;
const cueEvent = (cue: FinaleCue): SimEvent => ({ type: 'finale', cue });
const belongs = (cue: FinaleCue, line: NarratorLine) =>
  JSON.stringify(knots[FINALE_CUE_KNOTS[cue] ?? '']).includes(JSON.stringify(line.line).slice(1, -1));

type Update = (events?: SimEvent[], steps?: number) => NarratorLine[];

/** A hub floor keeps ambient intercoms out of the way, the cues do not depend on the scene. */
function run(fn: (update: Update, narrator: StoryNarrator) => void, saved: string | null = null): void {
  const sim = createSim({ seed: 7, scene: 'hub', depth: 4 });
  try {
    const narrator = createNarrator(json, 7, saved);
    let tick = 1000;
    fn((events = [], steps = 1) => {
      tick += steps;
      sim.world.set(Clock, { tick });
      return [...narrator.update(sim, events)];
    }, narrator);
  } finally {
    destroySim(sim);
  }
}

/** Every line that follows a cue, one bark window at a time. */
const drain = (update: Update, windows = 40): NarratorLine[] =>
  Array.from({ length: windows }, () => update([], FINALE_LINE_STEPS)).flat();

describe('the narrator plays the finale', () => {
  test.each([
    'sovereign_rises',
    'sovereign_after_death',
    'sovereign_again',
    'sovereign_floor_rings',
    'sovereign_folds_room',
    'sovereign_player_hurt',
    'sovereign_player_still',
    'sovereign_core',
    'sovereign_down',
    'last_words',
    'last_words_sovereign',
  ] as const)('%s is answered in the same update', (cue) => {
    run((update) => {
      const lines = update([cueEvent(cue)]);
      expect(lines.length).toBeGreaterThan(0);
      // The last words continue in chapter 16, so only knots that hold their own text are compared.
      if (cue !== 'last_words') expect(belongs(cue, lines[0] as NarratorLine)).toBe(true);
    });
  });

  test('the address belongs to chapter 16, which the director starts itself', () => {
    run((update) => expect(update([cueEvent('address')])).toEqual([]));
  });

  test('a long scene comes one line at a time, complete and in order', () => {
    run((update) => {
      const first = update([cueEvent('sovereign_rises')]);
      expect(first).toHaveLength(1);
      expect(update([], 1)).toEqual([]);
      const rest = drain(update);
      expect(rest.length).toBeGreaterThan(10);
      expect(rest.at(-1)?.line).toMatch(/Shall we\?/);
      expect(new Set(rest.map((l) => l.line)).size).toBe(rest.length);
    });
  });

  test('the defeat replaces what was still waiting to be said, and tells the renewal', () => {
    run((update, narrator) => {
      update([cueEvent('sovereign_rises')]);
      const lines = [...update([cueEvent('sovereign_down')]), ...drain(update)];
      expect(lines.some((l) => belongs('sovereign_rises', l))).toBe(false);
      expect(lines.some((l) => l.card?.startsWith('CHAPTER SEVENTEEN'))).toBe(true);
      expect(narrator.ending?.()).toBe('renewal');
    });
  });

  test('a death silences the scene', () => {
    run((update) => {
      update([cueEvent('sovereign_rises')]);
      update([{ type: 'playerDeath' } as SimEvent]);
      expect(drain(update).some((l) => belongs('sovereign_rises', l))).toBe(false);
    });
  });

  test('last words open the choice even while the entrance is still being told', () => {
    run((update, narrator) => {
      update([cueEvent('sovereign_rises')]);
      expect(narrator.conversation()).toBeNull();
      update([cueEvent('last_words_sovereign')]);
      expect(narrator.conversation()?.choices.length).toBeGreaterThan(0);
    });
  });

  test('reactions may repeat in a new attempt, scenes are told once per character', () => {
    let saved: string | null = null;
    run((update, narrator) => {
      update([cueEvent('sovereign_floor_rings')]);
      drain(update, 3);
      saved = narrator.save();
    });
    run((update) => {
      expect(update([cueEvent('sovereign_floor_rings')])).toEqual([]);
      expect(update([cueEvent('sovereign_after_death')]).length).toBeGreaterThan(0);
    }, saved);
  });
});
