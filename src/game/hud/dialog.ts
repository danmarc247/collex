/**
 * Dialog shell used by every panel and menu: role="dialog", aria-modal, Tab focus trap,
 * focus moved in on open and restored on close, plus shared modal backdrop and outside-click
 * dismissal helpers.
 */

import { focusFirst, h, setAttr, setHidden, trapTab } from './dom';
import { enterPanel, leavePanel } from './menuMotion';
import { createOutsidePress } from './outsidePress';

export interface Dialog {
  el: HTMLElement;
  body: HTMLElement;
  header: HTMLElement;
  titleEl: HTMLElement;
  isOpen(): boolean;
  setOpen(open: boolean): void;
  setOnBackdropDismiss(fn: (() => void) | null): void;
  dispose(): void;
}

export interface DialogOptions {
  title: string;
  testid: string;
  cls?: string;
  labelId: string;
  onBackdropDismiss?: (() => void) | null;
  backdropEl?: HTMLElement | null;
  /** An entrance of its own instead of the one all panels share. */
  onReveal?: (el: HTMLElement) => void;
}

export interface ModalBackdropOptions {
  onDismiss?: (() => void) | null;
  testid?: string;
}

export interface ModalBackdrop {
  el: HTMLElement;
  isOpen(): boolean;
  setOpen(open: boolean): void;
  setOnDismiss(fn: (() => void) | null): void;
  dispose(): void;
}

export interface BackdropDismissOptions {
  /** Returns whether the dialog is currently open. Defaults to `!dialogEl.hidden`. */
  isOpen?: () => boolean;
  /** Optional shared backdrop element whose direct clicks also dismiss the dialog. */
  backdropEl?: HTMLElement | null;
  /** Optional CSS selector for external elements (e.g. trigger buttons) that should not dismiss. */
  ignoreSelector?: string;
}

export interface FocusSession {
  capture(dialogEl: HTMLElement): void;
  focusInto(dialogEl: HTMLElement): void;
  restore(): void;
  clear(): void;
}

function isFocusableElement(node: unknown): node is HTMLElement {
  if (!node || typeof node !== 'object') return false;
  if (typeof HTMLElement !== 'undefined') return node instanceof HTMLElement;
  return typeof (node as { focus?: unknown }).focus === 'function';
}

function isInsideTarget(root: HTMLElement, target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  if (target === root) return true;
  if (typeof root.contains === 'function') {
    try {
      return root.contains(target as Node);
    } catch {
      return false;
    }
  }
  return false;
}

function matchesIgnoredSelector(target: EventTarget | null, selector: string | undefined): boolean {
  if (!selector || !target || typeof target !== 'object') return false;
  const el = target as { closest?: (s: string) => Element | null };
  if (typeof el.closest !== 'function') return false;
  try {
    return el.closest(selector) !== null;
  } catch {
    return false;
  }
}

/** Captures focus before opening a modal dialog and restores it cleanly on close. */
export function createFocusSession(): FocusSession {
  let returnTo: HTMLElement | null = null;
  return {
    capture(dialogEl) {
      if (typeof document === 'undefined') {
        returnTo = null;
        return;
      }
      const active = document.activeElement;
      returnTo =
        isFocusableElement(active) && active !== document.body && !dialogEl.contains(active) ? active : null;
    },
    focusInto(dialogEl) {
      if (typeof dialogEl.closest === 'function' && typeof dialogEl.focus === 'function') {
        focusFirst(dialogEl);
      }
    },
    restore() {
      const target = returnTo;
      returnTo = null;
      if (target?.isConnected && typeof target.focus === 'function') {
        target.focus({ preventScroll: true });
      }
    },
    clear() {
      returnTo = null;
    },
  };
}

const ARROW_INPUT_TYPES = new Set(['text', 'search', 'range', 'number', 'password', 'email', 'url']);

/** Traps Tab and cycles ArrowUp/ArrowDown focusable controls within a dialog element. */
export function bindDialogKeyboard(el: HTMLElement): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.defaultPrevented) return;
    if (typeof el.closest === 'function') {
      trapTab(el, e);
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const active = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
      if (active) {
        const tag = active.tagName;
        if (
          tag === 'SELECT' ||
          tag === 'TEXTAREA' ||
          (tag === 'INPUT' && ARROW_INPUT_TYPES.has((active as HTMLInputElement).type)) ||
          active.isContentEditable ||
          active.getAttribute?.('contenteditable') === 'true' ||
          active.getAttribute?.('role') === 'region' ||
          active.dataset?.scrollRegion === 'true'
        ) {
          return;
        }
      }
      const items = Array.from(
        el.querySelectorAll<HTMLElement>(
          'summary, button:not([disabled]):not([hidden]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"]), a[href]',
        ),
      ).filter((n) => n.offsetParent !== null);
      if (items.length === 0) return;
      const idx = active ? items.indexOf(active) : -1;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      const next = items[(idx + step + items.length) % items.length];
      if (next && typeof next.focus === 'function') {
        next.focus({ preventScroll: true });
        e.preventDefault();
      }
    }
  };
  el.addEventListener('keydown', onKeyDown);
  return () => {
    if (typeof el.removeEventListener === 'function') {
      el.removeEventListener('keydown', onKeyDown);
    }
  };
}

/**
 * Shared `.dlg-backdrop` element mounted into `root` behind active modal overlays.
 * Clicking directly on the backdrop surface invokes `onDismiss` without leaking listeners.
 */
export function createModalBackdrop(
  root?: HTMLElement | null,
  opts: ModalBackdropOptions = {},
): ModalBackdrop {
  const el = h('div', {
    class: 'dlg-backdrop',
    'data-testid': opts.testid ?? 'dlg-backdrop',
    'aria-hidden': 'true',
    hidden: true,
  });
  setHidden(el, true);
  setAttr(el, 'data-open', 'false');
  root?.append(el);

  let open = false;
  let disposed = false;
  let onDismiss = opts.onDismiss ?? null;

  const onClick = (e: Event) => {
    if (disposed || !open || e.defaultPrevented) return;
    if (e.target !== el) return;
    onDismiss?.();
  };
  el.addEventListener('click', onClick);

  return {
    el,
    isOpen: () => open,
    setOpen(next) {
      if (disposed || next === open) return;
      open = next;
      setHidden(el, !next);
      setAttr(el, 'data-open', next ? 'true' : 'false');
    },
    setOnDismiss(fn) {
      onDismiss = fn;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      open = false;
      setHidden(el, true);
      setAttr(el, 'data-open', 'false');
      if (typeof el.removeEventListener === 'function') {
        el.removeEventListener('click', onClick);
      }
      if (typeof el.remove === 'function') {
        el.remove();
      }
    },
  };
}

/**
 * Binds outside-click / backdrop dismissal for a modal dialog element.
 * Returns a cleanup callback that removes all registered listeners without leaking.
 */
export function bindBackdropDismiss(
  dialogEl: HTMLElement,
  onDismiss: () => void,
  opts: BackdropDismissOptions = {},
): () => void {
  let disposed = false;
  const handledEvents = new WeakSet<Event>();
  const isOpen = opts.isOpen ?? (() => !dialogEl.hidden);

  const listeners = new AbortController();
  const press = createOutsidePress(isOpen, listeners.signal);

  const dismissOnce = (e: Event) => {
    if (disposed || !isOpen() || e.defaultPrevented || handledEvents.has(e)) return;
    if (!press.dismisses(e, dialogEl)) return;
    handledEvents.add(e);
    onDismiss();
  };

  const onDocumentClick = (e: Event) => {
    if (disposed || !isOpen() || e.defaultPrevented) return;
    if (isInsideTarget(dialogEl, e.target)) return;
    if (matchesIgnoredSelector(e.target, opts.ignoreSelector)) return;
    dismissOnce(e);
  };

  const onBackdropClick = (e: Event) => {
    if (disposed || !isOpen() || e.defaultPrevented) return;
    if (e.target !== opts.backdropEl) return;
    dismissOnce(e);
  };

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('click', onDocumentClick, { capture: true, signal: listeners.signal });
  }
  if (opts.backdropEl) {
    opts.backdropEl.addEventListener('click', onBackdropClick);
  }

  return () => {
    if (disposed) return;
    disposed = true;
    listeners.abort();
    if (opts.backdropEl && typeof opts.backdropEl.removeEventListener === 'function') {
      opts.backdropEl.removeEventListener('click', onBackdropClick);
    }
  };
}

export function createDialog(opts: DialogOptions): Dialog {
  const titleEl = h('h2', { class: 'dlg-title', id: opts.labelId, text: opts.title });
  const header = h('div', { class: 'dlg-header' }, titleEl);
  const body = h('div', { class: 'dlg-body' });
  const el = h(
    'section',
    {
      class: `dlg ${opts.cls ?? ''}`.trim(),
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': opts.labelId,
      'data-testid': opts.testid,
      tabindex: -1,
      hidden: true,
    },
    header,
    body,
  );
  let open = false;
  let onBackdropDismiss = opts.onBackdropDismiss ?? null;
  let unbindBackdrop: (() => void) | null = null;
  const focusSession = createFocusSession();
  const unbindKeyboard = bindDialogKeyboard(el);

  const syncBackdropBinding = () => {
    unbindBackdrop?.();
    unbindBackdrop = null;
    if (open && onBackdropDismiss) {
      unbindBackdrop = bindBackdropDismiss(el, () => onBackdropDismiss?.(), {
        isOpen: () => open,
        backdropEl: opts.backdropEl,
      });
    }
  };

  return {
    el,
    body,
    header,
    titleEl,
    isOpen: () => open,
    setOpen(next) {
      if (next === open) return;
      if (next) {
        focusSession.capture(el);
      }
      open = next;
      setHidden(el, !next);
      if (!next) {
        leavePanel(el);
        syncBackdropBinding();
        focusSession.restore();
      } else {
        opts.onReveal ? opts.onReveal(el) : enterPanel(el);
        focusSession.focusInto(el);
        syncBackdropBinding();
      }
    },
    setOnBackdropDismiss(fn) {
      onBackdropDismiss = fn;
      syncBackdropBinding();
    },
    dispose() {
      open = false;
      setHidden(el, true);
      unbindBackdrop?.();
      unbindBackdrop = null;
      unbindKeyboard();
      focusSession.clear();
    },
  };
}

/** Remember which keyed control has focus in `body`; returns a function that restores it after a rebuild. */
export function keepFocus(body: HTMLElement): () => void {
  const a = document.activeElement;
  const key = a instanceof HTMLElement && body.contains(a) ? a.dataset.key : undefined;
  return () => {
    if (!key) return;
    const again = Array.from(body.querySelectorAll<HTMLElement>('[data-key]')).find(
      (e) => e.dataset.key === key,
    );
    if (again && document.activeElement !== again) again.focus({ preventScroll: true });
  };
}
