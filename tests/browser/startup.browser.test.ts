import { createStore, delMany, get, setMany } from 'idb-keyval';
import { expect, test, vi } from 'vitest';
import { playLoaderBed } from '../../src/engine/audio/loaderBed';
import { loadRoster, ROSTER_STORAGE_KEY } from '../../src/game/contracts/rosterStorage';
import { createTitle } from '../../src/game/hud/menus/title';
import type { HudIntents } from '../../src/game/hud/state';
import { createUi } from '../../src/game/hud/ui';
import { RESET_MARKER, resetOldCharacters } from '../../src/game/storage';

test('retire pre-upgrade characters once and keep unrelated data', async () => {
  const db = createStore('startup-migration-test', 'saves');
  const store = new Map<string, string>([
    [ROSTER_STORAGE_KEY, 'old'],
    ['settings', 'keep'],
  ]);
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  };
  const old = [
    'collex.save.v1',
    'collex.story.v1',
    'collex:save:slot:5',
    'collex:story:slot:5',
    'collex:save:slot:5.bak1',
    'collex:save:slot:5.play',
  ];
  await setMany(
    [...old, 'unrelated'].map((k) => [k, 'old']),
    db,
  );
  try {
    await resetOldCharacters(storage, db);
    expect(storage.getItem(ROSTER_STORAGE_KEY)).toBeNull();
    for (const k of old) expect(await get(k, db)).toBeUndefined();
    expect(await get('unrelated', db)).toBe('old');
    expect(storage.getItem('settings')).toBe('keep');
    expect(storage.getItem(RESET_MARKER)).toBeTruthy();
    storage.setItem(ROSTER_STORAGE_KEY, 'new');
    await setMany([['collex:save:slot:5', 'new']], db);
    await resetOldCharacters(storage, db);
    expect(await get('collex:save:slot:5', db)).toBe('new');
    expect(storage.getItem(ROSTER_STORAGE_KEY)).toBe('new');
  } finally {
    await delMany([...old, 'unrelated'], db);
  }
});

test('quiet loader sound fades to silence and honors mute', async () => {
  for (const muted of [false, true]) {
    const ctx = new OfflineAudioContext(1, 48000, 48000);
    const fade = playLoaderBed(ctx, { muted, master: 1, ambience: 1 });
    fade(0.35);
    const samples = (await ctx.startRendering()).getChannelData(0);
    const peak = Math.max(...samples.slice(8000, 16000));
    expect(peak).toBeLessThan(0.05);
    if (muted) expect(peak).toBe(0);
    else expect(peak).toBeGreaterThan(0.001);
    expect(samples.slice(42000).every((s) => s === 0)).toBe(true);
  }
});

test('credits return to the roster and confirming a class launches Zone 0 once', () => {
  const old = localStorage.getItem(ROSTER_STORAGE_KEY);
  localStorage.removeItem(ROSTER_STORAGE_KEY);
  const intents = { uiSound: vi.fn(), flow: vi.fn() } as unknown as HudIntents;
  const title = createTitle(createUi(intents), intents, vi.fn());
  document.body.append(title.el);
  title.setOpen(true);
  const btn = (id: string) =>
    title.el.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`) as HTMLButtonElement;
  try {
    expect(title.el.textContent).not.toContain('EXIT');
    btn('title-credits').click();
    expect(btn('credits-back')).toBeTruthy();
    // AGPL-3.0 section 13: players over a network must be offered the source.
    const source = title.el.querySelector<HTMLAnchorElement>('[data-testid="source-link"]');
    expect(source?.href).toMatch(/^https:\/\/github\.com\//);
    expect(source?.rel).toContain('noopener');
    btn('credits-back').click();
    btn('roster-create-0').click();
    expect(btn('roster-profile-vanguard_breacher').getAttribute('aria-pressed')).toBe('true');
    btn('roster-profile-arc_technician').click();
    btn('roster-create-confirm').click();
    expect(loadRoster().slots[0]?.chassisProfile).toBe('arc_technician');
    expect(intents.flow).toHaveBeenCalledWith('start');
    expect(intents.flow).toHaveBeenCalledTimes(1);
  } finally {
    title.dispose();
    title.el.remove();
    if (old === null) localStorage.removeItem(ROSTER_STORAGE_KEY);
    else localStorage.setItem(ROSTER_STORAGE_KEY, old);
  }
});

test('HUD buttons give one quiet cue per entry, without repeating on a child or disabled control', () => {
  const uiSound = vi.fn();
  const root = document.createElement('div');
  const ui = createUi({ uiSound } as unknown as HudIntents, root);
  const button = ui.button('Settings', () => {});
  const child = document.createElement('span');
  const plain = document.createElement('button');
  root.append(button, plain);
  button.append(child);
  for (const target of [button, child, plain]) target.dispatchEvent(new MouseEvent('mouseenter'));
  plain.disabled = true;
  plain.dispatchEvent(new MouseEvent('mouseenter'));
  expect(uiSound.mock.calls).toEqual([['hover'], ['hover']]);
});

test('a blocked roster write cannot launch the previous character', () => {
  const old = localStorage.getItem(ROSTER_STORAGE_KEY);
  localStorage.removeItem(ROSTER_STORAGE_KEY);
  const intents = { flow: vi.fn(), uiSound: vi.fn() } as unknown as HudIntents;
  const title = createTitle(createUi(intents), intents, vi.fn());
  const press = (id: string) => title.el.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)?.click();
  document.body.append(title.el);
  title.setOpen(true);
  const write = vi.spyOn(Storage.prototype, 'setItem');
  try {
    press('roster-create-0');
    press('roster-create-confirm');
    expect(intents.flow).toHaveBeenCalledOnce();
    write.mockImplementation(() => {
      throw new Error('quota');
    });
    press('roster-create-1');
    press('roster-create-confirm');
    expect(intents.flow).toHaveBeenCalledOnce();
    expect(title.el.querySelector('[role=alert]')?.textContent).toContain('storage');
    expect(loadRoster().activeSlotIndex).toBe(0);
  } finally {
    write.mockRestore();
    title.dispose();
    title.el.remove();
    if (old === null) localStorage.removeItem(ROSTER_STORAGE_KEY);
    else localStorage.setItem(ROSTER_STORAGE_KEY, old);
  }
});

test('an older picker cannot replace a character created in another tab or erase a different slot', () => {
  const old = localStorage.getItem(ROSTER_STORAGE_KEY);
  localStorage.removeItem(ROSTER_STORAGE_KEY);
  const intents = { flow: vi.fn(), uiSound: vi.fn() } as unknown as HudIntents;
  const picker = () => {
    const title = createTitle(createUi(intents), intents, vi.fn());
    document.body.append(title.el);
    title.setOpen(true);
    return title;
  };
  const first = picker();
  const second = picker();
  const press = (title: typeof first, id: string) =>
    title.el.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)?.click();
  try {
    press(first, 'roster-create-0');
    press(second, 'roster-create-0');
    press(second, 'roster-create-confirm');
    const original = loadRoster().slots[0];
    expect(original).toBeTruthy();
    press(first, 'roster-create-confirm');
    expect(intents.flow).toHaveBeenCalledOnce();
    expect(first.el.querySelector('[role=alert]')?.textContent).toContain('changed');
    press(first, 'roster-create-1');
    press(first, 'roster-create-confirm');
    press(second, 'roster-select-0');
    expect(loadRoster().slots[0]).toEqual(original);
    expect(loadRoster().slots[1]).toBeTruthy();
    expect(loadRoster().activeSlotIndex).toBe(0);
  } finally {
    for (const title of [first, second]) {
      title.dispose();
      title.el.remove();
    }
    if (old === null) localStorage.removeItem(ROSTER_STORAGE_KEY);
    else localStorage.setItem(ROSTER_STORAGE_KEY, old);
  }
});
