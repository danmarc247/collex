/** Interact prompt, bottom-centre. */
import { DEFAULT_BINDINGS } from '../../engine/input';
import type { HudPromptView } from '../contracts';
import { h, setHidden, setText } from './dom';
import type { Part } from './part';
import { formatBindingCode } from './settings';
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
      const binding =
        s.settings?.bindings?.interact?.[0] ??
        s.settings?.keybinds?.interact?.[0] ??
        DEFAULT_BINDINGS.interact[0];
      setText(
        text,
        message.startsWith('F  ') ? formatBindingCode(binding ?? 'KeyF') + message.slice(1) : message,
      );
    },
  };
}
