import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { resolveReview } from '../../src/game/contracts/reviews';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { showReviewBanner } from '../../src/game/overlays/reviewBanner';

/* Collex-g4g8: below 30 % health the dock warns by shape as well as colour, and sounds once. */

let host: HTMLElement;
let hud: Hud;
let store: ReturnType<typeof createHudStore>;
const uiSound = vi.fn();

beforeEach(() => {
  uiSound.mockClear();
  store = createHudStore();
  host = document.createElement('div');
  document.body.append(host);
  hud = createHud(host, store, {
    command: () => {},
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound,
  });
  store.setState({ flow: 'playing', scene: 'tenement', hp: 100, hpMax: 100 });
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

const el = (sel: string): HTMLElement => {
  const found = host.querySelector<HTMLElement>(`[data-testid="dock-hp"] ${sel}`);
  if (!found) throw new Error(`no ${sel}`);
  return found;
};
const warnings = () => uiSound.mock.calls.filter(([name]) => name === 'lowHealth').length;

test('the health display changes its shape, not only its colour, and keeps its size', () => {
  store.setState({ hp: 30 });
  const plate = () => getComputedStyle(el('.dock-rail-num')).backgroundColor;
  const pattern = () => getComputedStyle(el('.dock-rail-hp')).backgroundImage;
  expect(plate()).toBe('rgba(0, 0, 0, 0)');
  expect(pattern()).toBe('none');
  const before = el('.dock-rail-num').getBoundingClientRect();

  store.setState({ hp: 29 });
  expect(plate()).not.toBe('rgba(0, 0, 0, 0)');
  expect(pattern()).toContain('repeating-linear-gradient');
  const after = el('.dock-rail-num').getBoundingClientRect();
  expect([after.width, after.height]).toEqual([before.width, before.height]);
});

test('the warning blinks slowly, and stands still with reduced motion', () => {
  store.setState({ hp: 10 });
  const style = getComputedStyle(el('.dock-rail-num'));
  expect(style.animationName).toBe('dock-low-health');
  // Slower than three flashes a second.
  expect(Number.parseFloat(style.animationDuration)).toBeGreaterThanOrEqual(1);

  store.setState({ settings: { ...store.getState().settings, reducedMotion: true } });
  expect(getComputedStyle(el('.dock-rail-num')).animationName).toBe('none');
  expect(getComputedStyle(el('.dock-rail-num')).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
});

test('one sound plays for each drop below the limit', () => {
  store.setState({ hp: 29 });
  store.setState({ hp: 20 });
  store.setState({ hp: 5 });
  expect(warnings()).toBe(1);
  store.setState({ hp: 60 });
  store.setState({ hp: 12 });
  expect(warnings()).toBe(2);
});

test('no warning sounds for a deadly hit or for health that was low when play began', () => {
  store.setState({ hp: 0 });
  expect(warnings()).toBe(0);
  store.setState({ flow: 'title' });
  store.setState({ hp: 15 });
  store.setState({ flow: 'playing' });
  store.setState({ hp: 14 });
  expect(warnings()).toBe(0);
});

test.each([
  [640, 360],
  [1280, 720],
])('the review banner leaves the low health dock clear at %ix%i', async (w, h) => {
  await page.viewport(w, h);
  const review = resolveReview('?review=health');
  if (!review) throw new Error('Missing low health review');
  const remove = showReviewBanner(review);
  try {
    store.setState({ hp: 25, settings: { ...store.getState().settings, compactHud: true } });
    const banner = document.querySelector('[data-testid=review-banner]')?.getBoundingClientRect();
    const dock = host.querySelector('.action-dock')?.getBoundingClientRect();
    if (!banner || !dock) throw new Error('Missing review HUD');
    expect(banner.top).toBeGreaterThanOrEqual(dock.bottom);
    expect(banner.left).toBeGreaterThanOrEqual(0);
    expect(banner.right).toBeLessThanOrEqual(w);
  } finally {
    remove();
  }
});
