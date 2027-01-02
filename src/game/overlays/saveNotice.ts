import './saveNotice.css';
import { h } from '../contracts/dom';
import { STR } from '../contracts/strings';
import type { Recovery } from '../storage';

export function createSaveNotice(recovery: Recovery) {
  const text = STR.recovery;
  const unreadable = recovery.kind === 'unreadable';
  const heading = h('h2', { id: 'save-notice-heading', text: unreadable ? text.unreadable : text.restored });
  const message = h('p');
  const buttons = h('div');
  const dialog = h(
    'dialog',
    { class: 'save-notice', 'aria-labelledby': heading.id, 'data-testid': 'save-notice' },
    heading,
    message,
    buttons,
  );
  document.body.append(dialog);
  function button(label: string, act: () => void) {
    const node = h('button', { type: 'button', text: label });
    node.addEventListener('click', act);
    buttons.append(node);
    return node;
  }
  if (unreadable) {
    message.textContent = text.instructions(recovery.slot + 1);
    button(text.export, () => {
      try {
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(recovery.raw, null, 2)], { type: 'application/json' }),
        );
        h('a', { href: url, download: `collex-slot-${recovery.slot + 1}.json` }).click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        message.textContent = text.exportError;
      }
    });
    const reset = button(text.restart, async () => {
      reset.disabled = true;
      if (await recovery.restart().catch(() => false)) location.reload();
      else {
        message.textContent = text.restartError;
        reset.disabled = false;
      }
    });
    button(text.back, () => dialog.close());
  } else {
    const age = Math.floor((Date.now() - recovery.savedAt) / 60000);
    message.textContent = text.details(recovery.level, Number.isFinite(age) ? Math.max(0, age) : null);
    button('OK', () => dialog.close());
  }
  function show() {
    if (!dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus({ preventScroll: true });
    }
  }
  return {
    show,
    canBegin() {
      if (unreadable) show();
      return !dialog.open;
    },
    dispose: () => dialog.remove(),
  };
}
