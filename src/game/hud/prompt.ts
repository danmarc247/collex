/** Interact prompt, bottom-centre. */
import type { HudPromptView } from '../contracts';
import { h, setHidden, setText } from './dom';
import type { Part } from './part';

export type PromptPart = Omit<Part, 'update'> & { update(s: HudPromptView): void };

export function createPrompt(): PromptPart {
  const text = h('span', { class: 'prompt-text' });
  const el = h('div', { class: 'prompt', hidden: true, 'data-testid': 'hud-prompt' }, text);
  return {
    el,
    update(s: HudPromptView) {
      // A question that must be answered takes the interact key.
      setHidden(el, !s.prompt || s.conversation?.mustAnswer === true);
      setText(text, s.prompt?.text ?? '');
    },
  };
}
