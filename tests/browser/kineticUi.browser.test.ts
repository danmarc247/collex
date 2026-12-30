import gsap from 'gsap';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { animateTitleScreen } from '../../src/engine/gsapUi';
import { isReducedMotion } from '../../src/engine/reducedMotion';
import { createPlace } from '../../src/game/hud/currencies';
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

  test('Rapid dialog toggle ends prior movements', () => {
    expect(isReducedMotion()).toBe(false);
    const dlg = createDialog({ title: 'PAUSE', testid: 'kinetic-dlg', labelId: 'kinetic-dlg-title' });
    const button = document.createElement('button');
    button.textContent = 'RESUME';
    const menu = document.createElement('div');
    menu.className = 'menu-buttons';
    menu.append(button);
    dlg.body.append(menu);
    host.append(dlg.el);

    const moving = () => dlg.el.getAnimations({ subtree: true }).filter((a) => a.id.startsWith('mm:'));
    dlg.setOpen(true);
    const first = moving();
    expect(first).toHaveLength(1);
    dlg.setOpen(false);
    expect(moving()).toEqual([]);
    dlg.setOpen(true);

    // The movement of the first opening is over; exactly one fresh movement drives the button.
    expect(first[0]?.playState).toBe('idle');
    expect(moving()).toHaveLength(1);

    // Drive everything to its end: nothing may be left stuck.
    for (const a of dlg.el.getAnimations({ subtree: true })) a.finish();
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
