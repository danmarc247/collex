import { expect, test } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/game/hud/state';
import { hasStoredSettings, loadSettings, storeSettings } from '../../src/game/storage';
import { isolateSettingsStorage } from './fixtures/settingsStorage';

isolateSettingsStorage();

test('a first start is one without stored settings, and a stored choice for flashing light returns', async () => {
  expect(await hasStoredSettings()).toBe(false);
  await storeSettings({ ...DEFAULT_SETTINGS, reduceFlashing: true });
  expect(await hasStoredSettings()).toBe(true);
  expect((await loadSettings()).reduceFlashing).toBe(true);
});
