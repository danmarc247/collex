import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import '../../src/game/base.css';
import { createHud, createHudStore } from '../../src/game/hud';
import { mountSaveWarning } from '../../src/game/hud/saveWarning';
import type { HudIntents } from '../../src/game/hud/state';
import { createCharacterInSlot, createEmptyRoster, saveRoster } from '../../src/game/rosterStorage';
import { setSlotRecovery } from '../../src/game/storage/recovery';
import { reportSaveWrite } from '../../src/game/storage/saveHealth';

const intents: HudIntents = {
  command: () => {},
  flow: () => {},
  openStation: () => {},
  toggleInventory: () => {},
  settings: () => {},
  uiSound: () => {},
};

let cleanup: (() => void) | null = null;
beforeEach(async () => {
  localStorage.clear();
  await page.viewport(1280, 720);
  saveRoster(createCharacterInSlot(createEmptyRoster(), 0, { callsign: 'K-04', unitLevel: 7, fresh: false }));
});
afterEach(() => {
  cleanup?.();
  cleanup = null;
  setSlotRecovery(null);
  localStorage.clear();
});

function title(extra: Partial<HudIntents> = {}) {
  const host = document.createElement('div');
  host.className = 'hud';
  Object.assign(host.style, { position: 'fixed', inset: '0', background: '#101318' });
  document.body.append(host);
  const store = createHudStore();
  store.setState({ flow: 'title' });
  const hud = createHud(host, store, { ...intents, ...extra });
  cleanup = () => {
    hud.dispose();
    host.remove();
  };
  const get = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  return { host, get };
}

/** Pictures for a review: set VITE_SHOTS to a folder in the project, seen from this file. */
const shots: string | undefined = import.meta.env.VITE_SHOTS;
const shot = async (name: string) => {
  if (!shots) return;
  await new Promise((r) => setTimeout(r, 800));
  await page.screenshot({ path: `${shots}/${name}.png` });
};
const shown = (el: HTMLElement | null) => el !== null && el.getClientRects().length > 0;

describe('Save messages on the title screen', () => {
  test('nothing to say: no message, the usual buttons', () => {
    const { get } = title();
    expect(shown(get('save-notice'))).toBe(false);
    expect(get('title-start')?.dataset.launchMode).toBe('continue');
  });

  test('Restore a copy: the message names level and age', async () => {
    setSlotRecovery({ kind: 'restored', slot: 0, level: 7, savedAt: Date.now() - 4 * 60_000 });
    const { get } = title();
    expect(shown(get('save-notice'))).toBe(true);
    expect(get('save-notice')?.textContent).toContain('level 7, saved 4 min ago');
    expect(shown(get('title-start'))).toBe(true);
    await shot('restored');
  });

  test('Nothing readable: only export or start over, and starting over asks once more', async () => {
    setSlotRecovery({ kind: 'unreadable', slot: 0, raw: { v: 2, broken: true } });
    const { get } = title();
    expect(shown(get('title-start'))).toBe(false);
    expect(shown(get('title-deploy'))).toBe(false);
    expect(shown(get('save-export'))).toBe(true);
    await shot('unreadable');
    get('save-start-over')?.click();
    expect(get('save-start-over')?.textContent).toContain('CONFIRM');
    expect(document.activeElement).toBe(get('save-start-over'));
  });

  test('Nothing readable: the message is only for the character it concerns', () => {
    setSlotRecovery({ kind: 'unreadable', slot: 3, raw: {} });
    const { get } = title();
    expect(shown(get('save-notice'))).toBe(false);
    expect(shown(get('title-start'))).toBe(true);
  });

  test('Resume: the floor is the first choice, the outpost the second; afterwards both are gone', async () => {
    let offer: { zone: string; floor: number } | null = { zone: 'WHITE VOID', floor: 3 };
    const flow = vi.fn(() => {
      offer = null;
    });
    const { get } = title({ flow, resumeOffer: () => offer });
    expect(get('title-start')?.textContent).toContain('RESUME // WHITE VOID · FLOOR 3');
    expect(get('title-deploy')?.textContent).toContain('GO TO THE OUTPOST');
    // Enter does what the big button says.
    await expect
      .poll(() => (document.activeElement as HTMLElement | null)?.dataset.testid)
      .toBe('title-start');
    await shot('resume');
    get('title-start')?.click();
    expect(flow).toHaveBeenLastCalledWith('resume_floor');
    expect(get('title-start')?.dataset.launchMode).toBe('continue');
    offer = { zone: 'WHITE VOID', floor: 3 };
    get('title-deploy')?.click();
    expect(flow).toHaveBeenLastCalledWith('start');
  });

  test('every choice fits a small window', async () => {
    await page.viewport(640, 360);
    setSlotRecovery({ kind: 'unreadable', slot: 0, raw: {} });
    const { get } = title();
    const box = get('save-notice')?.getBoundingClientRect();
    expect(box?.left).toBeGreaterThanOrEqual(0);
    expect(box?.right).toBeLessThanOrEqual(640);
    // The screen appears with a short motion.
    await new Promise((r) => setTimeout(r, 800));
    const button = get('save-start-over');
    button?.scrollIntoView({ block: 'center' });
    const b = button?.getBoundingClientRect();
    if (!button || !b) throw new Error('no button');
    const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
    expect(button.contains(hit), `covered by ${hit?.className || hit?.tagName}`).toBe(true);
    await shot('small-window');
  });
});

test('Storage full, then Storage works again: the warning comes and goes', async () => {
  const off = mountSaveWarning(document.body);
  cleanup = () => {
    off();
    reportSaveWrite(true);
  };
  const el = document.querySelector<HTMLElement>('[data-testid="save-warning"]');
  reportSaveWrite(false);
  expect(shown(el)).toBe(false);
  reportSaveWrite(false);
  expect(shown(el)).toBe(true);
  await shot('warning');
  reportSaveWrite(true);
  expect(shown(el)).toBe(false);
});
