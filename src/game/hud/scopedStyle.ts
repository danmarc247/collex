/**
 * The style sheet a panel brings along: added once per page, removed with the last panel of its kind.
 * Also works with the small DOM stubs of the unit tests.
 */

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

/** Returns the new style node, or null when the page already has it. */
export function mountScopedStyle(
  testId: string,
  css: string,
  fallbackRoot?: HTMLElement | null,
): HTMLStyleElement | null {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const host = (document.head as HTMLElement | null | undefined) ?? fallbackRoot ?? null;
  if (!host) return null;
  const existing =
    typeof host.querySelector === 'function' ? host.querySelector(`[data-testid=${testId}]`) : null;
  if (existing) return null;
  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-testid', testId);
  styleEl.textContent = css;
  host.append(styleEl);
  return styleEl;
}

/** Call after the panel is gone. `injectedStyle` is what `mountScopedStyle` returned to this panel. */
export function removeStyleWithLastPanel(
  testId: string,
  panelSelector: string,
  injectedStyle: HTMLStyleElement | null,
  root?: HTMLElement | null,
): void {
  const remaining =
    typeof document !== 'undefined' && typeof document.querySelectorAll === 'function'
      ? document.querySelectorAll(panelSelector).length
      : 0;
  if (remaining > 0) return;
  const styleNode =
    injectedStyle ??
    (typeof document !== 'undefined' && typeof document.head?.querySelector === 'function'
      ? (document.head.querySelector(`[data-testid=${testId}]`) as HTMLStyleElement | null)
      : null) ??
    (typeof root?.querySelector === 'function'
      ? (root.querySelector(`[data-testid=${testId}]`) as HTMLStyleElement | null)
      : null);
  detachNode(styleNode);
}
