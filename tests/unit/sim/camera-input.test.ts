import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createInput, DEFAULT_BINDINGS, type InputState } from '../../../src/engine/input';

// Node has no DOM: a bare EventTarget stands in for window and the canvas, and events carry the
// KeyboardEvent / PointerEvent fields the input layer reads.
const win = new EventTarget();
const body = {};

function evt(type: string, props: Record<string, unknown> = {}, cancelable = false): Event {
  const e = new Event(type, { cancelable });
  for (const [k, v] of Object.entries(props)) Object.defineProperty(e, k, { value: v });
  return e;
}
const key = (code: string, extra: Record<string, unknown> = {}, cancelable = false) =>
  evt('keydown', { code, repeat: false, ...extra }, cancelable);
const keyUp = (code: string) => evt('keyup', { code });

let target: EventTarget;
let input: InputState | null = null;

function make(bindings = DEFAULT_BINDINGS): InputState {
  input = createInput(target as unknown as HTMLElement, bindings);
  return input;
}

beforeEach(() => {
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', { activeElement: body, body });
  target = Object.assign(new EventTarget(), {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 100 }),
  });
});
afterEach(() => {
  input?.dispose();
  input = null;
  vi.unstubAllGlobals();
});

describe('default bindings', () => {
  test('the table matches the spec: letters, arrows, mouse and the rest', () => {
    expect(DEFAULT_BINDINGS).toEqual({
      up: ['KeyW', 'ArrowUp'],
      down: ['KeyS', 'ArrowDown'],
      left: ['KeyA', 'ArrowLeft'],
      right: ['KeyD', 'ArrowRight'],
      attack: ['Mouse0', 'KeyJ'],
      dodge: ['Space'],
      standGround: ['ShiftLeft'],
      interact: ['KeyF', 'KeyE'],
      stim: ['KeyQ'],
      inventory: ['KeyI', 'KeyC'],
      skills: ['KeyK'],
      map: ['KeyM'],
      atlas: ['KeyN'],
      guide: ['KeyH'],
      camLeft: ['KeyZ'],
      camRight: ['KeyX'],
      pause: ['Escape'],
      skill1: ['Digit1'],
      skill2: ['Digit2'],
      skill3: ['Digit3'],
      skill4: ['Digit4'],
    });
  });

  test('letters and arrows are equal: ArrowLeft holds the left action', () => {
    const i = make();
    window.dispatchEvent(key('ArrowLeft'));
    expect(i.held('left')).toBe(true);
  });

  test('press and hold: pressed lasts one frame, held lasts until the key goes up', () => {
    const i = make();
    window.dispatchEvent(key('KeyW'));
    expect(i.pressed('up')).toBe(true);
    expect(i.held('up')).toBe(true);
    i.endFrame();
    expect(i.pressed('up')).toBe(false);
    expect(i.held('up')).toBe(true);
    window.dispatchEvent(keyUp('KeyW'));
    expect(i.held('up')).toBe(false);
  });

  test('auto-repeat is ignored: a repeated keydown does not press again', () => {
    const i = make();
    window.dispatchEvent(key('KeyW'));
    i.endFrame();
    window.dispatchEvent(key('KeyW', { repeat: true }));
    expect(i.pressed('up')).toBe(false);
  });

  test('remapping: dodge on KeyV only, Space no longer dodges', () => {
    const i = make({ ...DEFAULT_BINDINGS, dodge: ['KeyV'] });
    window.dispatchEvent(key('Space'));
    expect(i.pressed('dodge')).toBe(false);
    window.dispatchEvent(key('KeyV'));
    expect(i.pressed('dodge')).toBe(true);
  });

  test('focus loss releases every held key and the held mouse buttons', () => {
    const i = make();
    window.dispatchEvent(key('KeyD'));
    window.dispatchEvent(key('ShiftLeft'));
    target.dispatchEvent(evt('pointerdown', { button: 0, clientX: 1, clientY: 1 }));
    target.dispatchEvent(evt('pointerdown', { button: 2, clientX: 1, clientY: 1 }));
    expect([i.held('right'), i.held('standGround'), i.leftHeld, i.rightHeld]).toEqual([
      true,
      true,
      true,
      true,
    ]);
    window.dispatchEvent(evt('blur'));
    expect([i.held('right'), i.held('standGround'), i.leftHeld, i.rightHeld]).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });

  test('Shift stands still: ShiftLeft holds standGround and presses no dodge', () => {
    const i = make();
    window.dispatchEvent(key('ShiftLeft'));
    expect(i.held('standGround')).toBe(true);
    expect(i.pressed('dodge')).toBe(false);
  });

  test('typing in a text field does not move the character', () => {
    const i = make();
    window.dispatchEvent(key('KeyW', { target: { tagName: 'INPUT' } }));
    expect(i.held('up')).toBe(false);
  });

  test('Space with the page focused has its default action prevented', () => {
    make();
    const e = key('Space', {}, true);
    window.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
  });
});

describe('mouse, wheel and pad', () => {
  test('left button is held until it goes up, even when the pointer leaves the canvas', () => {
    const i = make();
    target.dispatchEvent(evt('pointerdown', { button: 0, clientX: 100, clientY: 50 }));
    expect(i.held('attack')).toBe(true);
    expect(i.pointer.inside).toBe(true);
    expect(Math.abs(i.pointer.x) + Math.abs(i.pointer.y)).toBe(0);
    window.dispatchEvent(evt('pointerup', { button: 0 }));
    expect(i.held('attack')).toBe(false);
  });

  test('right button counts as held and blocks the context menu', () => {
    const i = make();
    target.dispatchEvent(evt('pointerdown', { button: 2, clientX: 0, clientY: 0 }));
    expect(i.rightHeld).toBe(true);
    const menu = evt('contextmenu', {}, true);
    target.dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(true);
  });

  test('wheel reports the sign of each step and resets each frame', () => {
    const i = make();
    target.dispatchEvent(evt('wheel', { deltaY: 240 }, true));
    expect(i.wheel).toBe(1);
    i.endFrame();
    expect(i.wheel).toBe(0);
  });

  test('middle drag adds horizontal pixels to the orbit drag', () => {
    const i = make();
    target.dispatchEvent(evt('pointerdown', { button: 1, clientX: 0, clientY: 0 }));
    window.dispatchEvent(evt('pointermove', { clientX: 5, clientY: 0, movementX: 7 }));
    expect(i.orbitDrag).toBe(7);
  });

  test('no pad connected: the pad is inactive and all its values are zero', () => {
    const i = make();
    vi.stubGlobal('navigator', { getGamepads: () => [null] });
    i.pollGamepad();
    expect(i.pad.active).toBe(false);
    expect(i.pad.moveX).toBe(0);
    expect(i.pad.attack).toBe(false);
  });

  test('left stick inside the 0.18 dead zone gives no move; B gives dodgePressed on the first frame only', () => {
    const i = make();
    const buttons = Array.from({ length: 16 }, (_, n) => ({ pressed: n === 1, value: n === 1 ? 1 : 0 }));
    vi.stubGlobal('navigator', {
      getGamepads: () => [{ connected: true, axes: [0.1, 0, 0, 0], buttons }],
    });
    i.pollGamepad();
    expect(i.pad.active).toBe(true);
    expect(i.pad.moveX).toBe(0);
    expect(i.pad.dodgePressed).toBe(true);
    i.pollGamepad();
    expect(i.pad.dodgePressed).toBe(false);
    i.pollGamepad();
    expect(i.pad.dodgePressed).toBe(false);
  });
});

test('steering releases a minimap button before a dodge, but menu controls keep focus', () => {
  let playing = true;
  input = createInput(
    target as unknown as HTMLElement,
    { ...DEFAULT_BINDINGS, inventory: ['KeyI'] },
    { playing: () => playing },
  );
  const blur = vi.fn();
  vi.stubGlobal('document', { activeElement: { tagName: 'BUTTON', blur }, body });
  expect(window.dispatchEvent(key('Space', {}, true))).toBe(false);
  expect(input.pressed('dodge')).toBe(true);
  expect(blur).toHaveBeenCalledOnce();
  expect(window.dispatchEvent(key('Tab', {}, true))).toBe(false);
  playing = false;
  expect(window.dispatchEvent(key('Enter', {}, true))).toBe(true);
  expect(blur).toHaveBeenCalledTimes(2);
});

test('R stands still without dodging unless it belongs to a custom binding', () => {
  const i = make();
  window.dispatchEvent(key('KeyR'));
  expect(i.shiftHeld).toBe(true);
  expect(i.pressed('dodge')).toBe(false);
  window.dispatchEvent(key('ShiftRight'));
  window.dispatchEvent(keyUp('KeyR'));
  expect(i.shiftHeld).toBe(true);
  window.dispatchEvent(keyUp('ShiftRight'));
  expect(i.shiftHeld).toBe(false);
  i.setBindings({ ...DEFAULT_BINDINGS, stim: ['KeyR'] });
  window.dispatchEvent(key('KeyR'));
  expect(i.shiftHeld).toBe(false);
  expect(i.pressed('stim')).toBe(true);
});
