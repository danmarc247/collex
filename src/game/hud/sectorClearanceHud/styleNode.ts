/**
 * Adds the shared style sheet once per page and removes it with the last of both widgets; shows and hides a widget.
 */

import { setAttr, setHidden, setStyle } from '../dom';
import { detachNode, mountScopedStyle } from '../scopedStyle';
import { SECTOR_CLEARANCE_HUD_CSS, STYLE_TESTID } from './styles';

export const mountClearanceStyle = (root?: HTMLElement | null): HTMLStyleElement | null =>
  mountScopedStyle(STYLE_TESTID, SECTOR_CLEARANCE_HUD_CSS, root);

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
