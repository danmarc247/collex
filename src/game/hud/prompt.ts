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
      setHidden(el, !s.prompt);
      setText(text, s.prompt?.text ?? '');
    },
  };
}
