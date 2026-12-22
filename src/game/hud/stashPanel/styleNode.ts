/** Adds the style tag once and removes nodes, also with the DOM stubs of the unit tests. */

import { STASH_PANEL_CSS, STASH_PANEL_STYLE_TESTID } from './styles';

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
      ? host.querySelector(`[data-testid=${STASH_PANEL_STYLE_TESTID}]`)
      : null;
  if (existing) return null;
  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-testid', STASH_PANEL_STYLE_TESTID);
  styleEl.textContent = STASH_PANEL_CSS;
  host.append(styleEl);
  return styleEl;
}
