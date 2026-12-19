import type { StationKind } from '../../sim/level/schema';
import type { Sim } from '../../sim/sim';
import { Clock, Run } from '../../sim/traits';
import type { Narrator } from '../modules';
import { createStoryDirector, type StoryContext, type StoryLine } from './index';
import { setStoryProbe } from './probe';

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
  setStoryProbe({ visitCount: (path) => director.visitCount(path) });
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
  const out = (lines: StoryLine[]) => {
    if (lines.length > 0) dirty = true;
    return lines.map((l) => ({ speaker: l.speaker, line: l.line }));
  };
  return {
    update(sim, events) {
      const ctx = context(sim);
      if (!ctx) return [];
      return out([...director.onEvents(events, ctx), ...director.due(ctx)]);
    },
    greet(sim: Sim, station: StationKind) {
      const ctx = context(sim);
      return ctx ? out(director.greet(station, ctx)) : [];
    },
    conversation() {
      const c = director.conversation();
      if (!c) return null;
      return {
        lines: c.lines.map((l) => ({ speaker: l.speaker, line: l.line })),
        choices: c.choices.map((ch) => ({ index: ch.index, text: ch.text })),
      };
    },
    choose(index: number) {
      director.choose(index);
      dirty = true;
    },
    ending: () => director.ending(),
    collapse: () => out(director.collapse()),
    decay: () => Math.min(1, Math.max(0, director.progress())) * STORY_DECAY,
    save() {
      if (!dirty) return null;
      dirty = false;
      return director.save();
    },
  };
}
