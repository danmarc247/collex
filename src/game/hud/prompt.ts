/** Interact prompt, bottom-centre. */

import type { HudPromptView } from '../contracts';
import { h, setHidden, setText } from './dom';
import { keyHints, withKey } from './keyHints';
import type { Part } from './part';

import type { HudState } from './state';

type PromptState = HudPromptView & Pick<HudState, 'nearbyScrip'> & Partial<Pick<HudState, 'settings'>>;

export type PromptPart = Omit<Part, 'update'> & { update(s: PromptState): void };

export function createPrompt(): PromptPart {
  const text = h('span', { class: 'prompt-text' });
  const el = h('div', { class: 'prompt', hidden: true, 'data-testid': 'hud-prompt' }, text);
  let initialized = false;
  let lastPromptText: string | undefined;
  let lastShortcut: string | undefined;
  let lastStation: string | undefined;
  let lastManual = 0;
  let lastMustAnswer = false;
  let lastBindings: unknown;
  let lastHidden: boolean | null = null;
  let lastText: string | null = null;
  return {
    el,
    update(s: PromptState) {
      const promptText = s.prompt?.text;
      const shortcut = s.prompt?.shortcut;
      const station = s.prompt?.station;
      const manual = s.settings?.autoPickupScrip === false ? (s.nearbyScrip ?? 0) : 0;
      const mustAnswer = s.conversation?.mustAnswer === true;
      const bindings = s.settings?.bindings ?? s.settings?.keybinds;
      if (
        initialized &&
        promptText === lastPromptText &&
        shortcut === lastShortcut &&
        station === lastStation &&
        manual === lastManual &&
        mustAnswer === lastMustAnswer &&
        bindings === lastBindings
      ) {
        return;
      }
      initialized = true;
      lastPromptText = promptText;
      lastShortcut = shortcut;
      lastStation = station;
      lastManual = manual;
      lastMustAnswer = mustAnswer;
      lastBindings = bindings;
      const message = promptText ?? (manual ? `F  Collect ${manual} Scrip` : '');
      // A question that must be answered takes the interact key.
      const hidden = !message || mustAnswer;
      if (hidden !== lastHidden) {
        lastHidden = hidden;
        setHidden(el, hidden);
      }
      let nextText = '';
      if (message) {
        const keys = keyHints(s.settings);
        const label = message.startsWith('F  ') ? keys.of('interact') + message.slice(1) : message;
        nextText = shortcut ? withKey(label, keys.free(shortcut)) : label;
      }
      if (nextText !== lastText) {
        lastText = nextText;
        setText(text, nextText);
      }
    },
  };
}
