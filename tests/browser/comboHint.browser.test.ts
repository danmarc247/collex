/** The prompt for the first combination, on the real HUD and its real CSS. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import type { StoreApi } from 'zustand/vanilla';
import { DEFAULT_BINDINGS } from '../../src/engine/input';
import { createHud, createHudStore, type Hud, initialHudState } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';

let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;
const find = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const intents = new Proxy({} as HudIntents, { get: () => () => undefined });
const prompt = () => find('combo-hint') as HTMLElement;
const shown = () => prompt().getBoundingClientRect().height > 0;

beforeEach(async () => {
  await page.viewport(1280, 720);
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  store.setState({ ...initialHudState(), flow: 'playing', scene: 'tenement' });
  hud = createHud(host, store, intents);
});
afterEach(() => {
  vi.restoreAllMocks();
  hud.dispose();
  host.remove();
});

// Scenario: Prompt for the first combination
test('one short prompt names both skills in order with their keys, away from the hero', () => {
  expect(shown()).toBe(false);
  store.setState({ comboHint: { poisonSlot: 1, burnSlot: 2 } });
  const text = prompt().textContent ?? '';
  expect(text).toMatch(/Slurry Trench \[2\].*Blood Orbit \[3\]/);
  expect(text).toContain('Volatile Slag');
  expect(text).not.toContain('LB');
  expect(text.length).toBeLessThan(120);
  expect(prompt().getBoundingClientRect().bottom).toBeLessThan(720 / 3);
  expect(find('combo-hint-text')?.getAttribute('role')).toBe('status');
  store.setState({ comboHint: null });
  expect(shown()).toBe(false);
});

test('the keys follow the bindings, and a connected pad adds its chords', () => {
  const settings = {
    ...store.getState().settings,
    bindings: { ...DEFAULT_BINDINGS, skill1: ['KeyG'] },
  } as HudState['settings'];
  vi.spyOn(navigator, 'getGamepads').mockReturnValue([
    { connected: true, mapping: 'standard', buttons: [], axes: [] },
  ] as never);
  store.setState({ settings, comboHint: { poisonSlot: 0, burnSlot: 3 } });
  expect(prompt().textContent).toContain('Slurry Trench [G / LB+X]');
  expect(prompt().textContent).toContain('Blood Orbit [4 / LB+A]');
});

// Scenario: No free key
test('a skill on no key sends the player to the skill panel', () => {
  store.setState({ comboHint: { poisonSlot: 0, burnSlot: -1 } });
  expect(prompt().textContent).toMatch(/Blood Orbit.*no key/);
  expect(prompt().textContent).toContain('[K]');
  store.setState({ comboHint: { poisonSlot: -1, burnSlot: -1 } });
  expect(prompt().textContent).toMatch(/Slurry Trench.*Blood Orbit.*no key/);
});

test('mouse: the button closes it for good', () => {
  store.setState({ comboHint: { poisonSlot: 0, burnSlot: 1 } });
  const close = find('combo-hint-close') as HTMLElement;
  const box = close.getBoundingClientRect();
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(24);
  expect(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)).toBe(close);
  close.click();
  expect(shown()).toBe(false);
  // The simulation still counts down, and a key moved meanwhile does not bring it back.
  store.setState({ comboHint: { poisonSlot: 0, burnSlot: 2 } });
  expect(shown()).toBe(false);
});

test('keyboard and gamepad: the pause menu closes it for good', () => {
  store.setState({ comboHint: { poisonSlot: 0, burnSlot: 1 } });
  store.setState({ flow: 'paused' });
  expect(shown()).toBe(false);
  store.setState({ flow: 'playing' });
  expect(shown()).toBe(false);
});

test('reduced motion: nothing fades', () => {
  store.setState({ comboHint: { poisonSlot: 0, burnSlot: 1 } });
  expect(getComputedStyle(prompt()).animationName).not.toBe('none');
  store.setState({ settings: { ...store.getState().settings, reducedMotion: true } });
  const style = getComputedStyle(prompt());
  expect(style.animationName === 'none' || Number.parseFloat(style.animationDuration) < 0.02).toBe(true);
  expect(style.opacity).toBe('1');
});

test.each([
  [640, 360],
  [3440, 1440],
])('stays inside a picture of %i by %i', async (w, h) => {
  await page.viewport(w, h);
  store.setState({ comboHint: { poisonSlot: -1, burnSlot: -1 } });
  const box = prompt().getBoundingClientRect();
  expect(box.left).toBeGreaterThanOrEqual(0);
  expect(box.right).toBeLessThanOrEqual(w);
  expect(box.bottom).toBeLessThan(h / 2);
});
