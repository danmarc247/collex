/** Texts over the game appear word by word with a soft tone, about twice as fast as a conversation types. */
import { isReducedMotion } from '../../engine/reducedMotion';
import { h } from '../contracts/dom';
import './wordReveal.css';

export const WORD_REVEAL = {
  wordMs: 55,
  /** A long text speeds up instead of taking longer than this. */
  textMs: 900,
  /** A text waits for the ones before it, but never longer than this. */
  waitMs: 1200,
  /** A tone this late belongs to a word that has long been there: it is left out. */
  lateMs: 120,
  /** How often a covered text looks whether it can be seen. */
  lookMs: 50,
} as const;

export interface WordReveal {
  /** Reveals the text `el` holds now. `scope` answers for reduced motion when `el` is not in the page yet. */
  say(el: HTMLElement, scope?: Element): void;
  dispose(): void;
}

export const SILENT_REVEAL: WordReveal = { say() {}, dispose() {} };

const visibleZonePreloads = new Set<object>();

/** Tracks active zone-preload overlays without per-frame DOM `querySelector` scans. */
export function markZonePreloadVisible(token: object, visible: boolean): void {
  if (visible) visibleZonePreloads.add(token);
  else visibleZonePreloads.delete(token);
}

/** The HUD is behind the loading screen, or hidden while the camera flies in. */
export function isCovered(el: Element): boolean {
  if (el.closest?.('.zone-preload-overlay')) return false;
  if (el.closest?.<HTMLElement>('.layer-play')?.style.visibility === 'hidden') return true;
  return visibleZonePreloads.size > 0;
}

/** One per screen, so that several texts at once speak one after the other. */
export function createWordReveal(tone: () => void): WordReveal {
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let freeAt = 0;

  const later = (ms: number, run: () => void): void => {
    const timer = setTimeout(
      () => {
        timers.delete(timer);
        run();
      },
      Math.max(0, ms),
    );
    timers.add(timer);
  };

  const tones = (first: HTMLElement, start: number, step: number, count: number, i = 0): void => {
    const due = start + i * step;
    later(due - performance.now(), () => {
      // The text was taken away or replaced: its remaining words fall silent.
      if (!first.isConnected) return;
      if (!document.hidden && performance.now() - due < WORD_REVEAL.lateMs) tone();
      if (i + 1 < count) tones(first, start, step, count, i + 1);
    });
  };

  const begin = (el: HTMLElement, words: readonly HTMLElement[]): void => {
    const first = words[0];
    if (!first?.isConnected) return;
    if (isCovered(el)) {
      later(WORD_REVEAL.lookMs, () => begin(el, words));
      return;
    }
    const step = Math.min(WORD_REVEAL.wordMs, WORD_REVEAL.textMs / words.length);
    const now = performance.now();
    const wait = Math.min(WORD_REVEAL.waitMs, Math.max(0, freeAt - now));
    freeAt = now + wait + words.length * step;
    words.forEach((word, i) => {
      word.style.setProperty('--said-at', `${Math.round(wait + i * step)}ms`);
    });
    el.classList.remove('said-waiting');
    tones(first, now + wait, step, words.length);
  };

  return {
    say(el, scope = el) {
      const text = el.textContent ?? '';
      if (!text.trim() || isReducedMotion(scope)) return;
      const words: HTMLElement[] = [];
      const parts = text.split(/(\s+)/).filter(Boolean);
      const shown = parts.map((part) => {
        if (!part.trim()) return part;
        const word = h('span', { class: 'said-word', text: part });
        words.push(word);
        return word;
      });
      // One box around the words: a flex box would drop the spaces between them.
      const line = h('span', {});
      line.replaceChildren(...shown);
      el.replaceChildren(line);
      el.classList.add('said-waiting');
      begin(el, words);
    },
    dispose() {
      for (const t of timers) clearTimeout(t);
      timers.clear();
    },
  };
}
