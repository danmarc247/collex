/**
 * Interactive story conversation overlay: displays Outpost-04 operator dialogue lines and
 * numbered 1-4 keycap choices from StoryDirector. Supports mouse click, 1-4 keyboard shortcuts,
 * subtle logarithmic GSAP reveal via gsapUi, and Escape/backdrop dismissal.
 */
import { animateConversationLines, animateDialogReveal, cancelDialogReveal } from '../../engine/gsapUi';
import { h, setAttr, setHidden, setStyle, setText } from './dom';
import type { Part } from './part';
import type { HudIntents, HudState } from './state';
import type { Ui } from './ui';

export interface ConversationPart extends Part {
  isOpen(): boolean;
  close(): void;
}

export function createConversation(ui: Ui, intents: HudIntents): ConversationPart {
  const speaker = h('div', { class: 'story-speaker', 'data-testid': 'story-speaker' });
  const closeBtn = h('button', {
    type: 'button',
    class: 'story-close',
    'data-testid': 'story-close',
    'aria-label': 'Dismiss transmission',
    text: 'ESC',
  });
  const header = h('header', { class: 'story-header' }, speaker, closeBtn);
  setStyle(header, 'display', 'flex');
  setStyle(header, 'align-items', 'center');
  setStyle(header, 'justify-content', 'space-between');
  setStyle(header, 'gap', '12px');
  setStyle(header, 'border-bottom', '1px solid #3a3d45');
  setStyle(header, 'padding-bottom', '6px');

  setStyle(closeBtn, 'font-family', 'var(--font-mono)');
  setStyle(closeBtn, 'font-size', '10px');
  setStyle(closeBtn, 'letter-spacing', '0.14em');
  setStyle(closeBtn, 'padding', '2px 6px');
  setStyle(closeBtn, 'border', '1px solid #3a3d45');
  setStyle(closeBtn, 'background', 'transparent');
  setStyle(closeBtn, 'color', 'var(--muted)');
  setStyle(closeBtn, 'cursor', 'pointer');

  const linesEl = h('div', { class: 'story-lines' });
  const choicesEl = h('div', { class: 'story-choices' });
  const el = h(
    'section',
    {
      class: 'story-dlg',
      role: 'dialog',
      'aria-label': 'Outpost-04 transmission',
      'data-testid': 'story-dialog',
      tabindex: -1,
      hidden: true,
    },
    header,
    linesEl,
    choicesEl,
  );
  setHidden(el, true);

  let lastKey = '';
  let dismissedKey = '';
  let activeCount = 0;
  let lastChoicesCount = 0;
  let choiceIndices: number[] = [];
  let isOpen = false;

  const maybeAnimateReveal = (reducedMotion: boolean) => {
    if (reducedMotion) return;
    if (
      typeof window === 'undefined' ||
      window.location == null ||
      typeof document === 'undefined' ||
      typeof document.querySelector !== 'function' ||
      typeof el.querySelector !== 'function'
    ) {
      return;
    }
    animateDialogReveal(el);
  };

  const closeConversation = () => {
    if (!isOpen) return;
    dismissedKey = lastKey;
    isOpen = false;
    activeCount = 0;
    cancelDialogReveal(el);
    setHidden(el, true);
    setAttr(el, 'data-open', 'false');
    ui.sound('close');
    if (lastChoicesCount === 0) {
      intents.chooseStory?.(0);
    }
  };

  closeBtn.addEventListener('click', () => {
    closeConversation();
  });

  const isInsideDialog = (target: EventTarget | null): boolean => {
    if (!target || typeof target !== 'object') return false;
    if (target === el) return true;
    if (typeof el.contains === 'function') {
      try {
        return el.contains(target as Node);
      } catch {
        return false;
      }
    }
    return false;
  };

  const onDocumentClick = (e: Event) => {
    if (!isOpen || e.defaultPrevented) return;
    if (isInsideDialog(e.target)) return;
    closeConversation();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!isOpen || e.defaultPrevented) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeConversation();
      return;
    }
    if (activeCount === 0 || !/^[1-4]$/.test(e.key)) return;
    const n = Number(e.key);
    if (n >= 1 && n <= Math.min(4, activeCount)) {
      e.preventDefault();
      e.stopPropagation();
      ui.sound('click');
      intents.chooseStory?.(choiceIndices[n - 1] ?? n - 1);
    }
  };
  window.addEventListener('keydown', onKeyDown, true);
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('click', onDocumentClick, true);
  }

  return {
    el,
    update(s: HudState) {
      const conv = s.conversation ?? null;
      const hasContent = conv !== null && (conv.lines.length > 0 || conv.choices.length > 0);
      const key = conv
        ? `${conv.lines.map((l) => `${l.speaker}:${l.line}`).join('|')}//${conv.choices.map((c) => `${c.index}:${c.text}`).join('|')}`
        : '';
      if (!conv || key !== dismissedKey) {
        dismissedKey = '';
      }
      const show = s.flow === 'playing' && hasContent && key !== dismissedKey;
      setHidden(el, !show);
      setAttr(el, 'data-open', show ? 'true' : 'false');
      if (!show || !conv) {
        isOpen = false;
        lastKey = '';
        activeCount = 0;
        lastChoicesCount = 0;
        choiceIndices = [];
        return;
      }
      const justOpened = !isOpen;
      isOpen = true;
      lastChoicesCount = conv.choices.length;
      if (key === lastKey) {
        if (justOpened) maybeAnimateReveal(s.settings.reducedMotion);
        return;
      }
      lastKey = key;
      activeCount = conv.choices.length;
      choiceIndices = conv.choices.map((c) => c.index);

      const lastSpeaker = conv.lines[conv.lines.length - 1]?.speaker ?? 'TRANSMISSION';
      setText(speaker, `OUTPOST-04 // ${lastSpeaker.toUpperCase()}`);

      linesEl.replaceChildren(
        ...conv.lines
          .slice(-4)
          .map((l) =>
            h(
              'p',
              { class: 'story-line' },
              h('span', { class: 'story-tag', text: `${l.speaker.toUpperCase()}: ` }),
              l.line,
            ),
          ),
      );

      choicesEl.replaceChildren(
        ...conv.choices.map((c, i) => {
          const numLabel = `[${i + 1}]`;
          const keycap =
            i < 4
              ? h('kbd', {
                  class: 'story-num story-keycap',
                  'data-key': String(i + 1),
                  'aria-hidden': 'true',
                  text: numLabel,
                })
              : h('span', { class: 'story-num', 'aria-hidden': 'true', text: numLabel });
          const btn = h(
            'button',
            {
              type: 'button',
              class: 'story-choice',
              'data-testid': `story-choice-${i}`,
              'data-choice-index': String(c.index),
            },
            keycap,
            h('span', { class: 'story-choice-text', text: c.text }),
          );
          btn.addEventListener('click', () => {
            ui.sound('click');
            intents.chooseStory?.(c.index);
          });
          return btn;
        }),
      );

      if (justOpened) maybeAnimateReveal(s.settings.reducedMotion);
      if (!s.settings.reducedMotion && typeof el.querySelectorAll === 'function') {
        animateConversationLines(el);
      }
    },
    isOpen: () => isOpen,
    close: closeConversation,
    dispose() {
      window.removeEventListener('keydown', onKeyDown, true);
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('click', onDocumentClick, true);
      }
    },
  };
}
