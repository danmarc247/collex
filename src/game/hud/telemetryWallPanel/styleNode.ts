/** Adds the style sheet once per page, and removes it with the last panel. */

import { TELEMETRY_WALL_CSS, TELEMETRY_WALL_STYLE_TESTID } from './styles';

export function detachNode(node: { remove?: () => void; parentElement?: HTMLElement | null } | null): void {
  if (!node) return;
  if (typeof node.remove === 'function') {
    node.remove();
    return;
  }
  const parent = node.parentElement;
  if (parent && typeof parent.removeChild === 'function') {
    parent.removeChild(node as unknown as Node);
  }
}

export function mountScopedStyle(fallbackRoot?: HTMLElement | null): HTMLStyleElement | null {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const host =
    (document.head as HTMLElement | null | undefined) ??
    fallbackRoot ??
    (document.body as HTMLElement | null | undefined) ??
    null;
  if (!host) return null;
  const existing =
    typeof host.querySelector === 'function'
      ? host.querySelector(`[data-testid=${TELEMETRY_WALL_STYLE_TESTID}]`)
      : null;
  if (existing) return null;
  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-testid', TELEMETRY_WALL_STYLE_TESTID);
  styleEl.textContent = TELEMETRY_WALL_CSS;
  host.append(styleEl);
  return styleEl;
}

/** Removes the style sheet when no panel is left; `injected` is the node this panel added, if it did. */
export function removeStyleWithLastPanel(
  injectedStyle: HTMLStyleElement | null,
  root: HTMLElement | null,
): void {
  const remaining =
    typeof document !== 'undefined' && typeof document.querySelectorAll === 'function'
      ? document.querySelectorAll('.telemetry-wall-panel').length
      : 0;
  if (remaining === 0) {
    const styleNode =
      injectedStyle ??
      (typeof document !== 'undefined' && typeof document.head?.querySelector === 'function'
        ? (document.head.querySelector(
            `[data-testid=${TELEMETRY_WALL_STYLE_TESTID}]`,
          ) as HTMLStyleElement | null)
        : null) ??
      (typeof root?.querySelector === 'function'
        ? (root.querySelector(`[data-testid=${TELEMETRY_WALL_STYLE_TESTID}]`) as HTMLStyleElement | null)
        : null);
    detachNode(styleNode);
  }
}
