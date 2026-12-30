/** Focus helpers that also work with the small DOM stubs of the unit tests. */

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
