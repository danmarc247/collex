/** Adds the style sheet once per page, and removes it with the last panel. */

import { CALIBRATION_BENCH_CSS, CALIBRATION_BENCH_STYLE_TESTID } from './styles';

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
  if (!host || typeof host.append !== 'function') return null;

  const existing =
    typeof host.querySelector === 'function'
      ? (host.querySelector(`[data-testid=${CALIBRATION_BENCH_STYLE_TESTID}]`) as HTMLStyleElement | null)
      : null;
  if (existing) return existing;

  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-testid', CALIBRATION_BENCH_STYLE_TESTID);
  styleEl.textContent = CALIBRATION_BENCH_CSS;
  host.append(styleEl);
  return styleEl;
}

/** Removes the style sheet when no panel is left; `injectedStyle` is the node `mountScopedStyle` returned. */
export function removeStyleWithLastPanel(
  injectedStyle: HTMLStyleElement | null,
  root: HTMLElement | null,
): void {
  const remaining =
    typeof document !== 'undefined' && typeof document.querySelectorAll === 'function'
      ? document.querySelectorAll('.calibration-bench-panel').length
      : 0;
  if (remaining === 0) {
    const styleNode =
      injectedStyle ??
      (typeof document !== 'undefined' && typeof document.head?.querySelector === 'function'
        ? (document.head.querySelector(
            `[data-testid=${CALIBRATION_BENCH_STYLE_TESTID}]`,
          ) as HTMLStyleElement | null)
        : null) ??
      (typeof root?.querySelector === 'function'
        ? (root.querySelector(`[data-testid=${CALIBRATION_BENCH_STYLE_TESTID}]`) as HTMLStyleElement | null)
        : null);
    detachNode(styleNode);
  }
}
