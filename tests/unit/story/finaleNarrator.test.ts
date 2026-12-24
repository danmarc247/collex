import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { FINALE_CUE_KNOTS, FINALE_LINE_STEPS } from '../../../src/game/story/finaleCues';
import { createNarrator, type NarratorLine, type StoryNarrator } from '../../../src/game/story/narrator';
import type { FinaleCue } from '../../../src/shared/worldVocab';
import { createSim, destroySim } from '../../../src/sim/create';
import { FINALE } from '../../../src/sim/systems/finaleTuning';
import type { SimEvent } from '../../../src/sim/world/events';
import { Clock } from '../../../src/sim/world/traits';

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

  const told = (narrator: StoryNarrator) => (narrator.conversation()?.lines ?? []).map((l) => l.line);

  test.each(['sovereign_rises', 'sovereign_down'] as const)(
    '%s opens as a talk, complete, until it is closed',
    (cue) => {
      run((update, narrator) => {
        update([cueEvent(cue)]);
        expect(told(narrator).length).toBeGreaterThan(10);
        expect(narrator.conversation()?.choices).toEqual([]);
        expect(drain(update)).toEqual([]);
        expect(told(narrator).length).toBeGreaterThan(10);
        narrator.choose(0);
        expect(narrator.conversation()).toBeNull();
        if (cue === 'sovereign_down') expect(narrator.ending?.()).toBe('renewal');
      });
    },
  );

  test('during the fight lines come one at a time', () => {
    run((update) => {
      expect(update([cueEvent('sovereign_floor_rings'), cueEvent('sovereign_folds_room')])).toHaveLength(1);
      expect(update([], FINALE_LINE_STEPS - 1)).toEqual([]);
      expect(update([], 1)).toHaveLength(1);
    });
  });

  test('all lines of the core fit into its five seconds', () => {
    run((update) => {
      const lines = update([cueEvent('sovereign_core')]);
      for (let i = 0; i < FINALE.coreSteps; i++) lines.push(...update());
      expect(lines).toHaveLength(4);
    });
  });

  test.each(['sovereign_down', 'last_words_sovereign'] as const)(
    'Nothing is lost: %s first tells what was still waiting',
    (cue) => {
      run((update, narrator) => {
        const said = update([cueEvent('sovereign_core')]).map((l) => l.line);
        update([cueEvent(cue)]);
        const talk = told(narrator);
        expect(said).toHaveLength(1);
        // The line on the screen could not be read yet; the panel tells it again, in its place.
        expect(talk[0]).toBe(said[0]);
        expect(talk[1]).toMatch(/nothing else prepared/);
        expect(talk[3]).toMatch(/Was it enough/);
        expect(belongs(cue, { speaker: '', line: talk[4] ?? '' })).toBe(true);
        expect(new Set(talk).size).toBe(talk.length);
      });
    },
  );

  test('a death silences the scene', () => {
    run((update, narrator) => {
      update([cueEvent('sovereign_rises')]);
      update([{ type: 'playerDeath' } as SimEvent]);
      expect(narrator.conversation()).toBeNull();
      expect(drain(update).some((l) => belongs('sovereign_rises', l))).toBe(false);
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
