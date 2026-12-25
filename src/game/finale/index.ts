/**
 * Finale stage link, text, stage HUD marker, and refusal notice widget.
 * Joins the finale's conversation to its simulation: tells the simulation what the story said, and the
 * interface what refusing costs. Compares the state of both on every frame instead of listening for
 * clicks, so nothing is lost when a frame has no simulation step.
 */

import { FINALE_PLACE } from '../../sim/level';
import {
  type FinaleNotice,
  type FinaleSay,
  finaleLastWordsOpen,
  finaleNotice,
  finaleRuntime,
  isPostFinaleFreeroam,
  type RefusalEnding,
} from '../../sim/systems';
import type { Command } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import { h, setAttr, setHidden, setText } from '../contracts/dom';
import type { HudSlotWidget } from '../contracts/hudSlots';
import type { HudState, StoryConversation } from '../contracts/hudState';
import type { Narrator } from '../contracts/narrator';
import './refusalNotice.css';
import './stageHud.css';

// --- Finale text ---

/** Word for word from the spec (act4-finale, "The cost of refusing is unmistakable"). */
export const REFUSAL_NOTICE =
  'REFUSE TO FIGHT: this ending skips the Pale Sovereign and you will not get its rewards. ' +
  'Your character and save are kept. You can come back and fight it in free roam.';

/** What the player can still do about it, or '' when nothing is left to do. */
export function refusalHint(n: FinaleNotice): string {
  const attack =
    n.attack === 'finish' ? 'Attack to finish it' : n.attack === 'continue' ? 'Attack to keep fighting' : '';
  return n.secondsLeft === null ? attack : `${n.secondsLeft} s left. ${attack}`;
}

// --- Stage HUD marker ---

type StageView = Pick<HudState, 'place' | 'boss' | 'sectorClearance'>;

export function finaleStage(s: StageView): 'none' | 'fight' | 'over' {
  if (s.place !== FINALE_PLACE) return 'none';
  return !s.boss && s.sectorClearance?.remainingHostiles === 0 ? 'over' : 'fight';
}

/** Marks the interface around `widget`; `stageHud.css` does the rest. */
export function markFinaleStage(widget: HTMLElement, s: StageView): void {
  const root = widget.closest<HTMLElement>('.hud');
  if (root) setAttr(root, 'data-finale', finaleStage(s));
}

// --- Refusal notice widget ---

/** Says during the last fight that refusing skips the Pale Sovereign and its rewards. */
export function createRefusalNotice(): HudSlotWidget<HudState> {
  const text = h('p', { role: 'status', 'data-testid': 'refusal-text' });
  // Outside the live region: a screen reader would otherwise read the notice again every second.
  const hint = h('p', { class: 'refusal-notice-hint', 'data-testid': 'refusal-hint' });
  const el = h(
    'section',
    { class: 'refusal-notice', 'data-testid': 'refusal-notice', hidden: true },
    text,
    hint,
  );
  return {
    id: 'finale.refusal-notice',
    slot: 'tc',
    order: 100,
    el,
    update(s) {
      markFinaleStage(el, s);
      const view = s.flow === 'playing' ? (s.refusalNotice ?? null) : null;
      setHidden(el, !view);
      setText(text, view?.text ?? '');
      setText(hint, view?.hint ?? '');
    },
    dispose: () => el.remove(),
  };
}

// --- Story-to-simulation link ---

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
