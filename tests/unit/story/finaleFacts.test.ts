import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import type { FinaleFacts } from '../../../src/game/contracts/narrator';
import { knowledgeOf } from '../../../src/game/story/finaleFacts';
import { createNarrator, type StoryNarrator } from '../../../src/game/story/narrator';
import { CHAPTERS } from '../../../src/game/story/table';
import type { FinaleCue } from '../../../src/shared/worldVocab';
import { createSim, destroySim } from '../../../src/sim/create';
import type { SimEvent } from '../../../src/sim/events';
import type { Sim } from '../../../src/sim/sim';
import { Run } from '../../../src/sim/traits';

const json = readFileSync('public/story/collex.json', 'utf8');
const NOTHING: FinaleFacts = {
  chapter15Told: false,
  knowledge: 0,
  chapter16Told: false,
  pivot: null,
  sovereignRisen: false,
  endingReached: false,
};

function run(
  fn: (n: StoryNarrator, update: (cue?: FinaleCue) => void, sim: Sim) => void,
  state: { deaths?: number; friction?: number; bestDepth?: number } = {},
  saved: string | null = null,
): void {
  const sim = createSim({ seed: 7, scene: 'hub', depth: 4 });
  try {
    sim.world.set(Run, { deaths: 0, friction: 0, bestDepth: 0, ...state });
    const n = createNarrator(json, 7, saved);
    fn(
      n,
      (cue) => {
        n.update(sim, cue ? [{ type: 'finale', cue } as SimEvent] : []);
      },
      sim,
    );
  } finally {
    destroySim(sim);
  }
}

describe('what the gate into the last map asks of the story', () => {
  test('a new story has told nothing', () => {
    run((n) => expect(n.finaleFacts()).toEqual(NOTHING));
  });

  test('knowledge counts deaths, friction and depth, up to 25, and never passes 100', () => {
    expect(knowledgeOf(60, { deaths: 3, friction: 19, bestDepth: 4 })).toBe(74);
    expect(knowledgeOf(60, { deaths: 50, friction: 100, bestDepth: 9 })).toBe(85);
    expect(knowledgeOf(90, { deaths: 50, friction: 100, bestDepth: 9 })).toBe(100);
    run(
      (n, update) => {
        update();
        expect(n.finaleFacts().knowledge).toBe(14);
      },
      { deaths: 3, friction: 19, bestDepth: 4 },
    );
  });

  test('the Sovereign and the ending are remembered, also after loading', () => {
    let saved: string | null = null;
    run((n, update) => {
      update('sovereign_rises');
      expect(n.finaleFacts()).toMatchObject({ sovereignRisen: true, endingReached: false });
      n.choose?.(0);
      update('sovereign_down');
      expect(n.ending?.()).toBe('renewal');
      expect(n.finaleFacts().endingReached).toBe(true);
      saved = n.save();
    });
    run(
      (n) => expect(n.finaleFacts()).toMatchObject({ sovereignRisen: true, endingReached: true }),
      {},
      saved,
    );
  });

  test('chapters 15 and 16 count as told once they have played', () => {
    const knotOf = (n: number) => CHAPTERS.find((c) => c.n === n)?.knot ?? '';
    run((n, _update, sim) => {
      n.speakKnot(sim, knotOf(15));
      expect(n.finaleFacts()).toMatchObject({ chapter15Told: true, chapter16Told: false });
    });
    run((n, _update, sim) => {
      n.speakKnot(sim, knotOf(16));
      expect(n.finaleFacts()).toMatchObject({ chapter16Told: true, endingReached: false });
    });
  });
});
