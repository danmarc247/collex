/** Story lines and notifications: speaker + line, bottom-centre. `storyLineQueue.ts` decides which show. */
import { formatSpeakerDisplayName } from './conversation';
import { h, setAttr, setHidden } from './dom';
import { fightNear } from './fightNear';
import type { Part } from './part';
import type { HudState } from './state';
import { createStoryLineQueue, roomBelowFigure, STORY_LINES, type StoryMoment } from './storyLineQueue';
import { isCovered, SILENT_REVEAL } from './wordReveal';
import './barks.css';

export const BARK_LIFETIME_MS = STORY_LINES.lifeMs;

export type ToastKind = 'bark' | 'pickup' | 'levelup' | 'info' | 'warn' | 'error' | (string & {});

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
  const liveScratch = new Set<number>();
  let moment: StoryMoment = 'calm';
  let lastMs = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let timerDueMs = Number.POSITIVE_INFINITY;
  let prevBarks: HudState['barks'] | undefined;
  let prevTalk: HudState['conversation'] | undefined;
  let prevSubtitles: boolean | undefined;

  const advance = (dtMs: number): void => {
    const now = Date.now();
    lastMs = now;
    queue.step(dtMs, moment, roomBelowFigure(globalThis.innerHeight));
    const visible = queue.visible();
    for (const [line, row] of rows) {
      if (visible.includes(line)) continue;
      row.remove();
      rows.delete(line);
    }
    for (let i = 0; i < visible.length; i++) {
      const line = visible[i];
      if (!line || rows.has(line)) continue;
      const row = makeRow(line);
      rows.set(line, row);
      el.append(row);
      reveal.say(row.lastElementChild as HTMLElement, el);
    }
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
    const next = queue.nextChangeMs();
    if (next !== null) {
      timerDueMs = now + next;
      timer = setTimeout(sync, next);
    } else {
      timerDueMs = Number.POSITIVE_INFINITY;
    }
  };
  const sync = (): void => advance(Math.max(0, Date.now() - lastMs));

  return {
    el,
    update(s: HudState) {
      const subtitles = s.settings.subtitles;
      if (subtitles !== prevSubtitles) {
        prevSubtitles = subtitles;
        setHidden(el, !subtitles);
      }
      // The Collapse hides the panel, not the story lines.
      const talk = talkOpen() && (s.collapsePhase ?? 'idle') === 'idle' ? s.conversation : null;
      // Behind the loading screen or the flight of the camera a line would pass unread: it waits.
      const nextMoment: StoryMoment = talk || isCovered(el) ? 'talk' : fightNear(s) ? 'fight' : 'calm';
      const momentChanged = nextMoment !== moment;
      if (momentChanged) {
        moment = nextMoment;
        setAttr(el, 'data-fight', String(moment === 'fight'));
      }
      let dirty = momentChanged;
      if (s.barks !== prevBarks) {
        prevBarks = s.barks;
        liveScratch.clear();
        for (let i = 0; i < s.barks.length; i++) {
          const b = s.barks[i];
          if (!b) continue;
          liveScratch.add(b.id);
          if (seen.has(b.id)) continue;
          seen.add(b.id);
          if (subtitles) {
            queue.add({ speaker: b.speaker, line: b.line, kind: 'bark', barkId: b.id });
            dirty = true;
          }
        }
        for (const id of seen) if (!liveScratch.has(id)) seen.delete(id);
      }
      if (talk !== prevTalk) {
        prevTalk = talk;
        if (talk) {
          const told = new Set(talk.lines.map((l) => l.line));
          queue.discard((l) => told.has(l.line));
          dirty = true;
        }
      }
      if (dirty || (timer !== undefined && Date.now() >= timerDueMs)) sync();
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
