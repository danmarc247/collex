import type { SimEvent } from '../../sim/events';
import type { FinaleCue } from '../../sim/systems/finale';
import type { StoryContext, StoryDirector, StoryLine } from './index';

/**
 * The ink knot for each moment of the finale. Knots named `bark_` may play in every attempt, all others play
 * once per character. `address` is null: from then on the director starts chapter 16 itself (`due`).
 */
export const FINALE_CUE_KNOTS: Readonly<Record<FinaleCue, string | null>> = {
  address: null,
  sovereign_rises: 'chapter_16_sovereign_rises',
  sovereign_after_death: 'bark_sovereign_after_death',
  sovereign_again: 'bark_sovereign_again',
  sovereign_floor_rings: 'sovereign_floor_rings',
  sovereign_folds_room: 'sovereign_folds_room',
  sovereign_player_hurt: 'bark_sovereign_player_hurt',
  sovereign_player_still: 'bark_sovereign_player_still',
  sovereign_core: 'sovereign_core',
  sovereign_down: 'chapter_16_sovereign_down',
  last_words: 'chapter_16_ensemble_silence',
  last_words_sovereign: 'chapter_16_sovereign_silence',
};

/** Steps between two lines of a finale scene. The HUD shows three lines for six seconds each. */
export const FINALE_LINE_STEPS = 150;

/** Moments that end whatever is still waiting to be said. */
const OVERTAKES: ReadonlySet<FinaleCue> = new Set([
  'sovereign_core',
  'sovereign_down',
  'last_words',
  'last_words_sovereign',
]);

export interface FinalePlayer {
  /** Lines to show now, or null when the finale has nothing to say and the ambient story may speak. */
  update(events: readonly SimEvent[], ctx: StoryContext): StoryLine[] | null;
  /** True in the arena until Tern addresses the player: chapter 16 must not open on arrival. */
  holdsChapter(ctx: StoryContext): boolean;
}

/** Plays the finale's cues. Scenes come one line at a time, as the HUD would drop most of a long one. */
export function createFinalePlayer(director: StoryDirector): FinalePlayer {
  let cues: FinaleCue[] = [];
  let lines: StoryLine[] = [];
  let nextAt = 0;
  let addressed = false;
  return {
    holdsChapter: (ctx) => ctx.zone === 'wet_room_finale' && !addressed,

    update(events, ctx) {
      for (const e of events) {
        if (e.type === 'playerDeath' || e.type === 'level') {
          cues = [];
          lines = [];
          if (e.type === 'level') addressed = false;
        } else if (e.type === 'finale') {
          if (e.cue === 'address') addressed = true;
          if (OVERTAKES.has(e.cue)) {
            cues = [];
            lines = [];
            nextAt = ctx.tick;
          }
          // A moment without a knot must not wait here: its turn would close what the player is reading.
          if (FINALE_CUE_KNOTS[e.cue] !== null) cues.push(e.cue);
        }
      }
      while (cues.length > 0) {
        const open = director.conversation();
        if (open && open.choices.length > 0) break;
        // A conversation that is over may still be on screen: the fight goes on without it.
        if (open) director.choose(0);
        const knot = FINALE_CUE_KNOTS[cues.shift() as FinaleCue];
        if (knot === null) continue;
        const spoken = director.speakKnot(knot, ctx);
        // A choice has its own panel, which shows all of its lines.
        if (director.conversation()) return spoken;
        lines.push(...spoken);
      }
      if (lines.length === 0) return null;
      if (ctx.tick < nextAt) return [];
      nextAt = ctx.tick + FINALE_LINE_STEPS;
      return lines.splice(0, 1);
    },
  };
}
