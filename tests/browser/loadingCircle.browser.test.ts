/** Both loading screens in a real page: one circle, drawn away from the page (openspec/changes/loading-circle). */
import { afterEach, expect, test, vi } from 'vitest';
import { type IntroLoader, startIntroLoader } from '../../src/game/overlays/introLoader';
import { mountLoadingCircle } from '../../src/game/overlays/loadingCircle';
import { BOOT_TEXT, TRAVEL_STEPS } from '../../src/game/overlays/loadingCircle/plans';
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

// Scenario: Consistent travel
test('between two places: covered until 100, then it opens and can be used again', async () => {
  const screen = createZonePreloadOverlay(true);
  const hud = document.createElement('div');
  hud.className = 'layer-play';
  hud.style.cssText = 'visibility:hidden;opacity:0';
  document.body.append(hud);
  try {
    for (const name of ['Zone 0', 'Outpost']) {
      await screen.show(name, name === 'Outpost');
      expect(cover().dataset.state).toBe('visible');
      expect(cover().querySelectorAll('canvas')).toHaveLength(1);
      expect(cover().querySelector('.intro-loader-frame .logo')?.textContent).toBe('COLLEX');
      expect(cover().querySelectorAll('.intro-loader-log li')).toHaveLength(6);
      expect(cover().querySelector('.intro-loader-meta .intro-loader-pct')).toBeTruthy();
      expect(cover().querySelector('.travel-value')).toBeNull();
      expect(cover().querySelector('[data-testid="zone-preload-destination"]')?.textContent).toBe(name);
      await screen.step('shaders');
      expect(cover().querySelector('[data-testid="zone-preload-status"]')?.textContent).toMatch(
        /^[A-Z]+ [A-Z]+ [A-Z]+$/,
      );
      expect(getComputedStyle(hud).visibility).toBe('hidden');
      await screen.step('settle');
      expect(getComputedStyle(hud).visibility).toBe('visible');
      expect(getComputedStyle(hud).opacity).toBe('0.004');
      expect(getComputedStyle(hud).pointerEvents).toBe('none');
      await screen.finish(name === 'Outpost');
      expect(cover().querySelector('[data-testid=travel-percent]')?.textContent).toBe('100%');
      expect(getComputedStyle(hud).visibility).toBe('hidden');
      expect(getComputedStyle(hud).opacity).toBe('0');
      expect(cover().dataset.state).toBe('opening');
      expect(getComputedStyle(cover()).pointerEvents).toBe('none');
      await expect.poll(() => cover().dataset.state, { timeout: 4000 }).toBe('hidden');
      expect(cover().checkVisibility()).toBe(false);
    }
  } finally {
    hud.remove();
    screen.dispose();
  }
  expect(document.querySelector('.zone-preload-overlay')).toBeNull();
});

function sampleCanvas(canvas: HTMLCanvasElement): Uint8ClampedArray {
  const probe = document.createElement('canvas');
  probe.width = 96;
  probe.height = 54;
  const ctx = probe.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('no 2d context');
  ctx.drawImage(canvas, 0, 0, probe.width, probe.height);
  return ctx.getImageData(0, 0, probe.width, probe.height).data;
}

function hasVisiblePixel(pixels: Uint8ClampedArray): boolean {
  for (let i = 0; i < pixels.length; i += 4) {
    if ((pixels[i] ?? 0) > 8 || (pixels[i + 1] ?? 0) > 8 || (pixels[i + 2] ?? 0) > 8) return true;
  }
  return false;
}

function pixelsDiffer(a: Uint8ClampedArray, b: Uint8ClampedArray): boolean {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return true;
  return false;
}

test('travel loading screen keeps painting frames across a main-thread block and at 100%', async () => {
  const screen = createZonePreloadOverlay(true);
  try {
    await screen.show('Outpost', false);
    const canvas = cover().querySelector<HTMLCanvasElement>('canvas');
    if (!canvas) throw new Error('no loading circle canvas');
    await expect.poll(() => hasVisiblePixel(sampleCanvas(canvas)), { timeout: 4000 }).toBe(true);

    const beforeBlock = sampleCanvas(canvas);
    block(450);
    await expect.poll(() => pixelsDiffer(beforeBlock, sampleCanvas(canvas)), { timeout: 1000 }).toBe(true);

    const finished = screen.finish(true);
    await expect
      .poll(() => cover().querySelector('[data-testid="travel-percent"]')?.textContent, { timeout: 4000 })
      .toBe('100%');
    const atFullStart = sampleCanvas(canvas);
    expect(hasVisiblePixel(atFullStart)).toBe(true);

    let animatedAtFull = false;
    await expect
      .poll(
        () => {
          const pct = cover().querySelector('[data-testid="travel-percent"]')?.textContent;
          if (pct === '100%' && cover().dataset.state !== 'hidden') {
            if (pixelsDiffer(atFullStart, sampleCanvas(canvas))) animatedAtFull = true;
          }
          return animatedAtFull;
        },
        { timeout: 1500, interval: 40 },
      )
      .toBe(true);

    await finished;
    await expect.poll(() => cover().dataset.state, { timeout: 4000 }).toBe('hidden');
  } finally {
    screen.dispose();
  }
});

test('a loading screen that is not wanted adds nothing', async () => {
  const screen = createZonePreloadOverlay(false);
  await screen.show('Zone 0');
  await screen.step('build');
  await screen.finish();
  screen.dispose();
  expect(document.querySelector('.zone-preload-overlay')).toBeNull();
});
