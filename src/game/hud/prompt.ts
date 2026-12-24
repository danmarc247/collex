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
  return {
    el,
    update(s: PromptState) {
      const manual = s.settings?.autoPickupScrip === false && s.nearbyScrip;
      const message = s.prompt?.text ?? (manual ? `F  Collect ${manual} Scrip` : '');
      // A question that must be answered takes the interact key.
      setHidden(el, !message || s.conversation?.mustAnswer === true);
      const keys = keyHints(s.settings);
      const label = message.startsWith('F  ') ? keys.of('interact') + message.slice(1) : message;
      setText(text, s.prompt?.shortcut ? withKey(label, keys.free(s.prompt.shortcut)) : label);
    },
  };
}
