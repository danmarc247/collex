import { isReducedMotion } from '../../engine/reducedMotion';
import { h, setHidden } from './dom';

const MS_PER_CHARACTER = 18;
const MAX_PAGE_MS = 4200;

const GRAPHEME_SEGMENTER =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

interface TypedNode {
  readonly node: ChildNode;
  readonly muted: boolean;
}

/** The words of a line in reading order: speech, and muted remarks inside it, but not the name. */
const spokenNodes = (row: HTMLElement): TypedNode[] =>
  Array.from(row.childNodes).flatMap((n) => {
    const isRemark = n instanceof HTMLElement && n.classList.contains('story-remark');
    const node = isRemark ? n.firstChild : n;
    return node?.nodeType === Node.TEXT_NODE ? [{ node, muted: isRemark }] : [];
  });

/** One animation per conversation, including pages with several speakers. */
export function createDialogueTyping(
  lines: HTMLElement,
  voice: (name: string | null, glyph?: string) => void,
) {
  const skip = h('button', {
    type: 'button',
    class: 'story-skip',
    'data-testid': 'story-skip',
    text: 'Skip',
    'aria-label': 'Skip typing',
    hidden: true,
  });
  let finish: (() => void) | undefined;
  skip.addEventListener('click', () => finish?.());

  function play(reduced: boolean) {
    finish?.();
    if (reduced || typeof window.requestAnimationFrame !== 'function' || isReducedMotion(lines)) return;
    // The transparent suffix keeps word wrapping, reply positions and accessible text stable.
    const rows = Array.from(lines.querySelectorAll<HTMLElement>('.story-line')).flatMap((row) =>
      spokenNodes(row).flatMap(({ node, muted }) => {
        const text = node.textContent;
        if (!text) return [];
        const glyphs = GRAPHEME_SEGMENTER
          ? Array.from(GRAPHEME_SEGMENTER.segment(text), (part) => part.segment)
          : Array.from(text);
        const printed = h('span');
        const pending = h('span', { class: 'story-unread', text });
        node.replaceWith(printed, pending);
        row.classList.add('story-waiting');
        return [{ row, text, printed, pending, glyphs, muted, charLen: 0 }];
      }),
    );
    const total = rows.reduce((n, r) => n + r.glyphs.length, 0);
    if (!total) return;
    const step = Math.min(MS_PER_CHARACTER, MAX_PAGE_MS / total);
    let frame = 0;
    let index = 0;
    let offset = 0;
    let count = 0;
    let start: number | undefined;
    const activate = () => {
      rows[index]?.row.classList.remove('story-waiting');
      rows[index]?.printed.classList.add('story-cursor');
    };
    finish = () => {
      window.cancelAnimationFrame(frame);
      finish = undefined;
      voice(null);
      for (const { row, printed, pending, text } of rows) {
        row.classList.remove('story-waiting');
        printed.replaceWith(text);
        pending.remove();
      }
      const focused = document.activeElement === skip;
      setHidden(skip, true);
      if (focused)
        lines.parentElement
          ?.querySelector<HTMLButtonElement>('.story-choice')
          ?.focus({ preventScroll: true });
    };
    const advance = (now: number) => {
      start ??= now;
      const target = Math.min(total, 1 + Math.floor((now - start) / step));
      while (count < target) {
        const current = rows[index];
        if (!current) break;
        const glyph = current.glyphs[offset++] ?? '';
        current.charLen += glyph.length;
        count++;
        const speaker = current.muted ? undefined : current.row.dataset.voice;
        if (!speaker || document.hidden) {
          if (offset === 1 || document.hidden) voice(null);
        } else if (glyph.trim()) voice(speaker, glyph);
        if (offset === current.glyphs.length) {
          current.printed.textContent = current.text;
          current.pending.textContent = '';
          current.printed.classList.remove('story-cursor');
          index++;
          offset = 0;
          activate();
        }
      }
      if (count === total) {
        finish?.();
        return;
      }
      const active = rows[index];
      if (active && offset > 0) {
        active.printed.textContent = active.text.slice(0, active.charLen);
        active.pending.textContent = active.text.slice(active.charLen);
      }
      frame = window.requestAnimationFrame(advance);
    };
    activate();
    setHidden(skip, false);
    frame = window.requestAnimationFrame(advance);
  }
  return { skip, play, finish: () => finish?.(), isTyping: () => finish !== undefined };
}
