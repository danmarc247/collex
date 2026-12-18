/** Interact prompt, bottom-centre. */
import { h, setHidden, setText } from './dom';
import type { Part } from './part';

export function createPrompt(): Part {
  const text = h('span', { class: 'prompt-text' });
  const el = h('div', { class: 'prompt', hidden: true, 'data-testid': 'hud-prompt' }, text);
  return {
    el,
    update(s) {
      setHidden(el, !s.prompt);
      setText(text, s.prompt?.text ?? '');
    },
  };
}
