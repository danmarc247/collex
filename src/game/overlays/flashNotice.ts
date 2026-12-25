/**
 * The notice of the first start: the game contains flashing light, and here is how to reduce it. It is
 * still, comes before the boot loader and the first picture, and makes no medical claim.
 */
import './flashNotice.css';
import { h } from '../contracts/dom';
import { STR } from '../contracts/strings';

/** Shows the notice and resolves with the choice for *Reduce flashing* once it is confirmed. */
export function showFlashNotice(
  reduceFlashing: boolean,
  root: HTMLElement = document.body,
  signal?: AbortSignal,
): Promise<boolean> {
  if (signal?.aborted) return Promise.reject(signal.reason);
  const check = h('input', {
    type: 'checkbox',
    id: 'flash-notice-reduce',
    'data-testid': 'flash-notice-reduce',
  });
  check.checked = reduceFlashing;
  const confirm = h('button', {
    type: 'submit',
    'data-testid': 'flash-notice-confirm',
    text: STR.flashNotice.confirm,
  });
  const form = h(
    'form',
    {
      class: 'flash-notice',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'flash-notice-title',
      'aria-describedby': 'flash-notice-text',
      'data-testid': 'flash-notice',
    },
    h('h1', { id: 'flash-notice-title', text: STR.flashNotice.title }),
    h('p', { id: 'flash-notice-text', text: STR.flashNotice.text }),
    h('label', { for: 'flash-notice-reduce' }, check, h('span', { text: STR.settings.reduceFlashing })),
    h('p', { class: 'flash-notice-hint', text: STR.flashNotice.hint }),
    confirm,
  );
  return new Promise((resolve, reject) => {
    const cancel = () => {
      form.remove();
      reject(signal?.reason);
    };
    signal?.addEventListener('abort', cancel, { once: true });
    form.addEventListener(
      'submit',
      (e) => {
        e.preventDefault();
        signal?.removeEventListener('abort', cancel);
        form.remove();
        resolve(check.checked);
      },
      { once: true, signal },
    );
    root.append(form);
    check.focus();
  });
}
