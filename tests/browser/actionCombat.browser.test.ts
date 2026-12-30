import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore } from '../../src/game/hud';
import { createActionAnnouncement } from '../../src/game/hud/actionCombat';
import { initialHudState } from '../../src/game/hud/initialState';
import { DEFAULT_SETTINGS } from '../../src/game/hud/state';

afterEach(async () => {
  await page.viewport(1280, 720);
});

test.each([
  [360, 640],
  [640, 360],
  [960, 540],
  [1280, 720],
  [1600, 900],
  [2560, 1440],
] as const)('combat overlay clears currencies, loot, centre and action dock at %d × %d', async (w, h) => {
  await page.viewport(w, h);
  const host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  const idle = () => {};
  const hud = createHud(host, store, {
    flow: idle,
    command: idle,
    openStation: idle,
    toggleInventory: idle,
    settings: idle,
    uiSound: idle,
  });
  try {
    store.setState({
      flow: 'playing',
      scene: 'tenement',
      settings: { ...DEFAULT_SETTINGS, reducedMotion: true, combatText: true },
      streak: 124,
      actionStamp: { count: 124, kind: 'blackout', remaining: 0.5 },
      loot: Array.from({ length: 6 }, (_, id) => ({
        id,
        x: w / 2,
        y: h / 2,
        name: 'Padded Gloves',
        tier: 2,
        detail: 'New gloves',
        compact: true,
      })),
    });
    await new Promise(requestAnimationFrame);
    await document.fonts.ready;
    const plate = host.querySelector<HTMLElement>('.ac-plate');
    if (!plate) throw Error('missing plate');
    const r = plate.getBoundingClientRect();
    expect(getComputedStyle(plate).pointerEvents).toBe('none');
    expect(getComputedStyle(plate).animationName).toBe('none');
    expect(r.left).toBeGreaterThanOrEqual(0);
    expect(r.width).toBeGreaterThan(0);
    expect(r.right).toBeLessThan(w);
    expect(r.bottom).toBeLessThan(h * 0.49);
    const loot = host.querySelector<HTMLElement>('.loot');
    if (!loot) throw Error('missing loot');
    loot.setAttribute('aria-description', 'New gloves');
    for (const selector of ['.currencies', '.loot-labels', '[data-testid=action-dock]']) {
      const rect = host.querySelector(selector)?.getBoundingClientRect();
      if (!rect) throw Error(`missing ${selector}`);
      expect(rect.height, selector).toBeGreaterThan(0);
      expect(
        r.right <= rect.left || r.left >= rect.right || r.top >= rect.bottom || r.bottom <= rect.top,
        JSON.stringify({ selector, r, rect }),
      ).toBe(true);
    }
    const root = host.querySelector<HTMLElement>('.hud');
    if (!root) throw Error('missing root');
    root.dataset.overlay = 'inventory';
    expect(plate.getBoundingClientRect().width).toBe(0);
  } finally {
    hud.dispose();
    host.remove();
  }
});

test('one live status per promotion, stationary with reduced flashes, and no stale announcement on interruption', () => {
  const part = createActionAnnouncement();
  const s = initialHudState();
  s.flow = 'playing';
  s.scene = 'tenement';
  s.actionStamp = { count: 3, kind: 'chain', remaining: 1 };
  s.settings = { ...s.settings, combatText: true, reduceFlashing: true };
  part.update(s);
  expect(part.el.hidden).toBe(false);
  expect(part.el.dataset.still).toBe('true');
  const live = part.el.querySelector('[role=status]');
  expect(live?.textContent).toMatch(/chain/i);
  expect(part.el.querySelectorAll('.ac-number [aria-hidden=true]')).toHaveLength(5);
  const record = new MutationObserver(() => {});
  record.observe(part.el, { subtree: true, attributes: true, childList: true, characterData: true });
  part.update(s);
  expect(record.takeRecords()).toHaveLength(0);
  record.disconnect();
  const old = live?.textContent;
  s.actionStamp = { count: 4, kind: 'chain', remaining: 0.8 };
  part.update(s);
  expect(live?.textContent).toBe(old);
  s.actionStamp = { count: 6, kind: 'surge', remaining: 1 };
  part.update(s);
  expect(live?.textContent).toMatch(/surge/i);
  for (const state of [
    { ...s, scene: 'hub' as const },
    { ...s, flow: 'paused' as const },
    { ...s, hp: 0 },
    { ...s, settings: { ...s.settings, combatText: false } },
    { ...s, actionStamp: null },
  ]) {
    part.update(state);
    expect(part.el.hidden).toBe(true);
    expect(live?.textContent).toBe('');
    part.update(s);
  }
});
