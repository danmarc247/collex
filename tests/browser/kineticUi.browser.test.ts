import gsap from 'gsap';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { animateStreakPulse, animateTitleScreen } from '../../src/engine/gsapUi';
import { isReducedMotion } from '../../src/engine/reducedMotion';
import { createDialog } from '../../src/game/hud/dialog';
import '../../src/game/hud/hud.css';

let host: HTMLElement;
let originalUrl: string;

beforeEach(() => {
  originalUrl = window.location.href;
  host = document.createElement('div');
  host.className = 'hud';
  document.body.append(host);
});

afterEach(() => {
  if (window.location.href !== originalUrl) window.history.replaceState(null, '', originalUrl);
  gsap.killTweensOf('*');
  host.remove();
});

function titleScreen(): { root: HTMLElement; logo: HTMLElement } {
  const root = document.createElement('section');
  root.className = 'dlg dlg-title-screen';
  const logo = document.createElement('h1');
  logo.className = 'logo';
  logo.textContent = 'COLLEX';
  const tagline = document.createElement('p');
  tagline.className = 'tagline';
  tagline.textContent = 'SIGNAL LOSS';
  const menu = document.createElement('div');
  menu.className = 'menu-buttons';
  const start = document.createElement('button');
  start.textContent = 'START';
  menu.append(start);
  root.append(logo, tagline, menu);
  host.append(root);
  return { root, logo };
}

describe('Kinetic editorial UI', () => {
  test('Character split accessibility and idempotence', () => {
    expect(isReducedMotion()).toBe(false);
    const { root, logo } = titleScreen();
    animateTitleScreen(root);
    const first = Array.from(logo.querySelectorAll<HTMLElement>('.gsap-char'));
    expect(first).toHaveLength('COLLEX'.length);
    animateTitleScreen(root);
    const second = Array.from(logo.querySelectorAll<HTMLElement>('.gsap-char'));
    expect(second).toHaveLength(first.length);
    expect(second.every((c, i) => c === first[i])).toBe(true);
    for (const c of second) expect(c.getAttribute('aria-hidden')).toBe('true');
    expect(logo.getAttribute('aria-label')).toBe('COLLEX');
    expect(logo.textContent).toBe('COLLEX');
  });

  // Guards the per-element kill in src/engine/gsapUi.ts: one killTweensOf call with a list of several
  // targets left the first open's tween alive through a close and reopen.
  test('Rapid dialog toggle kills prior tweens', () => {
    expect(isReducedMotion()).toBe(false);
    const dlg = createDialog({ title: 'PAUSE', testid: 'kinetic-dlg', labelId: 'kinetic-dlg-title' });
    const button = document.createElement('button');
    button.textContent = 'RESUME';
    const menu = document.createElement('div');
    menu.className = 'menu-buttons';
    menu.append(button);
    dlg.body.append(menu);
    host.append(dlg.el);

    dlg.setOpen(true);
    const firstTweens = gsap.getTweensOf(dlg.el);
    expect(firstTweens.length).toBeGreaterThan(0);
    dlg.setOpen(false);
    dlg.setOpen(true);

    // The first-open tweens are dead; exactly one fresh reveal tween drives the dialog.
    const liveTweens = gsap.getTweensOf(dlg.el);
    for (const t of firstTweens) expect(liveTweens).not.toContain(t);
    expect(gsap.getTweensOf(dlg.el)).toHaveLength(1);

    // Drive every remaining tween and CSS animation to its end: nothing may be left stuck.
    for (const t of gsap.getTweensOf([dlg.el, dlg.titleEl, button])) t.progress(1);
    for (const a of dlg.el.getAnimations()) a.finish();
    const cs = getComputedStyle(dlg.el);
    expect(cs.opacity).toBe('1');
    expect(dlg.el.style.transform).toBe('');
    expect(cs.transform).toBe('none');
    expect(cs.scale).toBe('none');
    // The CSS settle keeps its end value `translate: 0 0`; that is no offset.
    expect(['none', '0px']).toContain(cs.translate);
    expect(getComputedStyle(button).opacity).toBe('1');
    expect(button.style.transform).toBe('');
  });

  test('Micro-glitch suppressed under reduced motion', () => {
    const make = () => {
      const dlg = createDialog({
        title: 'PAUSE',
        testid: 'kinetic-rm',
        labelId: `kinetic-rm-${host.children.length}`,
      });
      const btn = document.createElement('button');
      btn.className = 'btn';
      btn.textContent = 'RESUME';
      dlg.body.append(btn);
      host.append(dlg.el);
      return { dlg, btn };
    };
    // Control: without the class the settle animation is declared.
    const control = make();
    control.dlg.el.hidden = false;
    expect(getComputedStyle(control.dlg.el).animationName).toBe('collex-menu-glitch-in');
    control.dlg.el.remove();

    host.classList.add('reduced-motion');
    const { dlg, btn } = make();
    dlg.el.hidden = false;
    const cs = getComputedStyle(dlg.el);
    expect(cs.animationName).toBe('none');
    expect(dlg.el.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(btn).transitionDuration).toBe('0s');
    expect(getComputedStyle(btn).transitionProperty).toBe('none');
    // Hover state (focus-visible shares the rule) adds no text-shadow micro-glitch either.
    btn.focus();
    expect(getComputedStyle(btn).textShadow).toBe('none');
  });

  // The spec says 190 ms. An uncommitted edit of hud.css by another agent sets 160 ms; this test fails
  // in a working tree that has that edit until spec and stylesheet agree.
  test('Micro-glitch settle lasts 190 ms outside reduced motion', () => {
    const dlg = createDialog({ title: 'PAUSE', testid: 'kinetic-dur', labelId: 'kinetic-dur-title' });
    host.append(dlg.el);
    dlg.el.hidden = false;
    expect(getComputedStyle(dlg.el).animationDuration).toBe('0.19s');
  });

  test('Streak pulse snaps to scale 1 in test mode', () => {
    window.history.replaceState(null, '', '?test=1');
    expect(isReducedMotion()).toBe(true);
    const el = document.createElement('div');
    host.append(el);
    gsap.set(el, { scale: 1.24 });
    animateStreakPulse(el);
    expect(gsap.getTweensOf(el)).toHaveLength(0);
    expect(gsap.getProperty(el, 'scale')).toBe(1);
    expect(el.style.filter).toBe('brightness(1)');
  });
});
