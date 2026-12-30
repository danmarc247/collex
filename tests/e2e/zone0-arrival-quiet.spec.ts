import { expect, test } from '@playwright/test';
import { playFor } from './gameTime';

/**
 * Owner, 30 Dec 2026: "also in the first corridor of Zone 0 everything is jerky, probably loading too late".
 * A real start, not the test mode: whatever the corridor needs is there before the loading screen goes. Only the
 * files of the next place may still arrive; they are stored and neither unpacked nor drawn.
 */
test('Zone 0: nothing is requested or compiled between the loading screen and the first fight', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => {
    const seen = { lifted: 0, late: [] as string[] };
    Object.assign(window, { __quiet: seen });
    const note = (what: string) => {
      if (seen.lifted) seen.late.push(`+${((performance.now() - seen.lifted) / 1000).toFixed(1)} s ${what}`);
    };
    const { fetch: plainFetch } = window;
    window.fetch = (input, init) => {
      const url = String(input instanceof Request ? input.url : input);
      // The files of the next place, see engine/assets/filePrefetch.ts. A sound is noted when it is unpacked.
      if (init?.priority !== 'low') note(`fetch ${url}`);
      return plainFetch(input, init);
    };
    const { linkProgram } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      note('shader');
      linkProgram.call(this, program);
    };
    const { decodeAudioData } = BaseAudioContext.prototype;
    BaseAudioContext.prototype.decodeAudioData = function (...args) {
      note('sound file');
      return decodeAudioData.apply(this, args);
    };
    new PerformanceObserver((list) => {
      for (const { name, startTime } of list.getEntries() as PerformanceResourceTiming[])
        if (seen.lifted && startTime > seen.lifted && /\.(js|css|webm|ogg|woff2)(\?|$)/.test(name))
          note(name);
    }).observe({ type: 'resource' });
    let covered = false;
    const watch = () => {
      const screen = document.querySelector('[data-testid=zone-preload-overlay]');
      const up = screen?.getAttribute('data-state') === 'visible';
      if (covered && !up) seen.lifted ||= performance.now();
      covered = up;
      if (!seen.lifted) requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  await page.goto('/?forceWebGL=1&quality=mid');
  await page.getByTestId('roster-create-0').click({ timeout: 90_000 });
  await page.getByTestId('roster-create-confirm').click();
  const quiet = () =>
    page.evaluate(() => (window as unknown as { __quiet: { lifted: number; late: string[] } }).__quiet);
  await expect.poll(async () => (await quiet()).lifted, { timeout: 120_000 }).toBeGreaterThan(0);

  // Down the corridor and round the corner: the camera looks along the diagonal.
  await page.keyboard.down('KeyS');
  await page.keyboard.down('KeyD');
  await playFor(page, 6.5);
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyA');
  await playFor(page, 3.5);
  await page.keyboard.up('KeyA');
  await page.keyboard.up('KeyS');
  await page.mouse.move(320, 220);
  for (let i = 0; i < 6; i++) {
    await page.mouse.down();
    await playFor(page, 0.4);
    await page.mouse.up();
  }
  expect((await quiet()).late).toEqual([]);
});
