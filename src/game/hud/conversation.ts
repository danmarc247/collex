/**
 * Story conversation panel: speaker name, lines that appear one at a time, then numbered replies.
 * Replies are real buttons (mouse, Tab, gamepad focus), and keys 1 to 9 pick the reply at that
 * position. Arrow keys move focus between replies. When the story has no replies left the panel
 * offers one close button. The panel is a dialog: while it is open the game ignores player input
 * (`Hud.capturesInput`), the same way the vendor panels do.
 */

import { createDialog } from './dialog';
import { clear, focusables, h, setHidden, setText } from './dom';
import type { Part } from './part';
import type { ConversationView, HudIntents, HudState } from './state';
import { STR } from './strings';
import type { Ui } from './ui';

/** Time each line stays alone on the screen before the next one is added, milliseconds. */
export const LINE_REVEAL_MS = 900;

/** The reply that digit key `key` ('1'..'9') picks, or null when there is none. */
export function replyForKey(
  choices: readonly { index: number; text: string }[],
  key: string,
): { index: number; text: string } | null {
  if (!/^[1-9]$/.test(key)) return null;
  return choices[Number(key) - 1] ?? null;
}

export interface ConversationPart extends Part {
  dialog: ReturnType<typeof createDialog>;
  isOpen(): boolean;
  /** Shows every line at once (skips the reveal). */
  revealAll(): void;
  /** Number of lines on screen right now. */
  shown(): number;
  dispose(): void;
}

export function createConversation(ui: Ui, intents: HudIntents): ConversationPart {
  const dialog = createDialog({
    title: STR.conversation.label,
    testid: 'conversation-panel',
    cls: 'dlg-conversation',
    labelId: 'dlg-conversation',
  });
  const log = h('div', { class: 'conv-log', role: 'log', 'aria-live': 'polite', 'data-testid': 'conv-log' });
  const hint = h('p', { class: 'conv-hint muted small', text: STR.conversation.skip });
  const replies = h('div', {
    class: 'conv-replies',
    role: 'group',
    'aria-label': STR.conversation.replies,
    'data-testid': 'conv-replies',
  });
  dialog.body.append(log, hint, replies);

  let current: ConversationView | null = null;
  let revealed = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let calm = false;

  const stop = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };

  function showReplies(): void {
    const c = current;
    if (!c) return;
    clear(replies);
    setHidden(hint, true);
    if (c.choices.length === 0) {
      replies.append(
        ui.button(STR.conversation.end, () => intents.chooseStory?.(0), {
          key: 'cv:end',
          testid: 'conv-close',
          sound: 'close',
        }),
      );
    } else {
      c.choices.forEach((choice, i) => {
        const b = ui.button(`${i + 1}. ${choice.text}`, () => intents.chooseStory?.(choice.index), {
          key: `cv:${i}`,
          testid: `conv-choice-${i + 1}`,
          cls: 'conv-choice',
        });
        replies.append(b);
      });
    }
    setHidden(replies, false);
    if (dialog.isOpen()) (focusables(replies)[0] ?? dialog.el).focus({ preventScroll: true });
  }

  function addLine(i: number): void {
    const l = current?.lines[i];
    if (!l) return;
    log.append(
      h(
        'p',
        { class: 'conv-line', 'data-speaker': l.speaker },
        h('span', { class: 'conv-speaker', text: l.speaker }),
        h('span', { class: 'conv-text', text: l.line }),
      ),
    );
    setText(dialog.titleEl, l.speaker || STR.conversation.unknownSpeaker);
    revealed = i + 1;
  }

  function step(): void {
    timer = undefined;
    const c = current;
    if (!c) return;
    if (revealed < c.lines.length) {
      addLine(revealed);
      if (revealed < c.lines.length) timer = setTimeout(step, LINE_REVEAL_MS);
      else showReplies();
    } else showReplies();
  }

  function revealAll(): void {
    const c = current;
    if (!c) return;
    stop();
    while (revealed < c.lines.length) addLine(revealed);
    showReplies();
  }

  function load(c: ConversationView | null): void {
    stop();
    current = c;
    revealed = 0;
    clear(log);
    clear(replies);
    setHidden(replies, true);
    setHidden(hint, false);
    if (!c) return;
    if (c.lines.length === 0) {
      showReplies();
      return;
    }
    addLine(0);
    if (calm || c.lines.length === 1) revealAll();
    else timer = setTimeout(step, LINE_REVEAL_MS);
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (!dialog.isOpen() || !current || e.defaultPrevented) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const unfinished = revealed < current.lines.length;
    if (/^[1-9]$/.test(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      const pick = replyForKey(current.choices, e.key);
      if (unfinished) revealAll();
      else if (pick) {
        ui.sound('click');
        intents.chooseStory?.(pick.index);
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (unfinished) {
        e.preventDefault();
        e.stopPropagation();
        revealAll();
      }
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const list = focusables(replies);
      if (list.length === 0) return;
      e.preventDefault();
      e.stopPropagation();
      const at = list.indexOf(document.activeElement as HTMLElement);
      const next = e.key === 'ArrowDown' ? (at + 1) % list.length : (at <= 0 ? list.length : at) - 1;
      (list[next] as HTMLElement).focus({ preventScroll: true });
    }
  }
  // Capture phase: the digits must not reach the game's own handlers while the panel is open.
  window.addEventListener('keydown', onKeyDown, true);
  log.addEventListener('click', () => revealAll());

  return {
    el: dialog.el,
    dialog,
    isOpen: () => dialog.isOpen(),
    revealAll,
    shown: () => revealed,
    update(s: HudState) {
      calm = s.settings.reducedMotion;
      const next = s.flow === 'playing' ? s.conversation : null;
      if (next !== current) load(next);
      dialog.setOpen(next !== null);
      if (next !== null && !dialog.el.contains(document.activeElement)) {
        (focusables(dialog.el)[0] ?? dialog.el).focus({ preventScroll: true });
      }
    },
    dispose() {
      stop();
      window.removeEventListener('keydown', onKeyDown, true);
    },
  };
}
