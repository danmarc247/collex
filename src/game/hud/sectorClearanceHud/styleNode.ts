/**
 * Adds the shared style sheet once per page and removes it with the last of both widgets; shows and hides a widget.
 */

import { setAttr, setHidden, setStyle } from '../dom';
import { SECTOR_CLEARANCE_HUD_CSS, STYLE_TESTID } from './styles';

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
    typeof host.querySelector === 'function' ? host.querySelector(`[data-testid=${STYLE_TESTID}]`) : null;
  if (existing) return null;
  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-testid', STYLE_TESTID);
  styleEl.textContent = SECTOR_CLEARANCE_HUD_CSS;
  host.append(styleEl);
  return styleEl;
}

export function cleanupScopedStyleIfUnused(
  injectedStyle: HTMLStyleElement | null,
  fallbackRoot?: HTMLElement | null,
): void {
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
  const remaining =
    document.querySelectorAll('.sector-clearance-hud').length +
    document.querySelectorAll('.sector1-overview').length;
  if (remaining > 0) return;

  const styleNode =
    injectedStyle ??
    (typeof document.head?.querySelector === 'function'
      ? (document.head.querySelector(`[data-testid=${STYLE_TESTID}]`) as HTMLStyleElement | null)
      : null) ??
    (typeof fallbackRoot?.querySelector === 'function'
      ? (fallbackRoot.querySelector(`[data-testid=${STYLE_TESTID}]`) as HTMLStyleElement | null)
      : null);
  detachNode(styleNode);
}

export function applyVisible(el: HTMLElement, visible: boolean): void {
  setHidden(el, !visible);
  setAttr(el, 'data-visible', visible ? 'true' : 'false');
  setAttr(el, 'aria-hidden', visible ? 'false' : 'true');
  setStyle(el, 'display', visible ? 'flex' : 'none');
}
