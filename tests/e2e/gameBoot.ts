import { expect, type Page } from '@playwright/test';

export function attachErrorCollectors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  // The game sends nothing to anyone: no telemetry, no foreign fonts or scripts.
  page.on('request', (r) => {
    const { protocol, hostname } = new URL(r.url());
    const web = /^(https?|wss?):$/.test(protocol);
    if (web && hostname !== 'localhost' && hostname !== '127.0.0.1')
      errors.push(`request to a foreign host: ${hostname}`);
  });
  return errors;
}

/** Fail at boot with the game's diagnostic before attempting any input. */
export async function waitForGame(page: Page, timeout = 60_000): Promise<void> {
  await page.waitForFunction(
    () => window.__game && (window.__game.ready || window.__game.error !== null),
    null,
    { timeout },
  );
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();
}

export async function bootTestMode(page: Page, url: string): Promise<string[]> {
  const errors = attachErrorCollectors(page);
  await page.goto(url);
  await waitForGame(page);
  return errors;
}

/** Real first launch in a fresh Playwright context, before settings have been stored. */
export async function firstLaunch(page: Page, url = '/?forceWebGL=1'): Promise<void> {
  await page.goto(url);
}
