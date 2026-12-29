/**
 * Interactive story conversation overlay: displays Outpost-04 operator dialogue lines and
 * numbered 1-4 keycap choices from StoryDirector. Supports mouse click, 1-4 keyboard shortcuts,
 * subtle logarithmic GSAP reveal via gsapUi, and Escape/backdrop dismissal.
 */

import './storyPages.css';
import { animateConversationLines, animateDialogReveal, cancelDialogReveal } from '../../engine/gsapUi';
import { formatSpeakerDisplayName, isKnownSpeaker } from '../contracts/speakerName';
import { outpostAt } from '../outpostNames';
import { bindBackdropDismiss, bindDialogKeyboard, createFocusSession } from './dialog';
import { createDialogueTyping } from './dialogueTyping';
import { h, setAttr, setHidden, setStyle, setText } from './dom';
import { createPageAnnouncer } from './liveRegion';
import type { Part } from './part';
import type { HudIntents, HudState, StoryConversation } from './state';
import { pageTags, storyLineElement } from './storyLines';
import { createStoryPager } from './storyPages';
import type { Ui } from './ui';

export interface ConversationPart extends Part {
  isOpen(): boolean;
  isMustAnswer(): boolean;
  close(): void;
}

export interface ConversationOptions {
  backdropEl?: HTMLElement | null;
}

export { formatSpeakerDisplayName, isKnownSpeaker };

/** Where a transmission comes from: the outpost in a hub, nothing in the field. */
export function transmissionOrigin(scene: HudState['scene'], depth: number): string | null {
  if (scene !== 'hub') return null;
  return outpostAt(depth).name;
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
  const linesEl = h('div', { class: 'story-lines' });
  const typing = createDialogueTyping(linesEl, (name, glyph) => intents.dialogueVoice?.(name, glyph));
  const header = h('header', { class: 'story-header' }, speaker, typing.skip, closeBtn);
  setStyle(header, 'display', 'flex');
  setStyle(header, 'align-items', 'center');
  setStyle(header, 'justify-content', 'space-between');
  setStyle(header, 'gap', 'var(--sp-md)');
  setStyle(header, 'border-bottom', '1px solid var(--ui-border-subtle)');
  setStyle(header, 'padding-bottom', 'var(--sp-sm)');

  setStyle(closeBtn, 'font-family', 'var(--font-mono)');
  setStyle(closeBtn, 'font-size', 'var(--fs-xs)');
  setStyle(closeBtn, 'letter-spacing', '0.14em');
  setStyle(closeBtn, 'padding', 'var(--sp-2xs) var(--sp-sm)');
  setStyle(closeBtn, 'min-height', 'var(--ctl-sm)');
  setStyle(closeBtn, 'border', '1px solid var(--ui-border-subtle)');
  setStyle(closeBtn, 'background', 'transparent');
  setStyle(closeBtn, 'color', 'var(--muted)');
  setStyle(closeBtn, 'cursor', 'pointer');

  const help = h('small', { 'data-testid': 'story-help' });
  const choicesEl = h('div', { class: 'story-choices' });
  const announcer = createPageAnnouncer();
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
    help,
    choicesEl,
    announcer.el,
  );
  setHidden(el, true);

  let lastKey = '';
  let lastNotes = '';
  let dismissedKey = '';
  let activeCount = 0;
  let lastChoicesCount = 0;
  let mustAnswer = false;
  let pageIndex = 0;
  const replyLimit = 3;
  let replyStart = 0;
  const moreReplies = () => {
    if (!current) return;
    const count = current.conv.choices.length;
    replyStart = replyStart + replyLimit < count ? replyStart + replyLimit : 0;
    ui.sound('click');
    renderPage(true);
    (choicesEl.firstElementChild as HTMLButtonElement | null)?.focus();
  };
  let lastCueKey = '';
  let activeMood: 'hush' | 'hold' | 'void' | null = null;
  const parseMood = (m: string | undefined): 'hush' | 'hold' | 'void' | null =>
    m === 'hush' || m === 'hold' || m === 'void' ? m : null;
  const pager = createStoryPager<StoryConversation['lines'][number]>();
  let current: { conv: StoryConversation; origin: string | null; reducedMotion: boolean } | null = null;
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
    if (!isOpen || mustAnswer) return;
    typing.finish();
    announcer.say('');
    dismissedKey = lastKey;
    isOpen = false;
    activeCount = 0;
    lastCueKey = '';
    activeMood = null;
    intents.storyMood?.(null);
    unbindBackdrop?.();
    unbindBackdrop = null;
    cancelDialogReveal(el);
    setHidden(el, true);
    setAttr(el, 'data-open', 'false');
    focusSession.restore();
    ui.sound('close');
    if (lastChoicesCount === 0) {
      intents.chooseStory?.(0);
    } else intents.postponeStory?.();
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

  linesEl.addEventListener('click', () => {
    if (!typing.isTyping()) return;
    if (
      typeof window !== 'undefined' &&
      typeof window.getSelection === 'function' &&
      window.getSelection()?.toString()
    ) {
      return;
    }
    typing.finish();
  });

  /** Turns the page, or closes the talk after its last one. */
  const nextPage = () => {
    if (!pager.hasNext()) {
      closeConversation();
      return;
    }
    ui.sound('click');
    pageIndex++;
    pager.next();
    renderPage();
    (choicesEl.firstElementChild as HTMLButtonElement | null)?.focus();
  };

  const continueButton = () => {
    const btn = h(
      'button',
      { type: 'button', class: 'story-choice', 'data-testid': 'story-continue' },
      h('kbd', { class: 'story-num story-keycap', 'data-key': '1', 'aria-hidden': 'true', text: '[1]' }),
      h('span', {
        class: 'story-choice-text',
        text: pager.count() > 1 ? `Continue · ${pageIndex + 1}/${pager.count()}` : 'Continue',
      }),
    );
    btn.addEventListener('click', nextPage);
    return btn;
  };

  /** Draws the current page. The choices belong to the last one. */
  const renderPage = (skipTyping = false) => {
    if (!current) return;
    const { conv, origin, reducedMotion } = current;
    const more = pager.hasNext();
    const lines = pager.page();
    const talksOn = more || conv.choices.length === 0;
    const visible = conv.choices.slice(replyStart, replyStart + replyLimit);
    activeCount = talksOn ? 1 : visible.length;
    const action = conv.choices.length ? 'Later' : more ? 'Close' : 'Continue';
    setText(closeBtn, `${action} [Esc]`);
    setAttr(closeBtn, 'aria-label', action);
    setHidden(help, talksOn);
    const keys = activeCount > 1 ? `1–${activeCount}` : '1';
    setText(help, `Reply · ${keys}`);
    choiceIndices = visible.map((c) => c.index);

    let headerSpeaker = 'TRANSMISSION';
    for (let i = lines.length - 1; i >= 0; i--) {
      const formatted = formatSpeakerDisplayName(lines[i]?.speaker);
      if (formatted !== null) {
        headerSpeaker = formatted;
        break;
      }
    }
    setText(speaker, origin ? `${origin.toUpperCase()} // ${headerSpeaker}` : headerSpeaker);

    typing.finish();
    const names = lines.map((l) => formatSpeakerDisplayName(l.speaker));
    const tags = pageTags(names);
    announcer.say(lines.map((l, i) => (names[i] ? `${names[i]}: ${l.line}` : l.line)).join(' '));
    linesEl.replaceChildren(
      ...lines.map((l, i) => storyLineElement(l.line, names[i] ?? null, tags[i] ?? null)),
    );

    const cueKey = `${lastKey}@${pageIndex}`;
    if (cueKey !== lastCueKey) {
      lastCueKey = cueKey;
      const played = new Set<string>();
      for (const l of lines) {
        if (l.sfx && !played.has(l.sfx)) {
          played.add(l.sfx);
          intents.storySfx?.(l.sfx);
        }
        const mood = parseMood(l.mood);
        if (mood !== null) activeMood = mood;
      }
      intents.storyMood?.(activeMood);
    }

    if (talksOn) choicesEl.replaceChildren(continueButton());
    else {
      choicesEl.replaceChildren(
        ...visible.flatMap((c, i) => {
          const numLabel = `[${i + 1}]`;
          const keycap = h('kbd', {
            class: 'story-num story-keycap',
            'data-key': String(i + 1),
            'aria-hidden': 'true',
            text: numLabel,
          });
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
          if (!c.note) return [btn];
          const id = `story-choice-note-${i}`;
          setAttr(btn, 'aria-describedby', id);
          return [btn, h('p', { class: 'story-note', id, text: c.note })];
        }),
        ...(conv.note ? [h('p', { class: 'story-note', text: conv.note })] : []),
      );
      if (conv.choices.length > replyLimit) {
        const label = replyStart + replyLimit < conv.choices.length ? 'More replies' : 'First replies';
        const moreBtn = h('button', {
          type: 'button',
          class: 'story-more',
          text: `[4] ${label} · ${1 + replyStart / replyLimit}/${Math.ceil(conv.choices.length / replyLimit)}`,
        });
        moreBtn.addEventListener('click', moreReplies);
        choicesEl.append(moreBtn);
      }
    }

    if (!skipTyping && !reducedMotion && typeof el.querySelectorAll === 'function') {
      animateConversationLines(el);
      typing.play(reducedMotion);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!isOpen || e.defaultPrevented) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeConversation();
      return;
    }
    if ((e.key === ' ' || e.code === 'Space') && typing.isTyping()) {
      e.preventDefault();
      e.stopPropagation();
      typing.finish();
      return;
    }
    if (activeCount === 0 || !/^[1-4]$/.test(e.key)) return;
    const n = Number(e.key);
    if (n === 4 && !pager.hasNext() && lastChoicesCount > replyLimit) {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) moreReplies();
      return;
    }
    if (n >= 1 && n <= activeCount) {
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      if (pager.hasNext() || lastChoicesCount === 0) {
        nextPage();
        return;
      }
      ui.sound('click');
      intents.chooseStory?.(choiceIndices[n - 1] ?? n - 1);
    }
  };
  const listeners = new AbortController();
  window.addEventListener('keydown', onKeyDown, { capture: true, signal: listeners.signal });

  return {
    el,
    update(s: HudState) {
      const conv = s.conversation ?? null;
      const hasContent = conv !== null && (conv.lines.length > 0 || conv.choices.length > 0);
      const key = conv
        ? `${s.scene}:${s.depth ?? 0}:${conv.asked ?? 0}:${conv.lines.map((l) => `${l.speaker}:${l.line}`).join('|')}//${conv.choices.map((c) => `${c.index}:${c.text}`).join('|')}`
        : '';
      if (!conv || key !== dismissedKey) {
        dismissedKey = '';
      }
      const show = s.flow === 'playing' && hasContent && key !== dismissedKey;
      const origin = transmissionOrigin(s.scene, s.depth ?? 0);
      setAttr(el, 'aria-label', origin ? `${origin} transmission` : 'Transmission');
      setHidden(el, !show);
      setAttr(el, 'data-open', show ? 'true' : 'false');
      if (!show || !conv) {
        const wasOpen = isOpen;
        isOpen = false;
        lastKey = '';
        activeCount = 0;
        lastChoicesCount = 0;
        mustAnswer = false;
        choiceIndices = [];
        if (wasOpen) {
          typing.finish();
          announcer.say('');
          cancelDialogReveal(el);
          syncBackdropBinding();
          focusSession.restore();
          lastCueKey = '';
          activeMood = null;
          intents.storyMood?.(null);
        }
        return;
      }
      const justOpened = !isOpen;
      if (justOpened) {
        focusSession.capture(el);
      }
      isOpen = true;
      lastChoicesCount = conv.choices.length;
      mustAnswer = conv.mustAnswer === true && conv.choices.length > 0;
      setHidden(closeBtn, mustAnswer);
      const notes = [conv.note, ...conv.choices.map((c) => c.note)].join('|');
      if (key === lastKey && notes !== lastNotes) {
        lastNotes = notes;
        current = { conv, origin, reducedMotion: s.settings.reducedMotion };
        renderPage(true);
      }
      if (key === lastKey) {
        if (current && current.reducedMotion !== s.settings.reducedMotion) {
          current.reducedMotion = s.settings.reducedMotion;
          if (current.reducedMotion) typing.finish();
        }
        if (justOpened) {
          syncBackdropBinding();
          maybeAnimateReveal(s.settings.reducedMotion);
          focusSession.focusInto(el);
        }
        return;
      }
      lastKey = key;
      lastNotes = notes;
      pageIndex = 0;
      replyStart = 0;
      current = { conv, origin, reducedMotion: s.settings.reducedMotion };
      pager.open(conv.lines);
      renderPage();

      if (justOpened) {
        syncBackdropBinding();
        maybeAnimateReveal(s.settings.reducedMotion);
        focusSession.focusInto(el);
      }
    },
    isOpen: () => isOpen,
    isMustAnswer: () => isOpen && mustAnswer,
    close: closeConversation,
    dispose() {
      if (isOpen || activeMood !== null) {
        activeMood = null;
        intents.storyMood?.(null);
      }
      announcer.dispose();
      typing.finish();
      listeners.abort();
      unbindBackdrop?.();
      unbindBackdrop = null;
      unbindKeyboard();
      focusSession.clear();
    },
  };
}
