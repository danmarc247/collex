/** Unified keyboard and gamepad navigation dispatcher for HUD menus, panels, and modals. */

import type { LegacyMenuAction, MenuAction } from '../../engine/menuPad';
import { focusables } from './dom';
import { tabIndexFor } from './tabKeys';

export type NavScroll = { readonly x: number; readonly y: number };
export type NavHandler = (action: MenuAction | null, scroll?: NavScroll) => boolean | undefined;

const navHandlers = new WeakMap<HTMLElement, NavHandler>();

/** Registers a custom navigation handler scoped to `el`; returns an unregister function. */
export function registerNavHandler(el: HTMLElement, handler: NavHandler): () => void {
  navHandlers.set(el, handler);
  el.setAttribute?.('data-nav-handler', '');
  return () => {
    if (navHandlers.get(el) === handler) {
      navHandlers.delete(el);
      el.removeAttribute?.('data-nav-handler');
    }
  };
}

function normalizeAction(action: LegacyMenuAction): MenuAction {
  if (action === 'next') return 'down';
  if (action === 'previous') return 'up';
  return action;
}

function hasVisibleRects(el: HTMLElement): boolean {
  return typeof el.getClientRects === 'function' && el.getClientRects().length > 0;
}

function visibleFocusables(root: HTMLElement): HTMLElement[] {
  const candidates = focusables(root).filter((e) => !e.closest('[inert]') && !e.matches(':disabled'));
  const laidOut = candidates.filter(hasVisibleRects);
  if (laidOut.length > 0) return laidOut;
  // Unit-test DOM stubs report empty rects for every element; only fall back when none have layout.
  const anyRects = candidates.some((e) => {
    const r = e.getBoundingClientRect?.();
    return r && (r.width > 0 || r.height > 0);
  });
  if (anyRects) return laidOut;
  return candidates.filter((e) => !e.closest('[hidden]') && e.style?.display !== 'none');
}

function handleRange(el: HTMLInputElement, action: MenuAction): boolean {
  const step = Number(el.step) || 0.05;
  const min = el.min !== '' ? Number(el.min) : 0;
  const max = el.max !== '' ? Number(el.max) : 1;
  const cur = Number.isFinite(Number(el.value)) ? Number(el.value) : min;
  let next: number;
  if (action === 'left') next = Math.max(min, cur - step);
  else if (action === 'right') next = Math.min(max, cur + step);
  else if (action === 'activate') next = cur + step > max + 1e-9 ? min : cur + step;
  else return false;
  el.value = String(Number(next.toFixed(6)));
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

function handleSelect(el: HTMLSelectElement, action: MenuAction): boolean {
  const len = el.options?.length ?? 0;
  if (len <= 0) return false;
  let delta = 0;
  if (action === 'left') delta = -1;
  else if (action === 'right' || action === 'activate') delta = 1;
  else return false;
  el.selectedIndex = (Math.max(0, el.selectedIndex) + delta + len) % len;
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

function switchTabInRoot(root: HTMLElement, active: HTMLElement | null, dir: 'tabPrev' | 'tabNext'): boolean {
  const listEl =
    active?.closest?.('[role="tablist"]') ??
    Array.from(root.querySelectorAll<HTMLElement>('[role="tablist"]')).find((el) => !el.closest('[hidden]'));
  if (!listEl) return false;
  const tabs = Array.from(listEl.querySelectorAll<HTMLElement>('[role="tab"]:not([disabled])')).filter(
    (el) => !el.closest('[hidden]'),
  );
  if (tabs.length <= 1) return false;
  const selected = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
  const current = selected >= 0 ? selected : Math.max(0, active ? tabs.indexOf(active) : 0);
  const nextIdx = tabIndexFor(dir === 'tabNext' ? 'ArrowRight' : 'ArrowLeft', current, tabs.length);
  const target = tabs[nextIdx];
  if (!target) return false;
  target.click();
  target.focus({ preventScroll: true });
  return true;
}

function findScrollable(root: HTMLElement, active: HTMLElement | null): HTMLElement | null {
  const isScrollable = (el: HTMLElement): boolean => {
    const style = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
    const oy = style?.overflowY ?? el.style?.overflowY ?? '';
    const ox = style?.overflowX ?? el.style?.overflowX ?? '';
    const vScroll = (oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight;
    const hScroll = (ox === 'auto' || ox === 'scroll') && el.scrollWidth > el.clientWidth;
    return vScroll || hScroll;
  };
  let cur: HTMLElement | null = active;
  while (cur && root.contains(cur)) {
    if (isScrollable(cur)) return cur;
    if (cur === root) break;
    cur = cur.parentElement;
  }
  const regions = Array.from(root.querySelectorAll<HTMLElement>('[role="region"], *'));
  return regions.find((el) => !el.closest('[hidden]') && isScrollable(el)) ?? null;
}

function scrollRegion(root: HTMLElement, active: HTMLElement | null, scroll: NavScroll): void {
  if (Math.abs(scroll.x) <= 0 && Math.abs(scroll.y) <= 0) return;
  const target = findScrollable(root, active);
  if (!target) return;
  const dx = scroll.x * 18;
  const dy = scroll.y * 18;
  if (typeof target.scrollBy === 'function') target.scrollBy({ left: dx, top: dy });
  else {
    target.scrollLeft += dx;
    target.scrollTop += dy;
  }
}

function pickSpatialNeighbor(
  list: readonly HTMLElement[],
  current: HTMLElement,
  dir: 'up' | 'down' | 'left' | 'right',
): HTMLElement | null {
  const ar = current.getBoundingClientRect?.();
  if (!ar || (ar.width === 0 && ar.height === 0)) return null;
  const ax = ar.left + ar.width / 2;
  const ay = ar.top + ar.height / 2;
  let best: HTMLElement | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  let bestAligned: HTMLElement | null = null;
  let bestAlignedScore = Number.POSITIVE_INFINITY;
  for (const cand of list) {
    if (cand === current) continue;
    const cr = cand.getBoundingClientRect?.();
    if (!cr || (cr.width === 0 && cr.height === 0)) continue;
    const dx = cr.left + cr.width / 2 - ax;
    const dy = cr.top + cr.height / 2 - ay;
    const vertical = dir === 'up' || dir === 'down';
    const valid = dir === 'up' ? dy < -1 : dir === 'down' ? dy > 1 : dir === 'left' ? dx < -1 : dx > 1;
    if (!valid) continue;
    const primary = vertical ? Math.abs(dy) : Math.abs(dx);
    const cross = vertical ? Math.abs(dx) : Math.abs(dy);
    const span = vertical ? Math.max(ar.width, cr.width) : Math.max(ar.height, cr.height);
    const score = primary + cross * 2.5;
    if (cross <= span * 1.1 && score < bestAlignedScore) {
      bestAlignedScore = score;
      bestAligned = cand;
    }
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return bestAligned ?? best;
}

function invokeRegisteredHandlers(
  root: HTMLElement,
  active: HTMLElement | null,
  action: MenuAction | null,
  scroll?: NavScroll,
): boolean {
  let cur: HTMLElement | null = active && root.contains(active) ? active : null;
  while (cur) {
    const fn = navHandlers.get(cur);
    if (fn?.(action, scroll) === true) return true;
    if (cur === root) break;
    cur = cur.parentElement;
  }
  if (!active || !root.contains(active)) {
    const rootFn = navHandlers.get(root);
    if (rootFn?.(action, scroll) === true) return true;
  }
  // Check visible scoped descendants (e.g. controlsScreen inside Settings) for modal sub-states.
  const scoped = root.querySelectorAll<HTMLElement>('[data-nav-handler]');
  for (const el of scoped) {
    if (el.hidden || el.closest('[hidden]')) continue;
    const fn = navHandlers.get(el);
    if (fn?.(action, scroll) === true) return true;
  }
  return false;
}

function focusElement(target: HTMLElement): void {
  target.focus({ preventScroll: true });
  target.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
}

/** Dispatches a gamepad/keyboard menu action and optional right-stick scroll vector into `root`. */
export function dispatchMenuAction(
  root: HTMLElement | null,
  action: LegacyMenuAction | null,
  back: () => void,
  scroll?: NavScroll,
): void {
  const saveNotice =
    typeof document !== 'undefined'
      ? document.querySelector<HTMLDialogElement>('dialog.save-notice[open]')
      : null;
  const scope = saveNotice ?? root;
  if (!scope || scope.hidden) return;
  const active = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
  const norm = action ? normalizeAction(action) : null;

  if (scroll) scrollRegion(scope, active, scroll);
  if (!norm) return;

  if (saveNotice) {
    if (norm === 'back') {
      if (saveNotice.dataset.locked !== 'true') saveNotice.close();
      return;
    }
  } else if (invokeRegisteredHandlers(scope, active, norm, scroll)) {
    return;
  }

  if (norm === 'back' || norm === 'pause') {
    back();
    return;
  }
  if (norm === 'tabPrev' || norm === 'tabNext') {
    switchTabInRoot(scope, active, norm);
    return;
  }
  if (
    norm === 'actionX' ||
    norm === 'actionY' ||
    norm === 'zoomIn' ||
    norm === 'zoomOut' ||
    norm === 'toggleInventory'
  ) {
    return;
  }

  if (active && scope.contains(active)) {
    if (active.tagName === 'INPUT' && (active as HTMLInputElement).type === 'range') {
      if (handleRange(active as HTMLInputElement, norm)) return;
    } else if (active.tagName === 'SELECT') {
      if (handleSelect(active as HTMLSelectElement, norm)) return;
    }
  }

  const list = visibleFocusables(scope);
  if (!list.length) return;
  const index = active ? list.indexOf(active) : -1;

  if (norm === 'activate') {
    if (index >= 0) list[index]?.click();
    else {
      const first = list[0];
      if (first) {
        focusElement(first);
        if (list.length === 1) first.click();
      }
    }
    return;
  }

  if (index < 0) {
    const first = list[0];
    if (first) focusElement(first);
    return;
  }
  const current = list[index] as HTMLElement;
  const sequential = action === 'next' || action === 'previous';
  const spatial = sequential ? null : pickSpatialNeighbor(list, current, norm);
  const delta = norm === 'down' || norm === 'right' ? 1 : -1;
  const target = spatial ?? list[(index + delta + list.length) % list.length];
  if (target) focusElement(target);
}
