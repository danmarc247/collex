import type { Page } from '@playwright/test';

/**
 * Longest stretch of play one drawn frame can add, in seconds: the game loop runs at most three
 * 1/60 s steps per frame (`GAME.maxStepsPerFrame`) and drops the rest. Under software drawing a
 * frame can take seconds, so real seconds say little about how much play has happened.
 */
const MAX_PLAY_PER_FRAME = 3 / 60;

/**
 * Lets the live game play for up to `seconds` of game time, counted per drawn frame, for tests
 * that use real keys and have no `window.__game`. With `until` it stops early, and returns true,
 * as soon as the element with that test id contains the text; it returns false when the time is up.
 */
export function playFor(
  page: Page,
  seconds: number,
  until?: { testId: string; text: string },
): Promise<boolean> {
  return page.evaluate(
    ({ seconds, until, maxPerFrame }) =>
      new Promise<boolean>((resolve) => {
        let played = 0;
        let last: number | undefined;
        const onFrame = (now: number) => {
          if (last !== undefined) played += Math.min((now - last) / 1000, maxPerFrame);
          last = now;
          const text = until && document.querySelector(`[data-testid="${until.testId}"]`)?.textContent;
          if (until && text?.includes(until.text)) resolve(true);
          else if (played >= seconds) resolve(false);
          else requestAnimationFrame(onFrame);
        };
        requestAnimationFrame(onFrame);
      }),
    { seconds, until, maxPerFrame: MAX_PLAY_PER_FRAME },
  );
}
