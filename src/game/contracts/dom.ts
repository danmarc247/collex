/** Tiny DOM helpers: element factory, patch-only setters, SVG factory, focus utilities. */

type Attrs = Record<string, string | number | boolean | null | undefined>;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: (Node | string | null | undefined | false)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'text') el.textContent = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c);
  }
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
export function svg(tag: string, attrs: Attrs = {}, ...children: SVGElement[]): SVGElement {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    el.setAttribute(k, String(v));
  }
  for (const c of children) el.append(c);
  return el;
}

/** Set text only when it changed. */
export function setText(el: Node, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

export function setAttr(el: Element, name: string, value: string | null): void {
  if (value === null) {
    if (el.hasAttribute(name)) el.removeAttribute(name);
  } else if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

export function setStyle(el: HTMLElement, prop: string, value: string): void {
  if (el.style.getPropertyValue(prop) !== value) el.style.setProperty(prop, value);
}

export function setHidden(el: HTMLElement, hidden: boolean): void {
  if (el.hidden === hidden) return;
  el.hidden = hidden;
  if (hidden) releaseFocusNextFrame(el);
}

/**
 * The browser takes the focus out of a hidden element at the next frame, but not while its closing
 * motion (`screenMotion.css`) still displays it. This does the same at the same moment, so a closing
 * panel gets no key presses.
 */
function releaseFocusNextFrame(el: HTMLElement): void {
  if (typeof document === 'undefined' || typeof requestAnimationFrame !== 'function') return;
  if (typeof el.contains !== 'function' || !el.contains(document.activeElement)) return;
  requestAnimationFrame(() => {
    const active = document.activeElement;
    if (el.hidden && active instanceof HTMLElement && el.contains(active)) active.blur();
  });
}

export function toggleClass(el: Element, cls: string, on: boolean): void {
  if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on);
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

const FOCUSABLE =
  'summary, button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

export function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (e) => !e.closest('[hidden]') && (e.tagName === 'SUMMARY' || !e.closest('details:not([open])')),
  );
}

/** The element marked with `data-autofocus`, or else the first one that takes focus. */
export function focusFirst(root: HTMLElement): void {
  const list = focusables(root);
  const first = list.find((e) => e.dataset?.autofocus !== undefined) ?? list[0];
  if (first) first.focus({ preventScroll: true });
  else root.focus({ preventScroll: true });
}

/** Keep Tab focus inside `root`. Call from a keydown handler. */
export function trapTab(root: HTMLElement, e: KeyboardEvent): void {
  if (e.key !== 'Tab') return;
  const list = focusables(root);
  if (list.length === 0) {
    e.preventDefault();
    return;
  }
  const first = list[0] as HTMLElement;
  const last = list[list.length - 1] as HTMLElement;
  const active = document.activeElement;
  if (e.shiftKey && (active === first || !root.contains(active))) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (active === last || !root.contains(active))) {
    e.preventDefault();
    first.focus();
  }
}
