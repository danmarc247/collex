/**
 * Interactive story conversation overlay: displays chapter dialogue lines and numbered choices
 * from StoryDirector. Supports mouse click and 1-4 keyboard shortcuts while open.
 */
import { h, setHidden, setText } from './dom';
import type { Part } from './part';
import type { HudIntents, HudState } from './state';
import type { Ui } from './ui';

export function createConversation(ui: Ui, intents: HudIntents): Part {
  const speaker = h('div', { class: 'story-speaker' });
  const linesEl = h('div', { class: 'story-lines' });
  const choicesEl = h('div', { class: 'story-choices' });
  const el = h(
    'section',
    {
      class: 'story-dlg',
      role: 'dialog',
      'aria-label': 'Story transmission',
      'data-testid': 'story-dialog',
      hidden: true,
    },
    speaker,
    linesEl,
    choicesEl,
  );

  let lastKey = '';
  let activeCount = 0;

  const onKeyDown = (e: KeyboardEvent) => {
    if (activeCount === 0 || e.defaultPrevented) return;
    const n = Number.parseInt(e.key, 10);
    if (n >= 1 && n <= activeCount) {
      e.preventDefault();
      e.stopPropagation();
      ui.sound('click');
      intents.chooseStory?.(n - 1);
    }
  };
  window.addEventListener('keydown', onKeyDown, true);

  return {
    el,
    update(s: HudState) {
      const conv = s.conversation ?? null;
      const show =
        s.flow === 'playing' && conv !== null && (conv.lines.length > 0 || conv.choices.length > 0);
      setHidden(el, !show);
      if (!show || !conv) {
        lastKey = '';
        activeCount = 0;
        return;
      }
      const key = `${conv.lines.map((l) => `${l.speaker}:${l.line}`).join('|')}//${conv.choices.map((c) => `${c.index}:${c.text}`).join('|')}`;
      if (key === lastKey) return;
      lastKey = key;
      activeCount = conv.choices.length;

      const lastSpeaker = conv.lines[conv.lines.length - 1]?.speaker ?? 'TRANSMISSION';
      setText(speaker, lastSpeaker.toUpperCase());

      linesEl.replaceChildren(
        ...conv.lines
          .slice(-4)
          .map((l) =>
            h(
              'p',
              { class: 'story-line' },
              h('span', { class: 'story-tag', text: `${l.speaker}: ` }),
              l.line,
            ),
          ),
      );

      choicesEl.replaceChildren(
        ...conv.choices.map((c, i) => {
          const btn = h(
            'button',
            { type: 'button', class: 'story-choice', 'data-testid': `story-choice-${i}` },
            h('span', { class: 'story-num', text: `[${i + 1}]` }),
            h('span', { text: c.text }),
          );
          btn.addEventListener('click', () => {
            ui.sound('click');
            intents.chooseStory?.(c.index);
          });
          return btn;
        }),
      );
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown, true);
    },
  };
}
