import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { STAND_KEY_HINT_SEEN, secondStandKey, watchFirefoxMenu } from '../../../src/game/game/standKeyHint';

const FIREFOX = 'Mozilla/5.0 (X11; Linux x86_64; rv:162.0) Gecko/20100101 Firefox/162.0';
const CHROME = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/161.0.0.0 Safari/537.36';

let store: Map<string, string>;
const storage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
};
const press = (button: number, shiftKey: boolean) =>
  window.dispatchEvent(Object.assign(new Event('pointerdown'), { button, shiftKey }));

beforeEach(() => {
  store = new Map();
  vi.stubGlobal('window', new EventTarget());
});
afterEach(() => vi.unstubAllGlobals());

function watch(userAgent: string, o: { playing?: boolean; key?: string | null } = {}) {
  const show = vi.fn();
  const stop = watchFirefoxMenu({
    userAgent,
    storage,
    playing: () => o.playing ?? true,
    key: () => (o.key === undefined ? 'R' : o.key),
    show,
  });
  return { show, stop };
}

test('Hint for the Firefox menu: Shift + right button in Firefox shows it once per browser', () => {
  const first = watch(FIREFOX);
  press(2, false);
  press(0, true);
  expect(first.show).not.toHaveBeenCalled();
  press(2, true);
  press(2, true);
  expect(first.show.mock.calls).toEqual([['R']]);
  expect(store.has(STAND_KEY_HINT_SEEN)).toBe(true);
  first.stop();
  const nextVisit = watch(FIREFOX);
  press(2, true);
  expect(nextVisit.show).not.toHaveBeenCalled();
});

test('No hint in other browsers, in menus or without a second key, and it is not used up there', () => {
  for (const [agent, o] of [
    [CHROME, {}],
    [FIREFOX, { playing: false }],
    [FIREFOX, { key: null }],
  ] as const) {
    const { show, stop } = watch(agent, o);
    press(2, true);
    expect(show).not.toHaveBeenCalled();
    stop();
  }
  expect(store.size).toBe(0);
});

test('The hint names the key that is bound now, never Shift', () => {
  expect(secondStandKey(['ShiftLeft', 'KeyR'])).toBe('R');
  expect(secondStandKey(['KeyG', 'ShiftLeft'])).toBe('G');
  expect(secondStandKey(['ShiftLeft'])).toBeNull();
});

test('storage that is full still shows the hint, once, and throws nothing', () => {
  const show = vi.fn();
  watchFirefoxMenu({
    userAgent: FIREFOX,
    storage: {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError');
      },
    },
    playing: () => true,
    key: () => 'R',
    show,
  });
  const failed = vi.spyOn(console, 'error').mockImplementation(() => {});
  const uncaught: unknown[] = [];
  const onError = (e: unknown) => uncaught.push(e);
  process.on('uncaughtException', onError);
  press(2, true);
  press(2, true);
  process.off('uncaughtException', onError);
  failed.mockRestore();
  expect(show.mock.calls).toEqual([['R']]);
  expect(uncaught).toEqual([]);
});
