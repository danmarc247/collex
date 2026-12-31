/** Rolling numbers and refused actions on the real HUD, with motion on. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud, initialHudState } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';

let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;
const uiSound = vi.fn();
const command = vi.fn();

const one = (sel: string): HTMLElement => {
  const el = host.querySelector<HTMLElement>(sel);
  if (!el) throw new Error(`missing ${sel}`);
  return el;
};
const play = (over: Partial<HudState>, reducedMotion = false): void =>
  store.setState({
    flow: 'playing',
    scene: 'tenement',
    settings: { ...initialHudState().settings, reducedMotion },
    ...over,
  });

beforeEach(() => {
  vi.clearAllMocks();
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  const noop = () => {};
  const intents = new Proxy({ uiSound, command } as unknown as HudIntents, {
    get: (own, key) => Reflect.get(own, key) ?? noop,
  });
  hud = createHud(host, store, intents);
});

afterEach(() => {
  hud.dispose();
  host.remove();
});

test('Scrip rolls through numbers in between and ends on the exact value', async () => {
  const scripTo = (n: number) => play({ currencies: { scrip: n, tape: 0, redactions: 0 } });
  scripTo(100);
  const scrip = one('.cur-scrip .cur-val');
  const seen: number[] = [];
  const watch = new MutationObserver(() => seen.push(Number(scrip.textContent)));
  watch.observe(scrip, { childList: true, characterData: true, subtree: true });
  // The first HUD of a run can hold the page up for longer than a roll takes, so roll until one is seen.
  await vi.waitFor(
    async () => {
      for (const target of [900, 100]) {
        scripTo(target);
        await vi.waitFor(() => expect(scrip.textContent).toBe(String(target)), { timeout: 5000 });
      }
      expect(seen.filter((n) => n > 100 && n < 900).length).toBeGreaterThan(0);
    },
    { timeout: 12_000 },
  );
  watch.disconnect();
  expect(store.getState().currencies.scrip).toBe(100);
});

test('with reduced motion the number is there at once', () => {
  play({ currencies: { scrip: 100, tape: 0, redactions: 0 } }, true);
  play({ currencies: { scrip: 900, tape: 0, redactions: 0 } }, true);
  expect(one('.cur-scrip .cur-val').textContent).toBe('900');
});

test.each([false, true])(
  // Scenario: Recharging stim
  'a recharging stim refuses visibly and audibly (reduced motion %s)',
  async (calm) => {
    play({ stimCooldown: 9 }, calm);
    const stim = one('[data-testid=hud-stims]');
    const before = getComputedStyle(stim).borderTopColor;
    stim.click();
    expect(uiSound).toHaveBeenCalledWith('deny');
    expect(stim.classList.contains('is-denied')).toBe(true);
    expect(getComputedStyle(stim).borderTopColor).not.toBe(before);
    expect(stim.style.transform !== '').toBe(!calm);
    await expect.poll(() => stim.classList.contains('is-denied')).toBe(false);
    expect(stim.style.transform).toBe('');
  },
);

test('a stim that can be used is not refused', () => {
  play({ stims: 2 });
  one('[data-testid=hud-stims]').click();
  expect(uiSound).not.toHaveBeenCalledWith('deny');
  expect(command).toHaveBeenCalledWith({ type: 'useStim' });
});

test('the dock shows its keys, and the map keys open and Escape closes', async () => {
  play({}, true);
  const shown = [...host.querySelectorAll<HTMLElement>('.dock-key')]
    .filter((el) => el.checkVisibility())
    .map((el) => el.textContent);
  expect(shown).toEqual(expect.arrayContaining(['Q', 'I', 'K', '1', '2', '3', '4']));
  for (const [key, overlay] of [
    ['m', 'localMap'],
    ['n', 'worldMap'],
  ] as const) {
    const press = (k: string, code: string) =>
      window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true }));
    press(key, `Key${key.toUpperCase()}`);
    await expect.poll(() => one('.hud').dataset.overlay).toBe(overlay);
    press('Escape', 'Escape');
    await expect.poll(() => one('.hud').dataset.overlay).toBe('none');
  }
});

test('Leave voluntarily with the zone Return button, hidden at home and in the tutorial', () => {
  play({ onboardingStage: 0 });
  const button = one('[data-testid=dock-return]');
  expect(button.hidden).toBe(true);
  play({ onboardingStage: 1 });
  expect(button.hidden).toBe(false);
  button.click();
  expect(command).toHaveBeenCalledWith({ type: 'travel', to: 'hub' });
  play({ scene: 'hub' });
  expect(button.hidden).toBe(true);
});
