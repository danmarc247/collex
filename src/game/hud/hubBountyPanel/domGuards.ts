/** Focus and reveal helpers that also work with the small DOM stubs of the unit tests. */

import { animateDialogReveal, cancelDialogReveal } from '../../../engine/gsapUi';

export function safeFocus(el: HTMLElement | null | undefined): void {
  if (!el || typeof el.focus !== 'function') return;
  try {
    el.focus({ preventScroll: true });
  } catch {
    // Ignore focus failures in headless stub DOMs.
  }
}

export function captureFocusKey(rootEl: HTMLElement): string | null {
  if (typeof document === 'undefined') return null;
  const active = document.activeElement as HTMLElement | null;
  if (!active) return null;
  if (typeof rootEl.contains === 'function' && !rootEl.contains(active)) return null;
  if (typeof active.getAttribute === 'function') {
    return active.getAttribute('data-focus-key');
  }
  return active.dataset?.focusKey ?? null;
}

export function restoreFocusKey(rootEl: HTMLElement, key: string | null): void {
  if (!key || typeof rootEl.querySelectorAll !== 'function') return;
  const candidates = rootEl.querySelectorAll('[data-focus-key]');
  for (const node of candidates) {
    if (node.getAttribute('data-focus-key') === key) {
      safeFocus(node as HTMLElement);
      return;
    }
  }
}

export function maybeAnimateReveal(el: HTMLElement): void {
  if (
    typeof window === 'undefined' ||
    window.location == null ||
    typeof document === 'undefined' ||
    typeof el.querySelector !== 'function'
  ) {
    return;
  }
  try {
    animateDialogReveal(el);
  } catch {
    // Graceful no-op under minimal DOM stubs.
  }
}

export function maybeCancelReveal(el: HTMLElement): void {
  try {
    cancelDialogReveal(el);
  } catch {
    // Graceful no-op under minimal DOM stubs.
  }
}
