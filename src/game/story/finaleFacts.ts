/** What the gate into the last map needs from the story. Reads the director, changes nothing. */
import type { FinaleFacts } from '../contracts/narrator';
import { FINALE_CUE_KNOTS } from './finaleCues';
import type { StoryDirector } from './index';

/** Knowledge that comes from playing on, on top of what was learned: `passive()` in globals.ink. */
export function knowledgeOf(
  learned: number,
  run: { readonly deaths: number; readonly friction: number; readonly bestDepth: number },
): number {
  const passive = Math.min(25, run.deaths * 2 + Math.floor(run.friction / 4) + run.bestDepth);
  return Math.min(100, learned + passive);
}

export function finaleFacts(director: StoryDirector, variable: (name: string) => number): FinaleFacts {
  const seen = new Set(director.seenChapters());
  return {
    chapter15Told: seen.has(15),
    knowledge: knowledgeOf(variable('knowledge'), {
      deaths: variable('deaths'),
      friction: variable('friction'),
      bestDepth: variable('best_depth'),
    }),
    chapter16Told: seen.has(16),
    pivot:
      director.visitCount('chapter_16.ch16_silence') > 0
        ? 'refuse'
        : director.visitCount('chapter_16.ch16_swing') > 0
          ? 'raise'
          : null,
    sovereignRisen: director.visitCount(FINALE_CUE_KNOTS.sovereign_rises ?? '') > 0,
    endingReached: director.ending() !== '',
  };
}
