/**
 * Chapter title cards: when the story starts a chapter, a short card fades in and out over the
 * action (chapter label, title, one dry note line). It never takes input and never blocks the
 * view of the controls; with reduced motion it appears and disappears without fading.
 */
import { h, setHidden, setText } from './dom';
import type { Part } from './part';
import type { ChapterCard, HudState } from './state';

/** How long a card stays up, milliseconds (fade in and out included). */
export const CARD_MS = 4800;

/**
 * Splits the story's card text `CHAPTER NINE: FOUR OH FOUR` into label and title.
 * Text without a colon becomes a title with no label.
 */
export function parseCard(text: string, note = ''): { label: string; title: string; note: string } {
  const i = text.indexOf(':');
  if (i < 0) return { label: '', title: text.trim(), note: note.trim() };
  return { label: text.slice(0, i).trim(), title: text.slice(i + 1).trim(), note: note.trim() };
}

export function createChapterCard(): Part & { dispose(): void; showing(): boolean } {
  const label = h('div', { class: 'card-label' });
  const title = h('div', { class: 'card-title' });
  const note = h('div', { class: 'card-note' });
  const el = h(
    'div',
    {
      class: 'chapter-card',
      role: 'status',
      'aria-live': 'polite',
      'data-testid': 'chapter-card',
      hidden: true,
    },
    label,
    title,
    note,
  );
  let shownId = -1;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const hide = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    setHidden(el, true);
    el.classList.remove('card-in');
  };
  const show = (c: ChapterCard) => {
    if (timer !== undefined) clearTimeout(timer);
    setText(label, c.label);
    setText(title, c.title);
    setText(note, c.note);
    setHidden(label, c.label === '');
    setHidden(note, c.note === '');
    el.classList.remove('card-in');
    // Restart the CSS animation for a card that follows another one.
    void el.offsetWidth;
    setHidden(el, false);
    el.classList.add('card-in');
    timer = setTimeout(hide, CARD_MS);
  };
  return {
    el,
    update(s: HudState) {
      const c = s.card;
      if (!c) {
        shownId = -1;
        return;
      }
      if (c.id === shownId) return;
      shownId = c.id;
      show(c);
    },
    showing: () => !el.hidden,
    dispose() {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    },
  };
}
