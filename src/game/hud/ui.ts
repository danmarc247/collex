/** UI factory: buttons with sounds, aria-disabled handling and stable focus keys. */
import { createDenialShake, createRafDriver } from '../../engine/denialShake';
import { isReducedMotion } from '../../engine/reducedMotion';
import { h, setAttr, toggleClass } from './dom';
import type { HudIntents } from './state';

/** Duration (ms) for visual denial feedback (`data-denied` / `.is-denied` and shake). */
export const DENIAL_FEEDBACK_MS = 180;

const denialShake = createDenialShake({ durationMs: DENIAL_FEEDBACK_MS });
const elementKeys = new WeakMap<HTMLElement, string>();
const clearTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();
const activeShakes = new Map<string, HTMLElement>();
let nextElementId = 1;

function keyFor(el: HTMLElement): string {
  let key = elementKeys.get(el);
  if (!key) {
    key = `ui-deny-${nextElementId++}`;
    elementKeys.set(el, key);
  }
  return key;
}

function setDenialTransform(el: HTMLElement, px: number | null): void {
  const style = (el as { style?: CSSStyleDeclaration }).style;
  if (!style) return;
  if (px === null) {
    if (typeof style.removeProperty === 'function') style.removeProperty('transform');
    else style.transform = '';
    return;
  }
  const value = `translate3d(${px.toFixed(2)}px, 0, 0)`;
  if (typeof style.setProperty === 'function') style.setProperty('transform', value);
  else style.transform = value;
}

function checkReducedMotion(el: HTMLElement): boolean {
  if (typeof window === 'undefined') return true;
  if (typeof el.closest === 'function') return isReducedMotion(el);
  if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
    return isReducedMotion();
  }
  if (new URLSearchParams(window.location?.search ?? '').get('test') === '1') return true;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

const rafDriver = createRafDriver((dtMs) => {
  denialShake.step(dtMs);
  for (const [key, el] of [...activeShakes.entries()]) {
    if (denialShake.isActive(key)) {
      setDenialTransform(el, denialShake.offsetPx(key));
    } else {
      setDenialTransform(el, null);
      activeShakes.delete(key);
    }
  }
  return activeShakes.size > 0;
});

/**
 * Triggers visual denial feedback (`data-denied="true"` + `.is-denied` for `180 ms`,
 * paired with a damped horizontal shake unless reduced motion is active).
 */
export function triggerDenialFeedback(el: HTMLElement): void {
  const key = keyFor(el);
  const prevTimer = clearTimers.get(el);
  if (prevTimer !== undefined) clearTimeout(prevTimer);

  setAttr(el, 'data-denied', 'true');
  toggleClass(el, 'is-denied', true);

  const reduced = checkReducedMotion(el);
  if (reduced) {
    denialShake.trigger(key, { instant: true });
    activeShakes.delete(key);
    setDenialTransform(el, null);
    if (activeShakes.size === 0) rafDriver.stop();
  } else {
    denialShake.trigger(key, { instant: false });
    activeShakes.set(key, el);
    setDenialTransform(el, denialShake.offsetPx(key));
    rafDriver.start();
  }

  const timer = setTimeout(() => {
    if (clearTimers.get(el) !== timer) return;
    clearTimers.delete(el);
    setAttr(el, 'data-denied', null);
    toggleClass(el, 'is-denied', false);
    denialShake.cancel(key);
    activeShakes.delete(key);
    setDenialTransform(el, null);
    if (activeShakes.size === 0) rafDriver.stop();
  }, DENIAL_FEEDBACK_MS);
  clearTimers.set(el, timer);
}

/** Answers an action that cannot be done: the refusal sound and the pulse on its control. */
export function refuse(el: HTMLElement, sound?: (name: 'deny') => void): void {
  sound?.('deny');
  triggerDenialFeedback(el);
}

export interface ButtonOpts {
  key?: string;
  testid?: string;
  cls?: string;
  /** Looks and acts disabled, but stays focusable and plays the deny sound. */
  disabled?: boolean;
  label?: string;
  title?: string;
  sound?: 'click' | 'equip' | 'tab' | 'open' | 'close';
}

export interface Ui {
  button(text: string, onClick: () => void, opts?: ButtonOpts): HTMLButtonElement;
  sound: HudIntents['uiSound'];
}

/** `signal` ends the hover sound of `root`. */
export function createUi(intents: HudIntents, root?: HTMLElement, signal?: AbortSignal): Ui {
  // Capture once for the whole HUD, including controls made outside this factory.
  const hover = (button: HTMLButtonElement) => {
    if (!button.disabled && button.getAttribute('aria-disabled') !== 'true') intents.uiSound('hover');
  };
  root?.addEventListener(
    'mouseenter',
    (event) => {
      if (event.target instanceof HTMLButtonElement) hover(event.target);
    },
    { capture: true, signal },
  );
  return {
    sound: (n) => intents.uiSound(n),
    button(text, onClick, opts = {}) {
      const b = h('button', {
        type: 'button',
        class: `btn ${opts.cls ?? ''}`.trim(),
        'data-key': opts.key,
        'data-testid': opts.testid,
        'aria-label': opts.label,
        title: opts.title,
        'aria-disabled': opts.disabled ? 'true' : undefined,
        text,
      });
      if (!root) b.addEventListener('mouseenter', () => hover(b));
      b.addEventListener('click', () => {
        const ariaDisabled = b.getAttribute('aria-disabled');
        const isDisabled = ariaDisabled === 'true' || (ariaDisabled === null && opts.disabled === true);
        if (isDisabled) {
          refuse(b, intents.uiSound);
          return;
        }
        intents.uiSound(opts.sound ?? 'click');
        onClick();
      });
      return b;
    },
  };
}
