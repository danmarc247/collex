import { del } from 'idb-keyval';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { showFlashNotice } from '../../src/game/hud/flashNotice';
import { DEFAULT_SETTINGS } from '../../src/game/hud/state';
import { hasStoredSettings, loadSettings, storeSettings } from '../../src/game/storage';

async function forget(): Promise<void> {
  localStorage.removeItem('collex.uiOptions.v1');
  await del('collex.settings.v1');
}
beforeEach(forget);
afterEach(async () => {
  document.querySelector('.flash-notice')?.remove();
  await forget();
});

const notice = () => document.querySelector<HTMLElement>('[data-testid=flash-notice]');

describe('first-start notice', () => {
  test('is still, names the setting and is worked with the keyboard alone', async () => {
    const answer = showFlashNotice(false);
    expect(notice()?.textContent).toContain('Reduce flashing');
    expect(notice()?.getAnimations({ subtree: true })).toEqual([]);
    expect(document.activeElement?.id).toBe('flash-notice-reduce');
    await userEvent.keyboard(' ');
    await userEvent.tab();
    expect((document.activeElement as HTMLElement).dataset.testid).toBe('flash-notice-confirm');
    await userEvent.keyboard('{Enter}');
    expect(await answer).toBe(true);
    expect(notice()).toBeNull();
  });

  test('starts with the setting on when the OS asks for it, and Enter confirms at once', async () => {
    const answer = showFlashNotice(true);
    await userEvent.keyboard('{Enter}');
    expect(await answer).toBe(true);
  });

  test('is due only until settings are stored', async () => {
    expect(await hasStoredSettings()).toBe(false);
    await storeSettings({ ...DEFAULT_SETTINGS, reduceFlashing: true });
    expect(await hasStoredSettings()).toBe(true);
    expect((await loadSettings()).reduceFlashing).toBe(true);
  });
});
