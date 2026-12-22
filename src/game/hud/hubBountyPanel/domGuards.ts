/** Style tag, focus and reveal helpers that also work with the small DOM stubs of the unit tests. */

import { animateDialogReveal, cancelDialogReveal } from '../../../engine/gsapUi';
import { HUB_BOUNTY_PANEL_CSS, HUB_BOUNTY_PANEL_STYLE_TESTID } from './styles';

export function detachNode(node: { remove?: () => void; parentElement?: unknown } | null): void {
  if (!node) return;
  if (typeof node.remove === 'function') {
    node.remove();
    return;
  }
  const parent = node.parentElement as { children?: unknown[] } | null | undefined;
  if (parent && Array.isArray(parent.children)) {
    const idx = parent.children.indexOf(node);
    if (idx >= 0) parent.children.splice(idx, 1);
  }
}

export function mountScopedStyle(fallbackRoot?: HTMLElement | null): HTMLStyleElement | null {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const host = (document.head as HTMLElement | null | undefined) ?? fallbackRoot ?? null;
  if (!host) return null;
  const existing =
    typeof host.querySelector === 'function'
      ? host.querySelector(`[data-testid=${HUB_BOUNTY_PANEL_STYLE_TESTID}]`)
      : null;
  if (existing) return null;
  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-testid', HUB_BOUNTY_PANEL_STYLE_TESTID);
  styleEl.textContent = HUB_BOUNTY_PANEL_CSS;
  host.append(styleEl);
  return styleEl;
}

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
