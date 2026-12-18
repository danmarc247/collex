/** UI factory: buttons with sounds, aria-disabled handling and stable focus keys. */
import { h } from './dom';
import type { HudIntents } from './state';

export interface ButtonOpts {
  key?: string;
  testid?: string;
  cls?: string;
  /** Looks and acts disabled, but stays focusable and plays the deny sound. */
  disabled?: boolean;
  label?: string;
  title?: string;
  sound?: 'click' | 'equip' | 'tab' | 'open' | 'close';
}

export interface Ui {
  button(text: string, onClick: () => void, opts?: ButtonOpts): HTMLButtonElement;
  sound: HudIntents['uiSound'];
}

export function createUi(intents: HudIntents): Ui {
  return {
    sound: (n) => intents.uiSound(n),
    button(text, onClick, opts = {}) {
      const b = h('button', {
        type: 'button',
        class: `btn ${opts.cls ?? ''}`.trim(),
        'data-key': opts.key,
        'data-testid': opts.testid,
        'aria-label': opts.label,
        title: opts.title,
        'aria-disabled': opts.disabled ? 'true' : undefined,
        text,
      });
      b.addEventListener('mouseenter', () => intents.uiSound('hover'));
      b.addEventListener('click', () => {
        if (opts.disabled) {
          intents.uiSound('deny');
          return;
        }
        intents.uiSound(opts.sound ?? 'click');
        onClick();
      });
      return b;
    },
  };
}
