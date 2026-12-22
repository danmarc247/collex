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

/** Steps between two lines during the fight, where the HUD shows one box at a time. */
export const FINALE_LINE_STEPS = 240;
/** The same at the open core, where nobody attacks: all of its lines fit into its five seconds. */
export const FINALE_CORE_LINE_STEPS = 60;

/** A line said less than this ago could not be read yet, and a talk that opens then tells it again first. */
const READ_STEPS = 210;

/** Long scenes. They open as a talk, which the player closes; until then nobody attacks (`finaleSays`). */
const TALKS: ReadonlySet<FinaleCue> = new Set(['sovereign_rises', 'sovereign_down']);

type Talk = NonNullable<ReturnType<StoryDirector['conversation']>>;

export interface FinalePlayer {
  /** Lines to show now, or null when the finale has nothing to say and the ambient story may speak. */
  update(events: readonly SimEvent[], ctx: StoryContext): StoryLine[] | null;
  /** True in the arena until Tern addresses the player: chapter 16 must not open on arrival. */
  holdsChapter(ctx: StoryContext): boolean;
  /** The talk on screen: a scene of the finale, or the director's with the lines it cut short before it. */
  conversation(): Talk | null;
  /** Closes a scene of the finale. False when the open talk is the director's. */
  close(): boolean;
}

/** Plays the finale's cues: long scenes as a talk, everything said during the fight one line at a time. */
export function createFinalePlayer(director: StoryDirector): FinalePlayer {
  let cues: FinaleCue[] = [];
  let lines: StoryLine[] = [];
  let scene: Talk | null = null;
  /** What was still waiting when the director's talk opened. It is told first. */
  let lead: StoryLine[] = [];
  let said: { readonly line: StoryLine; readonly tick: number }[] = [];
  let nextAt = 0;
  let pace = FINALE_LINE_STEPS;
  let addressed = false;

  const reset = () => {
    cues = [];
    lines = [];
    scene = null;
    lead = [];
    said = [];
    pace = FINALE_LINE_STEPS;
  };

  /** What the player has not read when a talk opens at `tick`. */
  const unread = (tick: number): StoryLine[] => {
    const all = [...said.filter((s) => tick - s.tick < READ_STEPS).map((s) => s.line), ...lines];
    said = [];
    lines = [];
    return all;
  };

  return {
    holdsChapter: (ctx) => ctx.zone === 'wet_room_finale' && !addressed,

    conversation() {
      if (scene) return scene;
      const open = director.conversation();
      return open && lead.length > 0 ? { ...open, lines: [...lead, ...open.lines] } : open;
    },

    close() {
      lead = [];
      if (!scene) return false;
      scene = null;
      return true;
    },

    update(events, ctx) {
      for (const e of events) {
        if (e.type === 'playerDeath' || e.type === 'level') {
          reset();
          if (e.type === 'level') addressed = false;
        } else if (e.type === 'finale') {
          if (e.cue === 'address') addressed = true;
          // A moment without a knot must not wait here: its turn would close what the player is reading.
          if (FINALE_CUE_KNOTS[e.cue] !== null) cues.push(e.cue);
        }
      }
      while (cues.length > 0 && !scene) {
        const open = director.conversation();
        if (open && open.choices.length > 0) break;
        // A conversation that is over may still be on screen: the fight goes on without it.
        if (open) director.choose(0);
        const cue = cues.shift() as FinaleCue;
        const knot = FINALE_CUE_KNOTS[cue];
        if (knot === null) continue;
        const spoken = director.speakKnot(knot, ctx);
        // A choice has its own panel, which shows all of its lines.
        if (director.conversation()) {
          lead = unread(ctx.tick);
          return spoken;
        }
        if (TALKS.has(cue) && spoken.length > 0) {
          scene = { lines: [...unread(ctx.tick), ...spoken], choices: [] };
          return spoken;
        }
        if (cue === 'sovereign_core') {
          pace = FINALE_CORE_LINE_STEPS;
          nextAt = ctx.tick;
        }
        lines.push(...spoken);
      }
      if (scene) {
        director.active(ctx.tick);
        return [];
      }
      if (lines.length === 0) return null;
      if (ctx.tick < nextAt) return [];
      nextAt = ctx.tick + pace;
      const now = lines.splice(0, 1);
      said = [...said, ...now.map((line) => ({ line, tick: ctx.tick }))].slice(-4);
      return now;
    },
  };
}
