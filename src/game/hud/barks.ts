/** Story lines and notifications: speaker + line, bottom-centre. `storyLineQueue.ts` decides which show. */
import { SWISS_GRID_TOKENS, type ToastKind } from '../../engine/motionCounters';
import { formatSpeakerDisplayName } from './conversation';
import { h, setAttr, setHidden } from './dom';
import { fightNear } from './fightNear';
import type { Part } from './part';
import type { HudState } from './state';
import { createStoryLineQueue, roomBelowFigure, STORY_LINES, type StoryMoment } from './storyLineQueue';
import { isCovered, SILENT_REVEAL } from './wordReveal';
import './barks.css';

export const BARK_LIFETIME_MS = STORY_LINES.lifeMs;
export const MAX_VISIBLE_TOASTS = SWISS_GRID_TOKENS.maxVisibleToasts;

interface Line {
  readonly speaker: string;
  readonly line: string;
  readonly kind: ToastKind;
  readonly barkId: number | null;
}

export interface BarksPart extends Part {
  dispose(): void;
  push(speaker: string, line: string, kind?: ToastKind): void;
  step(dtMs: number): void;
  clear(): void;
  visibleCount(): number;
}

function makeRow(l: Line): HTMLElement {
  // Spoken lines carry the story's speaker tags; stage directions have no speaker to show.
  const speaker = l.kind === 'bark' ? formatSpeakerDisplayName(l.speaker) : l.speaker;
  return h(
    'div',
    {
      class: l.kind === 'bark' ? 'bark' : `bark bark-${l.kind}`,
      ...(l.barkId !== null && { 'data-bark': l.barkId }),
      'data-toast-kind': l.kind,
    },
    speaker ? h('span', { class: 'bark-speaker', text: speaker }) : null,
    h('span', { class: 'bark-line', text: l.line }),
  );
}

/** `talkOpen`: whether the conversation panel is on screen; it was updated before this part. */
export function createBarks(talkOpen: () => boolean = () => false, reveal = SILENT_REVEAL): BarksPart {
  const el = h('div', { class: 'barks', 'aria-live': 'polite', role: 'log', 'aria-label': 'subtitles' });
  const queue = createStoryLineQueue<Line>();
  const rows = new Map<Line, HTMLElement>();
  /** Ids already taken over from the store, which keeps them after they have been shown. */
  const seen = new Set<number>();
  let moment: StoryMoment = 'calm';
  let lastMs = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const advance = (dtMs: number): void => {
    lastMs = Date.now();
    queue.step(dtMs, moment, roomBelowFigure(globalThis.innerHeight));
    const visible = queue.visible();
    for (const [line, row] of rows) {
      if (visible.includes(line)) continue;
      row.remove();
      rows.delete(line);
    }
    for (const line of visible) {
      if (rows.has(line)) continue;
      const row = makeRow(line);
      rows.set(line, row);
      el.append(row);
      reveal.say(row.lastElementChild as HTMLElement, el);
    }
    clearTimeout(timer);
    const next = queue.nextChangeMs();
    if (next !== null) timer = setTimeout(sync, next);
  };
  const sync = (): void => advance(Math.max(0, Date.now() - lastMs));

  return {
    el,
    update(s: HudState) {
      setHidden(el, !s.settings.subtitles);
      // The Collapse hides the panel, not the story lines.
      const talk = talkOpen() && (s.collapsePhase ?? 'idle') === 'idle' ? s.conversation : null;
      // Behind the loading screen or the flight of the camera a line would pass unread: it waits.
      moment = talk || isCovered(el) ? 'talk' : fightNear(s) ? 'fight' : 'calm';
      setAttr(el, 'data-fight', String(moment === 'fight'));
      const live = new Set<number>();
      for (const b of s.barks) {
        live.add(b.id);
        if (seen.has(b.id)) continue;
        seen.add(b.id);
        if (s.settings.subtitles) queue.add({ speaker: b.speaker, line: b.line, kind: 'bark', barkId: b.id });
      }
      if (talk) {
        const told = new Set(talk.lines.map((l) => l.line));
        queue.discard((l) => told.has(l.line));
      }
      for (const id of seen) if (!live.has(id)) seen.delete(id);
      sync();
    },
    push(speaker: string, line: string, kind: ToastKind = 'info') {
      queue.add({ speaker, line, kind, barkId: null });
      sync();
    },
    step: advance,
    clear() {
      queue.clear();
      sync();
    },
    visibleCount: () => queue.visible().length,
    dispose() {
      queue.clear();
      sync();
      seen.clear();
    },
  };
}
