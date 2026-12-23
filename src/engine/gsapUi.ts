/**
 * GSAP 3.15.1 Kinetic Typography & Editorial UI Choreography (`gsap`).
 *
 * Restraint rules:
 *  - Pure Swiss-editorial + industrial telemetry motion: fast logarithmic `expo.out` / `power4.out`
 *    curves, crisp tracking collapses, and staggered reveals — never bouncy or noisy.
 *  - Skips animation automatically under `prefers-reduced-motion` or `?test=1` (deterministic E2E).
 *  - Always kills prior tweens on the same target so rapid menu toggles never stack or glitch.
 */
import gsap from 'gsap';
import { markUsed } from './libraryRegistry';
import { isReducedMotion } from './reducedMotion';

/** Splits a heading's text once into inline-block character spans for crisp kinetic staggers. */
function splitChars(el: HTMLElement): HTMLElement[] {
  if (el.dataset.gsapSplit === '1') {
    return Array.from(el.querySelectorAll<HTMLElement>('.gsap-char'));
  }
  const text = el.textContent ?? '';
  el.dataset.gsapSplit = '1';
  el.setAttribute('aria-label', text);
  el.textContent = '';
  const chars: HTMLElement[] = [];
  for (const ch of text) {
    const span = document.createElement('span');
    span.className = 'gsap-char';
    span.setAttribute('aria-hidden', 'true');
    span.style.display = 'inline-block';
    span.style.willChange = 'transform, opacity';
    span.textContent = ch === ' ' ? '\u00a0' : ch;
    el.append(span);
    chars.push(span);
  }
  return chars;
}

/** Choreographed title-screen reveal: wave glyph -> split Bodoni Moda logo -> tagline -> menu buttons. */
export function animateTitleScreen(root: HTMLElement): void {
  markUsed('gsap');
  if (isReducedMotion()) return;
  const glyph = root.querySelector<HTMLElement>('.wave-glyph');
  const logo = root.querySelector<HTMLElement>('.logo');
  const tagline = root.querySelector<HTMLElement>('.tagline');
  const buttons = Array.from(root.querySelectorAll<HTMLElement>('.menu-buttons > button'));
  const footer = Array.from(root.querySelectorAll<HTMLElement>('.muted.small, .build-label'));

  killTweens([root, glyph, logo, tagline, ...buttons, ...footer]);
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });

  if (glyph) {
    tl.fromTo(
      glyph,
      { opacity: 0, scaleX: 0.4, y: -6 },
      { opacity: 1, scaleX: 1, y: 0, duration: 0.55 },
      0.04,
    );
  }
  if (logo) {
    const chars = splitChars(logo);
    killTweens(chars);
    tl.fromTo(
      chars,
      { opacity: 0, y: 18, filter: 'blur(4px)' },
      {
        opacity: 1,
        y: 0,
        filter: 'blur(0px)',
        duration: 0.72,
        stagger: 0.045,
        clearProps: 'filter,willChange',
      },
      0.1,
    );
  }
  if (tagline) {
    tl.fromTo(
      tagline,
      { opacity: 0, letterSpacing: '0.38em', y: 6 },
      { opacity: 1, letterSpacing: '0.18em', y: 0, duration: 0.65, clearProps: 'letterSpacing' },
      0.28,
    );
  }
  if (buttons.length > 0) {
    tl.fromTo(
      buttons,
      { opacity: 0, x: -12 },
      { opacity: 1, x: 0, duration: 0.48, stagger: 0.065, clearProps: 'transform' },
      0.36,
    );
  }
  if (footer.length > 0) {
    tl.fromTo(footer, { opacity: 0 }, { opacity: 1, duration: 0.45, stagger: 0.05 }, 0.5);
  }
}

/**
 * Ends every tween of each element. One call per element on purpose: gsap ends a tween outright only
 * when the targets passed are exactly the tween's own. Given a longer list it strips properties one by
 * one and can leave the tween alive, so a quick close and reopen kept the first reveal running.
 */
function killTweens(targets: readonly (Element | null | undefined)[]): void {
  for (const target of targets) if (target) gsap.killTweensOf(target);
}

/** Cancels any running dialog reveal tween cleanly on close so hidden dialogs never linger. */
export function cancelDialogReveal(dialogEl: HTMLElement): void {
  if (!dialogEl) return;
  const title =
    typeof dialogEl.querySelector === 'function' ? dialogEl.querySelector<HTMLElement>('.dlg-title') : null;
  const buttons =
    typeof dialogEl.querySelectorAll === 'function'
      ? Array.from(dialogEl.querySelectorAll<HTMLElement>('.menu-buttons > button')).slice(0, 8)
      : [];
  const lines =
    typeof dialogEl.querySelectorAll === 'function'
      ? Array.from(dialogEl.querySelectorAll<HTMLElement>('.story-line'))
      : [];
  const choices =
    typeof dialogEl.querySelectorAll === 'function'
      ? Array.from(dialogEl.querySelectorAll<HTMLElement>('.story-choice'))
      : [];
  killTweens([dialogEl, title, ...buttons, ...lines, ...choices]);
  for (const el of [dialogEl, title, ...buttons, ...lines, ...choices]) {
    if (el?.style && typeof el.style.removeProperty === 'function') {
      for (const prop of ['opacity', 'transform', 'translate', 'rotate', 'scale', 'letter-spacing']) {
        el.style.removeProperty(prop);
      }
    }
  }
}

function isMotionReducedFor(el?: HTMLElement | null): boolean {
  if (isReducedMotion()) return true;
  if (el && typeof el.closest === 'function') return isReducedMotion(el);
  return false;
}

/** Kinetic header + staggered controls for any modal dialog (pause, death, vendor, inventory, debug). */
export function animateDialogReveal(dialogEl: HTMLElement): void {
  markUsed('gsap');
  if (!dialogEl || isMotionReducedFor(dialogEl)) return;
  if (dialogEl.classList?.contains('dlg-title-screen')) {
    animateTitleScreen(dialogEl);
    return;
  }
  const title =
    typeof dialogEl.querySelector === 'function' ? dialogEl.querySelector<HTMLElement>('.dlg-title') : null;
  const buttons =
    typeof dialogEl.querySelectorAll === 'function'
      ? Array.from(dialogEl.querySelectorAll<HTMLElement>('.menu-buttons > button')).slice(0, 8)
      : [];

  killTweens([dialogEl, title, ...buttons]);
  // Animate opacity only on the dialog container so CSS `transform: translate(-50%, -50%)`
  // is never overwritten or shifted while the user clicks controls inside the dialog.
  gsap.fromTo(
    dialogEl,
    { opacity: 0 },
    {
      opacity: 1,
      duration: 0.18,
      ease: 'expo.out',
      clearProps: 'opacity',
    },
  );
  if (title) {
    gsap.fromTo(
      title,
      { opacity: 0, letterSpacing: '0.26em' },
      {
        opacity: 1,
        letterSpacing: '0.14em',
        duration: 0.18,
        ease: 'expo.out',
        clearProps: 'letterSpacing,opacity',
      },
    );
  }
  if (buttons.length > 0) {
    gsap.fromTo(
      buttons,
      { opacity: 0, y: 6 },
      {
        opacity: 1,
        y: 0,
        duration: 0.16,
        stagger: { amount: 0.03 },
        ease: 'expo.out',
        clearProps: 'transform,opacity',
      },
    );
  }
}

/** Staggered kinetic entrance for conversation dialogue lines and choice buttons. */
export function animateConversationLines(dialogEl: HTMLElement): void {
  markUsed('gsap');
  if (!dialogEl || isMotionReducedFor(dialogEl)) return;
  const lines =
    typeof dialogEl.querySelectorAll === 'function'
      ? Array.from(dialogEl.querySelectorAll<HTMLElement>('.story-line'))
      : [];
  const choices =
    typeof dialogEl.querySelectorAll === 'function'
      ? Array.from(dialogEl.querySelectorAll<HTMLElement>('.story-choice'))
      : [];
  killTweens([...lines, ...choices]);
  if (lines.length > 0) {
    gsap.fromTo(
      lines,
      { opacity: 0, y: 6 },
      {
        opacity: 1,
        y: 0,
        duration: 0.2,
        stagger: 0.04,
        ease: 'expo.out',
        clearProps: 'transform,opacity',
      },
    );
  }
  if (choices.length > 0) {
    gsap.fromTo(
      choices,
      { opacity: 0, x: -8 },
      {
        opacity: 1,
        x: 0,
        duration: 0.18,
        delay: Math.min(0.14, lines.length * 0.035),
        stagger: 0.03,
        ease: 'expo.out',
        clearProps: 'transform,opacity',
      },
    );
  }
}

/** Editorial tracking-collapse entrance for the Zone Place Name banner. */
export function animatePlaceBanner(el: HTMLElement): void {
  markUsed('gsap');
  if (isReducedMotion()) return;
  const name = el.querySelector<HTMLElement>('.place-name');
  const depth = el.querySelector<HTMLElement>('.place-depth');
  killTweens([el, name, depth]);
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.fromTo(el, { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.55, clearProps: 'transform' }, 0);
  if (name) {
    tl.fromTo(
      name,
      { letterSpacing: '0.44em' },
      { letterSpacing: '0.2em', duration: 0.72, clearProps: 'letterSpacing' },
      0,
    );
  }
  if (depth && !depth.hidden) {
    tl.fromTo(
      depth,
      { opacity: 0, y: 4 },
      { opacity: 1, y: 0, duration: 0.45, clearProps: 'transform' },
      0.14,
    );
  }
}

export function cancelStreakPulse(el: HTMLElement): void {
  gsap.killTweensOf(el);
}

/** Snappy kinetic counter pop when kill streak climbs. */
export function animateStreakPulse(el: HTMLElement): void {
  markUsed('gsap');
  cancelStreakPulse(el);
  const style = el.style;
  if (isReducedMotion()) {
    // A fresh counter already rests at scale 1. Only reconcile a previous transform if one exists.
    if (style.transform) gsap.set(el, { scale: 1 });
    style.filter = 'brightness(1)';
    return;
  }
  // Both endpoints are known. Let GSAP own timing and cancellation without asking its CSS
  // plugin to measure the dirty HUD for a starting transform on the first kill streak.
  style.transform = 'scale(1.24)';
  style.filter = 'brightness(1.35)';
  gsap.to(el, {
    duration: 0.32,
    ease: 'power3.out',
    onUpdate(this: gsap.core.Tween) {
      const remaining = 1 - this.ratio;
      style.transform = `scale(${1 + 0.24 * remaining})`;
      style.filter = `brightness(${1 + 0.35 * remaining})`;
    },
    onComplete() {
      style.transform = '';
      style.filter = '';
    },
  });
}

/** Crisp <= 180 ms damped horizontal pulse when a disabled or unaffordable action is triggered. */
export function animateDenialShake(el: HTMLElement): void {
  markUsed('gsap');
  if (!el || isMotionReducedFor(el)) return;
  gsap.killTweensOf(el);
  gsap.fromTo(
    el,
    { x: 0 },
    {
      keyframes: { x: [0, -4, 4, -2.5, 1.5, 0], easeEach: 'power2.out' },
      duration: 0.16,
      ease: 'none',
      clearProps: 'transform',
    },
  );
}
