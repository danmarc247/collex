import { afterEach, beforeEach, expect, test } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { type Bindings, createInput, mergeBindings } from '../../src/engine/input';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { DEFAULT_SETTINGS, type HudState } from '../../src/game/hud/state';

let host: HTMLElement;
let canvas: HTMLCanvasElement;
let store: StoreApi<HudState>;
let hud: Hud;
let input: ReturnType<typeof createInput>;

function bind(changed: Partial<Bindings>): void {
  const bindings = mergeBindings(changed);
  store.setState({ flow: 'playing', settings: { ...DEFAULT_SETTINGS, bindings } });
  input.setBindings(bindings);
}
const press = (code: string) => {
  const key = code.replace('Key', '').toLowerCase();
  window.dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true, cancelable: true }));
};
const overlay = () => host.querySelector('[data-testid=hud-root]')?.getAttribute('data-overlay');

beforeEach(() => {
  host = document.createElement('div');
  canvas = document.createElement('canvas');
  document.body.append(host, canvas);
  store = createHudStore();
  hud = createHud(host, store, {
    command: () => {},
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  });
  input = createInput(canvas, mergeBindings());
});
afterEach(() => {
  input.dispose();
  hud.dispose();
  host.remove();
  canvas.remove();
});

test.each(['KeyI', 'KeyC', 'KeyK', 'KeyM', 'KeyN'])(
  'HUD key bound to an action: %s attacks and opens no panel',
  (code) => {
    bind({ attack: ['Mouse0', code], inventory: ['KeyU'] });
    press(code);
    expect(input.pressed('attack')).toBe(true);
    expect(overlay()).toBe('none');
  },
);

test('HUD key bound to the inventory: M reaches the inventory action and leaves the map closed', () => {
  bind({ inventory: ['KeyM'] });
  press('KeyM');
  expect(input.pressed('inventory')).toBe(true);
  expect(overlay()).toBe('none');
});

test.each([
  ['KeyI', 'inventory'],
  ['KeyC', 'inventory'],
  ['KeyK', 'skillLoadout'],
  ['KeyM', 'localMap'],
  ['KeyN', 'worldMap'],
])('an unbound HUD key keeps its panel: %s opens %s', (code, panel) => {
  bind({});
  press(code);
  expect(overlay()).toBe(panel);
});

test('dock and map hints refresh after rebinding and hide occupied shortcuts', () => {
  const hint = (id: string) => host.querySelector(`[data-testid="${id}"] .ad-key`)?.textContent;
  const title = () => host.querySelector('[data-testid=hud-minimap]')?.getAttribute('title');
  bind({ stim: ['KeyK'], inventory: ['KeyM'] });
  expect(hint('hud-stims')).toBe('K');
  expect(hint('hotbar-skills-btn')).toBe('');
  expect(title()).toBe('Click for the tactical map');
  bind({});
  expect(hint('hud-stims')).toBe('Q');
  expect(hint('hotbar-skills-btn')).toBe('K');
  expect(title()).toContain('[M]');
});

test('the hint strip and the skill loadout show the live keys', () => {
  const tile = (id: string) => host.querySelector(`[data-testid="skill-loadout-${id}"]`);
  const cap = (id: string) => tile(id)?.querySelector('.slc-keycap')?.textContent;
  const strip = () => host.querySelector('.hints')?.textContent;
  bind({ dodge: ['KeyV'], skill2: ['KeyT'] });
  expect(strip()).toContain('V dodge');
  press('KeyK');
  expect(overlay()).toBe('skillLoadout');
  expect(['dash', 'slot-0', 'slot-1', 'primary'].map(cap)).toEqual(['V', '1', 'T', 'LMB']);
  expect(tile('dash')?.getAttribute('aria-label')).toBe('Dash / Dodge (V)');
  bind({});
  expect(['dash', 'slot-1'].map(cap)).toEqual(['SPC', '2']);
  expect(tile('dash')?.getAttribute('aria-label')).toBe('Dash / Dodge (Space)');
});
