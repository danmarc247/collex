/**
 * Joins the finale's conversation to its simulation: tells the simulation what the story said, and the
 * interface what refusing costs. It compares the state of both on every frame instead of listening for
 * clicks, so nothing is lost when a frame has no simulation step.
 */
import type { Command } from '../../sim/actions';
import type { Sim } from '../../sim/sim';
import { finaleLastWordsOpen, finaleNotice, type RefusalEnding } from '../../sim/systems/finale';
import { type FinaleSay, finaleRuntime } from '../../sim/systems/finaleRuntime';
import { isPostFinaleFreeroam } from '../../sim/systems/flowState';
import type { Narrator } from '../contracts/narrator';
import type { StoryConversation } from '../hud/state';
import { REFUSAL_NOTICE, refusalHint } from './finaleText';

export type FinaleStory = Pick<Narrator, 'conversation' | 'ending' | 'finaleFacts'>;

const REFUSALS: readonly string[] = ['quiet', 'courtesy', 'audit'] satisfies RefusalEnding[];

/** What the simulation has to hear now, or null. */
export function finaleSays(sim: Sim, story: FinaleStory | null | undefined): FinaleSay | null {
  const rt = finaleRuntime(sim);
  const f = rt?.finale;
  if (!f || !story) return null;
  const talk = story.conversation?.() ?? null;
  const facts = story.finaleFacts?.();
  const pivot = facts?.pivot ?? null;
  // Chapter 16 opens with the next update of the story, which can be several steps away.
  if (f.phase === 'address' && !talk && facts?.chapter15Told && !facts.chapter16Told) return null;
  if (f.phase === 'address') return !talk || talk.choices.length > 0 || pivot ? 'address_done' : null;
  if (f.phase === 'pivot') {
    if (pivot === 'refuse') return 'refuse';
    // The operatives wait until the last line is closed: an open panel takes the player's input.
    return talk ? null : 'raise';
  }
  // The entrance and the end of the Pale Sovereign are told while nobody attacks.
  if (f.phase === 'sovereign' || (f.phase === 'ending' && f.ending === 'renewal')) {
    if (talk) return rt.scene === 'open' ? null : 'listen';
    return rt.scene === 'open' ? 'listened' : null;
  }
  const ending = story.ending?.() ?? '';
  return finaleLastWordsOpen(f) && REFUSALS.includes(ending) ? (ending as RefusalEnding) : null;
}

export function finaleCommands(sim: Sim, story: FinaleStory | null | undefined): Command[] {
  const over = Boolean(story?.ending?.()) && !isPostFinaleFreeroam(sim);
  const say = finaleSays(sim, story) ?? (over ? 'over' : null);
  return say ? [{ type: 'finale', say }] : [];
}

/** The conversation as the finale shows it: no way around its questions, and the notice beside the refusal. */
export function finaleConversation(sim: Sim, talk: StoryConversation | null): StoryConversation | null {
  const f = finaleRuntime(sim)?.finale;
  if (!f || !talk) return talk;
  const shown = { ...talk, mustAnswer: true };
  if (!finaleNotice(f)) return shown;
  if (f.phase !== 'pivot') return { ...shown, note: REFUSAL_NOTICE };
  // The story offers a second choice at the pivot only when it allows the refusal.
  return { ...shown, choices: talk.choices.map((c, i) => (i === 1 ? { ...c, note: REFUSAL_NOTICE } : c)) };
}

export interface RefusalNoticeView {
  readonly text: string;
  readonly hint: string;
}

/** The notice during the fight, or null. While a conversation is open it stands inside that panel. */
export function refusalNoticeView(sim: Sim, talk: StoryConversation | null): RefusalNoticeView | null {
  const f = finaleRuntime(sim)?.finale;
  const notice = f ? finaleNotice(f) : null;
  if (!notice || talk) return null;
  return { text: REFUSAL_NOTICE, hint: refusalHint(notice) };
}
