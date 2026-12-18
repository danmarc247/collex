import type { StationKind } from '../../sim/level/schema';
import type { Sim } from '../../sim/sim';
import { Clock, Run } from '../../sim/traits';
import type { Narrator, NarratorConversation } from '../modules';
import { createStoryDirector, type StoryContext, type StoryLine } from './index';

/** Chapter whose telling opens Hangar-00 at the gate (chapter 15 is told at the gate). */
export const FINALE_GATE_CHAPTER = 15;

/** Share of interface decay that the story can add on its own when fully told. */
export const STORY_DECAY = 0.4;

/**
 * Adapts the story director to the game loop: builds its context from the simulation,
 * forwards events, and returns the lines to show. Reads the simulation, never writes to it.
 */
export function createNarrator(storyJson: string | object, seed: number, saved: string | null): Narrator {
  const director = createStoryDirector(storyJson, seed);
  if (saved) {
    try {
      director.load(saved);
    } catch {
      // A story save from an older build: start the telling again.
    }
  }
  let dirty = false;
  const context = (sim: Sim): StoryContext | null => {
    const run = sim.world.get(Run);
    const clock = sim.world.get(Clock);
    if (!run || !clock) return null;
    return {
      scene: run.scene,
      depth: run.depth,
      tick: clock.tick,
      compliance: run.compliance,
      friction: run.friction,
      deaths: run.deaths,
      sectorsCleared: run.sectorsCleared,
      bestDepth: run.bestDepth,
      kills: run.kills,
    };
  };
  // The same object while the director's conversation is unchanged, so the HUD can compare by reference.
  let shown: { lines: unknown; choices: unknown; view: NarratorConversation } | null = null;
  const conversation = (): NarratorConversation | null => {
    const c = director.conversation();
    if (!c) {
      shown = null;
      return null;
    }
    if (!shown || shown.lines !== c.lines || shown.choices !== c.choices) {
      shown = {
        lines: c.lines,
        choices: c.choices,
        view: {
          lines: c.lines.map((l) => ({ speaker: l.speaker, line: l.line })),
          choices: c.choices.map((x) => ({ index: x.index, text: x.text })),
        },
      };
    }
    return shown.view;
  };
  const out = (lines: StoryLine[]) => {
    if (lines.length > 0) dirty = true;
    return lines.map((l) => ({ speaker: l.speaker, line: l.line }));
  };
  return {
    update(sim, events) {
      const ctx = context(sim);
      if (!ctx) return [];
      const barks = director.onEvents(events, ctx);
      const due = director.due(ctx);
      // A chapter that opened a conversation is told by the conversation panel, not as barks.
      if (director.conversation()) dirty = true;
      return out(director.conversation() ? barks : [...barks, ...due]);
    },
    greet(sim: Sim, station: StationKind) {
      const ctx = context(sim);
      if (!ctx) return [];
      const lines = director.greet(station, ctx);
      // A talk chapter opens the conversation panel; the panel shows its lines.
      if (director.conversation()) {
        dirty = true;
        return [];
      }
      return out(lines);
    },
    conversation,
    choose(index) {
      director.choose(index);
      dirty = true;
    },
    decay: () => Math.min(1, Math.max(0, director.progress())) * STORY_DECAY,
    finaleOpen: () => director.seenChapters().includes(FINALE_GATE_CHAPTER),
    save() {
      if (!dirty) return null;
      dirty = false;
      return director.save();
    },
  };
}
