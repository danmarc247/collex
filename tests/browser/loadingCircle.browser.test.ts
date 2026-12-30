/** Both loading screens in a real page: one circle, drawn away from the page (openspec/changes/loading-circle). */
import { afterEach, expect, test, vi } from 'vitest';
import { type IntroLoader, startIntroLoader } from '../../src/game/overlays/introLoader';
import { mountLoadingCircle } from '../../src/game/overlays/loadingCircle';
import { BOOT_TEXT, TRAVEL_STEPS, TRAVEL_TEXT } from '../../src/game/overlays/loadingCircle/plans';
import { createZonePreloadOverlay } from '../../src/game/overlays/zonePreloadOverlay';

let loader: IntroLoader | undefined;
afterEach(() => {
  loader?.dispose();
  loader = undefined;
  document.body.classList.remove('intro-reveal');
});
const intro = () => document.querySelectorAll<HTMLElement>('.intro-loader');
const cover = () => {
  const el = document.querySelector<HTMLElement>('[data-testid="zone-preload-overlay"]');
  if (!el) throw new Error('no loading screen');
  return el;
};
const block = (ms: number) => {
  const end = performance.now() + ms;
  while (performance.now() < end);
};

test('before the title: the circle names its steps, runs full, opens and leaves the page', async () => {
  const dismissed = vi.fn();
  loader = startIntroLoader(true, dismissed);
  expect(intro()).toHaveLength(1);
  expect(getComputedStyle(intro()[0] as HTMLElement).backgroundColor).toBe('rgb(0, 0, 0)');
  loader.step('build');
  expect(intro()[0]?.querySelector('.intro-loader-stage')?.textContent).toBe(BOOT_TEXT.build);
  loader.finish();
  await expect.poll(() => document.body.classList.contains('intro-reveal'), { timeout: 4000 }).toBe(true);
  expect(dismissed).toHaveBeenCalledOnce();
  await expect.poll(() => intro().length, { timeout: 4000 }).toBe(0);
});

test('hot reload removes an old circle; one that is not wanted adds nothing', () => {
  const old = document.createElement('div');
  old.className = 'intro-loader';
  document.body.append(old);
  loader = startIntroLoader(true);
  expect(old.isConnected).toBe(false);
  loader.dispose();
  loader = startIntroLoader(false);
  loader.step('build');
  loader.finish();
  expect(intro()).toHaveLength(0);
  expect(document.body.classList.contains('intro-active')).toBe(false);
});

// Scenario: The page stands still
test('the number runs on while the page is blocked', async () => {
  const parent = document.createElement('div');
  document.body.append(parent);
  const circle = mountLoadingCircle(parent, {
    plan: 'test-blocked',
    steps: TRAVEL_STEPS,
    seed: 3,
    calm: false,
    still: false,
  });
  try {
    circle.begin('place');
    // The first circle of the page also has to read the worker.
    await new Promise((r) => setTimeout(r, 1500));
    const full = circle.finish();
    // The worker needs about a second to 100. If the page drew the circle, it would only begin after the block.
    block(1300);
    const since = performance.now();
    await full;
    expect(performance.now() - since).toBeLessThan(250);
  } finally {
    circle.dispose();
    parent.remove();
  }
});

test('between two places: covered until 100, then it opens and can be used again', async () => {
  const screen = createZonePreloadOverlay(true);
  try {
    for (const name of ['Zone 0', 'Outpost']) {
      await screen.show(name, name === 'Outpost');
      expect(cover().dataset.state).toBe('visible');
      expect(cover().querySelectorAll('canvas')).toHaveLength(1);
      expect(cover().querySelector('[data-testid="zone-preload-destination"]')?.textContent).toBe(name);
      await screen.step('shaders');
      expect(cover().querySelector('[data-testid="zone-preload-status"]')?.textContent).toBe(
        TRAVEL_TEXT.shaders,
      );
      await screen.finish();
      expect(cover().dataset.state).toBe('opening');
      expect(getComputedStyle(cover()).pointerEvents).toBe('none');
      await expect.poll(() => cover().dataset.state, { timeout: 4000 }).toBe('hidden');
      expect(cover().checkVisibility()).toBe(false);
    }
  } finally {
    screen.dispose();
  }
  expect(document.querySelector('.zone-preload-overlay')).toBeNull();
});

test('a loading screen that is not wanted adds nothing', async () => {
  const screen = createZonePreloadOverlay(false);
  await screen.show('Zone 0');
  await screen.step('build');
  await screen.finish();
  screen.dispose();
  expect(document.querySelector('.zone-preload-overlay')).toBeNull();
});
