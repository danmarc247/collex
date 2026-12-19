/**
 * Dialog shell used by every panel and menu: role="dialog", aria-modal, Tab focus trap,
 * focus moved in on open and restored on close.
 */

import { animateDialogReveal, cancelDialogReveal } from '../../engine/gsapUi';
import { animatePanelIn, cancelPanelMotion } from '../../engine/motion';
import { focusFirst, h, setHidden, trapTab } from './dom';

export interface Dialog {
  el: HTMLElement;
  body: HTMLElement;
  header: HTMLElement;
  titleEl: HTMLElement;
  isOpen(): boolean;
  setOpen(open: boolean): void;
}

export function createDialog(opts: { title: string; testid: string; cls?: string; labelId: string }): Dialog {
  const titleEl = h('h2', { class: 'dlg-title', id: opts.labelId, text: opts.title });
  const header = h('div', { class: 'dlg-header' }, titleEl);
  const body = h('div', { class: 'dlg-body' });
  const el = h(
    'section',
    {
      class: `dlg ${opts.cls ?? ''}`.trim(),
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': opts.labelId,
      'data-testid': opts.testid,
      tabindex: -1,
      hidden: true,
    },
    header,
    body,
  );
  let open = false;
  let returnTo: HTMLElement | null = null;
  el.addEventListener('keydown', (e) => {
    trapTab(el, e);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const items = Array.from(
        el.querySelectorAll<HTMLElement>(
          'button:not([disabled]):not([hidden]), select:not([disabled]), input:not([disabled])',
        ),
      ).filter((n) => n.offsetParent !== null);
      if (items.length === 0) return;
      const idx = items.indexOf(document.activeElement as HTMLElement);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      const next = items[(idx + step + items.length) % items.length];
      if (next) {
        next.focus({ preventScroll: true });
        e.preventDefault();
      }
    }
  });
  return {
    el,
    body,
    header,
    titleEl,
    isOpen: () => open,
    setOpen(next) {
      if (next === open) return;
      open = next;
      setHidden(el, !next);
      if (!next) {
        cancelDialogReveal(el);
        cancelPanelMotion(body);
      }
      if (next) {
        const a = document.activeElement;
        returnTo = a instanceof HTMLElement && a !== document.body ? a : null;
        animateDialogReveal(el);
        animatePanelIn(body);
        focusFirst(el);
      } else if (returnTo?.isConnected) {
        returnTo.focus({ preventScroll: true });
        returnTo = null;
      }
    },
  };
}

/** Remember which keyed control has focus in `body`; returns a function that restores it after a rebuild. */
export function keepFocus(body: HTMLElement): () => void {
  const a = document.activeElement;
  const key = a instanceof HTMLElement && body.contains(a) ? a.dataset.key : undefined;
  return () => {
    if (!key) return;
    const again = Array.from(body.querySelectorAll<HTMLElement>('[data-key]')).find(
      (e) => e.dataset.key === key,
    );
    if (again && document.activeElement !== again) again.focus({ preventScroll: true });
  };
}
