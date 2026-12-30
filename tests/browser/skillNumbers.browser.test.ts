/** The skill numbers need room; the buttons that put a skill into a slot must stay in reach. */
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import '../../src/game/hud/hud.css';

let host: HTMLElement;
let hud: Hud;

afterEach(() => {
  hud.dispose();
  host.remove();
});

test('at 1280x720 the slot buttons of a skill are in view without scrolling, with the longest numbers', async () => {
  await page.viewport(1280, 720);
  host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  const none = () => {};
  hud = createHud(host, store, {
    command: none,
    flow: none,
    openStation: none,
    toggleInventory: none,
    settings: none,
    uiSound: none,
  });
  store.setState({ flow: 'playing' });
  hud.toggleSkillLoadout(true);
  const click = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`)?.click();
  click('skill-category-tab-item_granted');
  click('skill-card-cryo_vent');
  const pane = host.querySelector<HTMLElement>('[data-testid=skill-loadout-inspector]') as HTMLElement;
  expect(pane.textContent).toContain('Not in the damage');
  expect(pane.scrollHeight, 'the case needs a pane that scrolls').toBeGreaterThan(pane.clientHeight);
  const box = pane.getBoundingClientRect();
  const buttons = [...pane.querySelectorAll('.slc-actions button')];
  expect(buttons).toHaveLength(3);
  for (const b of buttons) expect(b.getBoundingClientRect().bottom).toBeLessThanOrEqual(box.bottom);
  const row = (pane.querySelector('.slc-actions') as HTMLElement).getBoundingClientRect();
  const innerBottom = box.top + pane.clientTop + pane.clientHeight;
  expect(row.bottom, 'the row overlaps the edge, so rounding leaves no line of text').toBeGreaterThan(
    innerBottom + 0.5,
  );
});

test.each([
  [360, 640],
  [640, 360],
  [1280, 720],
] as const)('skill catalogue expands without losing keyboard focus at %dx%d', async (w, h) => {
  await page.viewport(w, h);
  host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  const none = () => {};
  hud = createHud(host, store, {
    command: none,
    flow: none,
    openStation: none,
    toggleInventory: none,
    settings: none,
    uiSound: none,
  });
  store.setState({ flow: 'playing' });
  hud.toggleSkillLoadout(true);
  const toggle = () => host.querySelector<HTMLButtonElement>('.slc-catalogue');
  const cards = () => host.querySelectorAll('.slc-skill-card');
  await document.fonts.ready;
  await Promise.all(
    host
      .querySelector('.slc-dialog')
      ?.getAnimations()
      .map((anim) => anim.finished) ?? [],
  );
  expect(cards()).toHaveLength(2);
  expect(cards()[1]?.textContent).toContain('NEXT');
  expect(toggle()?.getAttribute('aria-expanded')).toBe('false');
  toggle()?.click();
  // The three of the chassis and the pair every chassis shares.
  expect(cards()).toHaveLength(5);
  expect(document.activeElement).toBe(toggle());
  expect(toggle()?.getAttribute('aria-expanded')).toBe('true');
  for (const control of [toggle(), cards()[4]]) {
    if (!control) throw Error('missing catalogue control');
    control.scrollIntoView({ block: 'center' });
    const b = control.getBoundingClientRect();
    const target = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    expect(control.contains(target), JSON.stringify({ b, target: target?.className })).toBe(true);
  }
  toggle()?.click();
  expect(cards()).toHaveLength(2);
  await page.viewport(1280, 720);
});
