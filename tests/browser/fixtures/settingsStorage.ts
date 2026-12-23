import { del } from 'idb-keyval';
import { afterEach, beforeEach } from 'vitest';
import { UI_OPTIONS_STORAGE_KEY } from '../../../src/game/storage';

export const SETTINGS_KEY = 'collex.settings.v1';

/** Local UI preferences win over IndexedDB. A legacy save needs both stores clean at entry. */
export function isolateSettingsStorage(): void {
  async function clearSettings(): Promise<void> {
    localStorage.removeItem(UI_OPTIONS_STORAGE_KEY);
    await del(SETTINGS_KEY);
  }
  beforeEach(clearSettings);
  afterEach(clearSettings);
}
