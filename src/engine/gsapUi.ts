/**
 * GSAP 3.15.1 Kinetic Typography & Editorial UI Choreography (`gsap`).
 *
 * Restraint rules:
 *  - Pure Swiss-editorial + cyberpunk-telemetry motion: fast logarithmic `expo.out` / `power4.out`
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

/** Kinetic header + staggered controls for any modal dialog (pause, death, vendor, inventory, debug). */
export function animateDialogReveal(dialogEl: HTMLElement): void {
  markUsed('gsap');
  if (isReducedMotion()) return;
  if (dialogEl.classList.contains('dlg-title-screen')) {
    animateTitleScreen(dialogEl);
    return;
  }
  const title = dialogEl.querySelector<HTMLElement>('.dlg-title');
  const buttons = Array.from(dialogEl.querySelectorAll<HTMLElement>('.menu-buttons > button')).slice(0, 8);

  killTweens([dialogEl, title, ...buttons]);
  // The dialog also runs the CSS settle `collex-menu-glitch-in`, which animates `translate`. gsap folds
  // whatever `translate` it finds into its own inline transform when it starts, and again when
  // `clearProps` runs, so both left the keyframe's offset behind as an inline style. Pin x here and
  // remove the inline transform by hand at the end instead.
  gsap.fromTo(
    dialogEl,
    { opacity: 0, x: 0, y: 8, scale: 0.99 },
    {
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      duration: 0.32,
      ease: 'expo.out',
      onComplete: () => {
        for (const prop of ['transform', 'translate', 'rotate', 'scale']) dialogEl.style.removeProperty(prop);
      },
    },
  );
  if (title) {
    gsap.fromTo(
      title,
      { opacity: 0, letterSpacing: '0.32em' },
      { opacity: 1, letterSpacing: '0.14em', duration: 0.44, ease: 'expo.out', clearProps: 'letterSpacing' },
    );
  }
  if (buttons.length > 0) {
    gsap.fromTo(
      buttons,
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.36, stagger: 0.045, ease: 'power3.out', clearProps: 'transform' },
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

/** Snappy kinetic counter pop when kill streak climbs. */
export function animateStreakPulse(el: HTMLElement): void {
  markUsed('gsap');
  if (isReducedMotion()) {
    // Skipping the tween must not skip the end state: the counter rests at scale 1 at once.
    gsap.killTweensOf(el);
    gsap.set(el, { scale: 1, filter: 'brightness(1)' });
    return;
  }
  gsap.killTweensOf(el);
  gsap.fromTo(
    el,
    { scale: 1.24, filter: 'brightness(1.35)' },
    { scale: 1, filter: 'brightness(1)', duration: 0.32, ease: 'power3.out', clearProps: 'transform,filter' },
  );
}
