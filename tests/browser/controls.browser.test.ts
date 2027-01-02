import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createInput, type InputState } from '../../src/engine/input';
import { mergeSettings } from '../../src/game/game/intents/settings';
import { initialHudState } from '../../src/game/hud';
import { createSettings, type OptionsDialogController } from '../../src/game/hud/settings';
import { DEFAULT_SETTINGS, type HudIntents } from '../../src/game/hud/state';
import { createUi } from '../../src/game/hud/ui';
import { dispatchMenuAction } from '../../src/game/hud/uiNav';

let panel: OptionsDialogController;
let input: InputState;
let state = initialHudState();
let pad: number[] = [];
let mapping = 'standard';
function button(id: string) {
  const b = panel.dialog.el.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);
  if (!b) throw new Error(`Missing button ${id}`);
  return b;
}
function key(code: string) {
  (document.activeElement ?? document.body).dispatchEvent(
    new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true }),
  );
}
beforeEach(() => {
  state = initialHudState();
  pad = [];
  mapping = 'standard';
  vi.spyOn(navigator, 'getGamepads').mockImplementation(() => [
    {
      connected: true,
      mapping,
      axes: [],
      buttons: Array.from({ length: 16 }, (_, i) => ({
        pressed: pad.includes(i),
        value: pad.includes(i) ? 1 : 0,
      })),
    } as unknown as Gamepad,
  ]);
  input = createInput(document.createElement('canvas'));
  const intents: HudIntents = {
    captureBinding: input.capture,
    command: vi.fn(),
    flow: vi.fn(),
    openStation: vi.fn(),
    toggleInventory: vi.fn(),
    uiSound: vi.fn(),
    settings(patch) {
      state.settings = mergeSettings(state.settings, patch);
      input.setBindings(state.settings.bindings, state.settings.padBindings);
      panel.update(state);
    },
  };
  panel = createSettings(createUi(intents), intents, vi.fn());
  document.body.append(panel.dialog.el);
  panel.update(state);
  panel.setOpen(true);
  panel.selectTab('controls');
});
afterEach(() => {
  panel.setOpen(false);
  panel.dispose();
  panel.dialog.el.remove();
  input.dispose();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
test('Rows: 17 core action rows, ten with pad slots, and a section with the four skill rows', () => {
  expect(panel.dialog.el.querySelectorAll('[data-control-action]')).toHaveLength(17);
  expect(panel.dialog.el.querySelectorAll('[data-pad-action]')).toHaveLength(10);
  const section = panel.dialog.el.querySelector('details');
  expect(section?.querySelectorAll('.opt-bind-row')).toHaveLength(4);
  expect(
    ['skills', 'map', 'atlas'].map((a) => [button(`bind-${a}`).textContent, button(`pad-${a}`).textContent]),
  ).toEqual([
    ['K', 'Pad RS'],
    ['M', 'Pad ↑'],
    ['N', 'Pad ↓'],
  ]);
  expect(button('bind-inventory-1').textContent).toBe('C');
  expect(button('bind-dodge').getAttribute('aria-label')).toBe('Dodge, input 1: Space, change');
  expect(button('bind-attack').disabled).toBe(true);
  expect(button('bind-attack').textContent).toContain('Locked');
  expect(button('remove-attack-0').disabled).toBe(true);
  expect(button('bind-skill4').textContent).toBe('4');
});
test('bind a key, announce the new label, refuse removing the last input, then reset one', () => {
  button('bind-stim').click();
  key('KeyV');
  expect(state.settings.bindings.stim).toEqual(['KeyV']);
  expect(button('bind-stim').textContent).toBe('V');
  const message = panel.dialog.el.querySelector('[aria-live="polite"]');
  expect(message?.textContent).toBe('Stim is now V');
  button('remove-stim-0').click();
  expect(state.settings.bindings.stim).toEqual(['KeyV']);
  expect(message?.textContent).toBe('Every action needs one input');
  button('reset-stim').click();
  expect(state.settings.bindings.stim).toEqual(['KeyQ']);
});
test('Escape cancels dodge capture and leaves the Controls tab open', () => {
  button('bind-dodge').click();
  key('Escape');
  expect(panel.isCapturingKeybind()).toBe(false);
  expect(panel.getActiveTab()).toBe('controls');
  expect(panel.isOpen()).toBe(true);
  expect(state.settings.bindings.dodge).toEqual(['Space']);
  expect(input.pressed('pause')).toBe(false);
});
test('capture expires after eight seconds', () => {
  vi.useFakeTimers();
  button('bind-stim').click();
  vi.advanceTimersByTime(7999);
  expect(panel.isCapturingKeybind()).toBe(true);
  vi.advanceTimersByTime(1);
  expect(panel.isCapturingKeybind()).toBe(false);
  expect(state.settings.bindings.stim).toEqual(['KeyQ']);
});
test.each(['swap', 'replace', 'cancel'])(
  'Space is swallowed during capture and conflict offers %s',
  (choice) => {
    button('add-dodge').click();
    key('KeyR');
    button('bind-stim').click();
    key('Space');
    expect(input.pressed('dodge')).toBe(false);
    expect(button('bind-swap').disabled).toBe(false);
    expect(button('bind-replace').disabled).toBe(false);
    button(`bind-${choice}`).click();
    expect(state.settings.bindings.stim).toEqual([choice === 'cancel' ? 'KeyQ' : 'Space']);
    expect(state.settings.bindings.dodge).toEqual(
      choice === 'cancel' ? ['Space', 'KeyR'] : choice === 'swap' ? ['KeyQ', 'KeyR'] : ['KeyR'],
    );
  },
);
test('replace is blocked when inventory only has I and duplicate attack slots are ignored', () => {
  button('remove-inventory-1').click();
  expect(state.settings.bindings.inventory).toEqual(['KeyI']);
  button('bind-stim').click();
  key('KeyI');
  expect(button('bind-replace').disabled).toBe(true);
  expect(button('bind-swap').disabled).toBe(false);
  button('bind-cancel').click();
  button('add-attack').click();
  key('KeyJ');
  expect(state.settings.bindings.attack).toEqual(['Mouse0', 'KeyJ']);
  expect(panel.isCapturingKeybind()).toBe(false);
  expect(panel.dialog.el.querySelector('[data-testid=bind-swap]')).toBeNull();
});
test('a standard pad captures button 3 and reset all requires confirmation', async () => {
  button('pad-interact').click();
  pad = [3];
  await new Promise(requestAnimationFrame);
  button('bind-swap').click();
  expect(state.settings.padBindings.interact).toContain(3);
  button('bind-stim').click();
  key('KeyV');
  button('controls-reset-defaults').click();
  button('bind-cancel').click();
  expect(state.settings.bindings.stim).toEqual(['KeyV']);
  expect(state.settings.padBindings.interact).toContain(3);
  button('controls-reset-defaults').click();
  button('bind-confirm').click();
  expect(state.settings.bindings).toEqual(DEFAULT_SETTINGS.bindings);
  expect(state.settings.padBindings).toEqual(DEFAULT_SETTINGS.padBindings);
});
test('unknown controller layout disables pad slots', async () => {
  mapping = '';
  await new Promise(requestAnimationFrame);
  expect(button('pad-interact').disabled).toBe(true);
  expect(panel.dialog.el.textContent).toContain('Controller layout not recognised: defaults in use');
});

test('capture consumes window events and a held gamepad button until release', async () => {
  button('bind-dodge').click();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', cancelable: true }));
  expect(input.pressed('pause')).toBe(false);
  button('pad-interact').click();
  pad = [10];
  input.pollGamepad();
  await new Promise(requestAnimationFrame);
  expect(state.settings.padBindings.interact).toEqual([10]);
  input.pollGamepad();
  expect(input.pad.interactPressed).toBe(false);
  pad = [];
  input.pollGamepad();
  pad = [10];
  input.pollGamepad();
  expect(input.pad.interactPressed).toBe(true);
});
test('mouse side buttons bind without firing a gameplay command', () => {
  button('bind-stim').click();
  window.dispatchEvent(new PointerEvent('pointerdown', { button: 3, cancelable: true }));
  expect(state.settings.bindings.stim).toEqual(['Mouse3']);
  expect(button('bind-stim').textContent).toBe('Mouse 4');
  expect(input.pressed('stim')).toBe(false);
});
test('resetting a row asks about a displaced default instead of stealing it', () => {
  button('bind-stim').click();
  key('Space');
  button('bind-swap').click();
  button('reset-stim').click();
  expect(button('bind-swap').disabled).toBe(false);
  button('bind-cancel').click();
  expect(state.settings.bindings.stim).toEqual(['Space']);
  button('reset-stim').click();
  button('bind-swap').click();
  expect(state.settings.bindings.dodge).toEqual(['Space']);
  expect(state.settings.bindings.stim).toEqual(['KeyQ']);
});

test('D-pad moves focus to the next control and A begins capture', () => {
  button('bind-dodge').focus();
  pad = [15];
  dispatchMenuAction(panel.dialog.el, input.pollMenu(10), () => {});
  expect(document.activeElement).toBe(button('remove-dodge-0'));
  pad = [14];
  dispatchMenuAction(panel.dialog.el, input.pollMenu(20), () => {});
  expect(document.activeElement).toBe(button('bind-dodge'));
  pad = [0];
  dispatchMenuAction(panel.dialog.el, input.pollMenu(30), () => {});
  expect(panel.isCapturingKeybind()).toBe(true);
  key('Escape');
  expect(panel.isCapturingKeybind()).toBe(false);
});

test('Shift is reserved for standing ground and Space cannot be removed by a conflict', () => {
  key('ShiftLeft');
  expect(input.held('standGround')).toBe(true);
  expect(input.pressed('dodge')).toBe(false);
  button('bind-stim').click();
  key('Space');
  expect(button('bind-replace').disabled).toBe(true);
  button('bind-cancel').click();
  expect(state.settings.bindings.dodge).toEqual(['Space']);
});

test('a panel action is moved, refuses to lose its last input, asks about conflicts and resets', () => {
  button('bind-map').click();
  key('KeyU');
  expect(state.settings.bindings.map).toEqual(['KeyU']);
  button('remove-map-0').click();
  expect(state.settings.bindings.map).toEqual(['KeyU']);
  button('bind-stim').click();
  key('KeyU');
  expect(button('bind-replace').disabled).toBe(true);
  button('bind-cancel').click();
  button('reset-map').click();
  expect(state.settings.bindings.map).toEqual(['KeyM']);
});

test('a panel action left without a key offers to add one, and its reset asks before taking it', () => {
  state.settings = mergeSettings(state.settings, {
    bindings: { ...state.settings.bindings, stim: ['KeyK'], skills: [] },
  });
  panel.update(state);
  expect(panel.dialog.el.querySelector('[data-testid=bind-skills]')).toBeNull();
  expect(button('add-skills').disabled).toBe(false);
  button('reset-skills').click();
  expect(button('bind-swap').disabled).toBe(true);
  button('bind-cancel').click();
  expect(state.settings.bindings.stim).toEqual(['KeyK']);
  button('add-skills').click();
  key('KeyU');
  expect(state.settings.bindings.skills).toEqual(['KeyU']);
});
