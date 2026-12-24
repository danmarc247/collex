import { afterEach, describe, expect, test, vi } from 'vitest';
import { createSettingsIntent, mergeSettings } from '../../../src/game/game/intents/settings';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { db } from '../fixtures/idbMemory';

vi.mock('idb-keyval', async () => (await import('../fixtures/idbMemory')).idbKeyval);

describe('changing settings', () => {
  test('one scale moves the other, the HUD only between 0.85 and 1.25', () => {
    expect(mergeSettings(DEFAULT_SETTINGS, { hudScale: 1.4 })).toMatchObject({
      hudScale: 1.4,
      textScale: 1.4,
    });
    expect(mergeSettings(DEFAULT_SETTINGS, { textScale: 1.1 })).toMatchObject({
      hudScale: 1.1,
      textScale: 1.1,
    });
    expect(mergeSettings(DEFAULT_SETTINGS, { textScale: 2 })).toMatchObject({ hudScale: 1.3, textScale: 2 });
    expect(mergeSettings(DEFAULT_SETTINGS, { textScale: 0.5 })).toMatchObject({
      hudScale: 0.85,
      textScale: 0.5,
    });
  });

  test('both given: both are taken as they are; anything else leaves the scales alone', () => {
    const both = { hudScale: 0.9, textScale: 1.6 };
    expect(mergeSettings(DEFAULT_SETTINGS, both)).toMatchObject(both);
    expect(mergeSettings(DEFAULT_SETTINGS, { muted: true })).toEqual({ ...DEFAULT_SETTINGS, muted: true });
  });
});

test('keyboard and pad edits take effect independently and reset without stale overrides', () => {
  const first = mergeSettings(DEFAULT_SETTINGS, { keybinds: { stim: ['KeyV'] } });
  expect(first.bindings.stim).toEqual(['KeyV']);
  const next = mergeSettings(first, { padBindings: { ...first.padBindings, interact: [0] } });
  expect(next.padBindings.attack).toEqual([7]);
  expect(next.padBindings.interact).toEqual([0]);
  expect(next.bindings.stim).toEqual(['KeyV']);
  const reset = mergeSettings(next, { keybinds: undefined });
  expect(reset.bindings.stim).toEqual(['KeyQ']);
  expect(reset.padBindings.interact).toEqual([0]);
  expect(DEFAULT_SETTINGS.padBindings.attack).toEqual([0, 7]);
});

describe('the settings intent', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    db.reset();
  });
  function intent(testMode: boolean) {
    const local = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => local.get(key) ?? null,
      setItem: (key: string, value: string) => void local.set(key, value),
    });
    const setState = vi.fn();
    const change = createSettingsIntent({
      settings: { current: { ...DEFAULT_SETTINGS } },
      testMode,
      ctx: {} as never,
      store: { setState, getState: vi.fn() } as never,
      input: () => ({ setBindings: vi.fn() }),
      overlay: () => null,
      setVolumes: vi.fn(),
    });
    return { change, setState, local };
  }

  test('Slider moved: master 0.5 reaches the store and storage', async () => {
    const { change, setState, local } = intent(false);
    change({ master: 0.5 });
    expect(setState).toHaveBeenLastCalledWith({ settings: expect.objectContaining({ master: 0.5 }) });
    await vi.waitFor(() => expect(db.data.get('collex.settings.v1')).toMatchObject({ master: 0.5 }));
    expect([...local.values()].map((v) => JSON.parse(v).master)).toContain(0.5);
  });

  test('Test mode writes nothing: the store changes and storage is not touched', async () => {
    const { change, setState, local } = intent(true);
    change({ master: 0.5 });
    await Promise.resolve();
    expect(setState).toHaveBeenLastCalledWith({ settings: expect.objectContaining({ master: 0.5 }) });
    expect(db.writes).toBe(0);
    expect(db.data.size).toBe(0);
    expect(local.size).toBe(0);
  });
});
