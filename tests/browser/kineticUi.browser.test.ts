import gsap from 'gsap';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { animateStreakPulse, animateTitleScreen } from '../../src/engine/gsapUi';
import { isReducedMotion } from '../../src/engine/reducedMotion';
import { createPlace, createStreak } from '../../src/game/hud/currencies';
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
  // Scenario: Logo split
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

test('live streak pulse has no style reads, restarts cleanly and releases the counter', () => {
  window.history.replaceState(null, '', '?test=0');
  expect(isReducedMotion()).toBe(false);
  const el = document.createElement('div');
  host.append(el);
  const styles = vi.spyOn(window, 'getComputedStyle');
  try {
    animateStreakPulse(el);
    const tween = gsap.getTweensOf(el)[0];
    expect(tween).toBeDefined();
    tween?.progress(0.5);
    const scale = Number(el.style.transform.slice(6, -1));
    const brightness = Number(el.style.filter.slice(11, -1));
    expect(scale).toBeGreaterThan(1);
    expect(scale).toBeLessThan(1.24);
    expect(brightness).toBeGreaterThan(1);
    expect(brightness).toBeLessThan(1.35);
    animateStreakPulse(el);
    expect(gsap.getTweensOf(el)).toHaveLength(1);
    gsap.getTweensOf(el)[0]?.progress(1);
    expect(el.style.transform).toBe('');
    expect(el.style.filter).toBe('');
    expect(styles.mock.calls.filter(([target]) => target === el)).toHaveLength(0);
  } finally {
    styles.mockRestore();
  }
});

test('a live streak stops immediately on reduced motion and on widget disposal', () => {
  window.history.replaceState(null, '', '?test=0');
  const widget = createStreak();
  const el = widget.el;
  host.append(el);
  animateStreakPulse(el);
  gsap.getTweensOf(el)[0]?.progress(0.5);
  host.classList.add('reduced-motion');
  animateStreakPulse(el);
  expect(gsap.getTweensOf(el)).toHaveLength(0);
  expect(getComputedStyle(el).transform).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
  expect(el.style.filter).toBe('brightness(1)');
  host.classList.remove('reduced-motion');
  animateStreakPulse(el);
  expect(gsap.getTweensOf(el)).toHaveLength(1);
  widget.dispose?.();
  expect(gsap.getTweensOf(el)).toHaveLength(0);
});

test('Banner on zone change: from the hub to a sector the entrance plays once', () => {
  window.history.replaceState(null, '', '?test=0');
  const widget = createPlace();
  host.append(widget.el);
  const show = (scene: string, place: string, depth: number) =>
    widget.update({ scene, place, depth } as Parameters<typeof widget.update>[0]);
  const playing = () => gsap.getTweensOf(widget.el);
  show('hub', 'OUTPOST-04', 0);
  for (const t of playing()) t.progress(1);
  const atHub = playing();
  show('tenement', 'CORRODED NOIR', 1);
  const entrance = playing().filter((t) => !atHub.includes(t));
  expect(entrance).toHaveLength(1);
  // The same place in the next frames starts nothing again.
  show('tenement', 'CORRODED NOIR', 1);
  expect(playing().filter((t) => !atHub.includes(t))).toEqual(entrance);
});

test('Streak below 3: from 1 to 2 the counter stays hidden and nothing pulses', () => {
  window.history.replaceState(null, '', '?test=0');
  const widget = createStreak();
  host.append(widget.el);
  for (const streak of [1, 2]) {
    widget.update({ streak } as Parameters<typeof widget.update>[0]);
    expect(widget.el.hidden).toBe(true);
    expect(gsap.getTweensOf(widget.el)).toHaveLength(0);
  }
  widget.update({ streak: 3 } as Parameters<typeof widget.update>[0]);
  expect(widget.el.hidden).toBe(false);
  expect(gsap.getTweensOf(widget.el)).toHaveLength(1);
});
