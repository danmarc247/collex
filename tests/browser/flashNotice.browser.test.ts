import { afterEach, describe, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { DEFAULT_SETTINGS } from '../../src/game/hud/state';
import { showFlashNotice } from '../../src/game/overlays/flashNotice';
import { hasStoredSettings, loadSettings, storeSettings } from '../../src/game/storage';
import { isolateSettingsStorage } from './fixtures/settingsStorage';

isolateSettingsStorage();
afterEach(() => {
  document.querySelector('.flash-notice')?.remove();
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

  test('replacement removes the old notice without confirming it or dismissing the next one', async () => {
    const old = new AbortController();
    const first = showFlashNotice(false, document.body, old.signal);
    const reason = new Error('replaced');
    old.abort(reason);
    const next = showFlashNotice(true);
    await expect(first).rejects.toBe(reason);
    await expect(showFlashNotice(false, document.body, old.signal)).rejects.toBe(reason);
    expect(document.querySelectorAll('.flash-notice')).toHaveLength(1);
    await userEvent.keyboard('{Enter}');
    expect(await next).toBe(true);
  });

  test('is due only until settings are stored', async () => {
    expect(await hasStoredSettings()).toBe(false);
    await storeSettings({ ...DEFAULT_SETTINGS, reduceFlashing: true });
    expect(await hasStoredSettings()).toBe(true);
    expect((await loadSettings()).reduceFlashing).toBe(true);
  });
});
