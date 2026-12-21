/**
 * Interactive story conversation overlay: displays Outpost-04 operator dialogue lines and
 * numbered 1-4 keycap choices from StoryDirector. Supports mouse click, 1-4 keyboard shortcuts,
 * subtle logarithmic GSAP reveal via gsapUi, and Escape/backdrop dismissal.
 */
import { animateConversationLines, animateDialogReveal, cancelDialogReveal } from '../../engine/gsapUi';
import { bindBackdropDismiss, bindDialogKeyboard, createFocusSession } from './dialog';
import { h, setAttr, setHidden, setStyle, setText } from './dom';
import type { Part } from './part';
import type { HudIntents, HudState } from './state';
import type { Ui } from './ui';

export interface ConversationPart extends Part {
  isOpen(): boolean;
  close(): void;
}

export interface ConversationOptions {
  backdropEl?: HTMLElement | null;
}

const SPEAKER_DISPLAY_NAMES: Readonly<Record<string, string | null>> = Object.freeze({
  gaffer: 'DR. MAREN SOLIS',
  solis: 'DR. MAREN SOLIS',
  maren: 'DR. MAREN SOLIS',
  supervisor: 'VESPER KROLL',
  kroll: 'VESPER KROLL',
  merchant: 'PELL HARGREAVE',
  pell: 'PELL HARGREAVE',
  marguerite: 'MARGUERITE OKONKWO-BELL',
  okonkwo: 'MARGUERITE OKONKWO-BELL',
  philippa: 'PHILIPPA MARROW',
  marrow: 'PHILIPPA MARROW',
  odalys: 'ODALYS FRAME',
  frame: 'ODALYS FRAME',
  teddy: 'TEDDY VASQUEZ-MOLL',
  vasquez: 'TEDDY VASQUEZ-MOLL',
  sunil: 'SUNIL ABERNATHY-KOWAL',
  abernathy: 'SUNIL ABERNATHY-KOWAL',
  ludo: 'LUDO FENNIMORE',
  fennimore: 'LUDO FENNIMORE',
  stage: null,
});

const OUTPOST2_SPEAKER_DISPLAY_NAMES: Readonly<Record<string, string | null>> = Object.freeze({
  ...SPEAKER_DISPLAY_NAMES,
  gaffer: 'MARGUERITE OKONKWO-BELL',
  supervisor: 'PHILIPPA MARROW',
  proptable: 'ODALYS FRAME',
  dubbing: 'TEDDY VASQUEZ-MOLL',
  stash: 'SUNIL ABERNATHY-KOWAL',
  vending: 'SUNIL ABERNATHY-KOWAL',
  gate: 'LUDO FENNIMORE',
  merchant: 'PELL HARGREAVE',
});

/**
 * Maps internal Ink speaker tags (`gaffer`, `supervisor`, `merchant`, `stage`, etc.)
 * to diegetic operator display names for Outpost-04 (hubDepth 0) and Outpost II (hubDepth 1).
 * Returns `null` for stage/narrator lines so no raw `STAGE:` prefix leaks to the player.
 */
export function formatSpeakerDisplayName(rawSpeaker: string | undefined | null, hubDepth = 0): string | null {
  const normalized = (rawSpeaker ?? '').trim().toLowerCase();
  if (!normalized) return null;
  const table = hubDepth === 1 ? OUTPOST2_SPEAKER_DISPLAY_NAMES : SPEAKER_DISPLAY_NAMES;
  if (Object.hasOwn(table, normalized)) {
    return table[normalized] ?? null;
  }
  return normalized.toUpperCase();
}

export function createConversation(
  ui: Ui,
  intents: HudIntents,
  opts: ConversationOptions = {},
): ConversationPart {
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
  setStyle(closeBtn, 'font-size', '12px');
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
      'aria-modal': 'true',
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
  let unbindBackdrop: (() => void) | null = null;
  const focusSession = createFocusSession();
  const unbindKeyboard = bindDialogKeyboard(el);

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
    unbindBackdrop?.();
    unbindBackdrop = null;
    cancelDialogReveal(el);
    setHidden(el, true);
    setAttr(el, 'data-open', 'false');
    focusSession.restore();
    ui.sound('close');
    if (lastChoicesCount === 0) {
      intents.chooseStory?.(0);
    }
  };

  const syncBackdropBinding = () => {
    unbindBackdrop?.();
    unbindBackdrop = null;
    if (isOpen) {
      unbindBackdrop = bindBackdropDismiss(el, closeConversation, {
        isOpen: () => isOpen,
        backdropEl: opts.backdropEl,
      });
    }
  };

  closeBtn.addEventListener('click', () => {
    closeConversation();
  });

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

  return {
    el,
    update(s: HudState) {
      const conv = s.conversation ?? null;
      const hasContent = conv !== null && (conv.lines.length > 0 || conv.choices.length > 0);
      const key = conv
        ? `${s.depth ?? 0}::${conv.lines.map((l) => `${l.speaker}:${l.line}`).join('|')}//${conv.choices.map((c) => `${c.index}:${c.text}`).join('|')}`
        : '';
      if (!conv || key !== dismissedKey) {
        dismissedKey = '';
      }
      const show = s.flow === 'playing' && hasContent && key !== dismissedKey;
      const hubDepth = s.depth ?? 0;
      setAttr(el, 'aria-label', hubDepth === 1 ? 'Outpost II transmission' : 'Outpost-04 transmission');
      setHidden(el, !show);
      setAttr(el, 'data-open', show ? 'true' : 'false');
      if (!show || !conv) {
        const wasOpen = isOpen;
        isOpen = false;
        lastKey = '';
        activeCount = 0;
        lastChoicesCount = 0;
        choiceIndices = [];
        if (wasOpen) {
          cancelDialogReveal(el);
          syncBackdropBinding();
          focusSession.restore();
        }
        return;
      }
      const justOpened = !isOpen;
      if (justOpened) {
        focusSession.capture(el);
      }
      isOpen = true;
      lastChoicesCount = conv.choices.length;
      if (key === lastKey) {
        if (justOpened) {
          syncBackdropBinding();
          maybeAnimateReveal(s.settings.reducedMotion);
          focusSession.focusInto(el);
        }
        return;
      }
      lastKey = key;
      activeCount = conv.choices.length;
      choiceIndices = conv.choices.map((c) => c.index);

      let headerSpeaker = 'TRANSMISSION';
      for (let i = conv.lines.length - 1; i >= 0; i--) {
        const formatted = formatSpeakerDisplayName(conv.lines[i]?.speaker, hubDepth);
        if (formatted !== null) {
          headerSpeaker = formatted;
          break;
        }
      }
      const hubPrefix = hubDepth === 1 ? 'OUTPOST II' : 'OUTPOST-04';
      setText(speaker, `${hubPrefix} // ${headerSpeaker}`);

      linesEl.replaceChildren(
        ...conv.lines.slice(-4).map((l) => {
          const displayName = formatSpeakerDisplayName(l.speaker, hubDepth);
          if (displayName === null) {
            return h('p', { class: 'story-line story-line--narrator' }, l.line);
          }
          return h(
            'p',
            { class: 'story-line' },
            h('span', { class: 'story-tag', text: `${displayName}: ` }),
            l.line,
          );
        }),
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

      if (justOpened) {
        syncBackdropBinding();
        maybeAnimateReveal(s.settings.reducedMotion);
        focusSession.focusInto(el);
      }
      if (!s.settings.reducedMotion && typeof el.querySelectorAll === 'function') {
        animateConversationLines(el);
      }
    },
    isOpen: () => isOpen,
    close: closeConversation,
    dispose() {
      window.removeEventListener('keydown', onKeyDown, true);
      unbindBackdrop?.();
      unbindBackdrop = null;
      unbindKeyboard();
      focusSession.clear();
    },
  };
}
