import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  createInput,
  DEFAULT_BINDINGS,
  type InputOptions,
  type InputState,
  mapSkillActions,
} from '../../../src/engine/input';
import { type Command, emptyActions, noActions, resetActions } from '../../../src/sim/actions';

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

function makeGamepadButtons(pressedIndices: readonly number[]) {
  const active = new Set(pressedIndices);
  return Array.from({ length: 16 }, (_, n) => ({
    pressed: active.has(n),
    value: active.has(n) ? 1 : 0,
  }));
}

let target: EventTarget & { getBoundingClientRect: ReturnType<typeof vi.fn> };
let input: InputState | null = null;

function make(bindings = DEFAULT_BINDINGS, options?: InputOptions): InputState {
  input = createInput(target as unknown as HTMLElement, bindings, options);
  return input;
}

beforeEach(() => {
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', { activeElement: body, body });
  target = Object.assign(new EventTarget(), {
    getBoundingClientRect: vi.fn(() => ({ left: 10, top: 20, width: 200, height: 100 })),
  });
});

afterEach(() => {
  input?.dispose();
  input = null;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('src/sim/actions.ts skill & command extensions', () => {
  test('noActions() and emptyActions() default skill1..skill4 to false', () => {
    const a = noActions();
    expect(a.skill1).toBe(false);
    expect(a.skill2).toBe(false);
    expect(a.skill3).toBe(false);
    expect(a.skill4).toBe(false);

    const b = emptyActions();
    expect(b).toEqual(a);
  });

  test('resetActions() zeroes all movement, combat, skill1..skill4, moveTo, and commands', () => {
    const a = noActions();
    a.moveX = 1;
    a.moveZ = -1;
    a.aimX = 5;
    a.aimZ = 8;
    a.attack = true;
    a.dodge = true;
    a.interact = true;
    a.openStation = 'merchant';
    a.skill1 = true;
    a.skill2 = true;
    a.skill3 = true;
    a.skill4 = true;
    a.moveTo = { x: 3, z: 4 };
    a.commands.push({ type: 'toggle_lock', itemId: 42 });

    const returned = resetActions(a);
    expect(returned).toBe(a);
    expect(a).toEqual(noActions());
  });

  test('Command union accepts assign_skill, swap_skill_slots, toggle_lock, and apply_ailment', () => {
    const a = noActions();
    const cmds: Command[] = [
      { type: 'assign_skill', slot: 0, skillId: 'arc_lash' },
      { type: 'assign_skill', slot: 3, skillId: null },
      { type: 'swap_skill_slots', a: 0, b: 2 },
      { type: 'toggle_lock', itemId: 101 },
      { type: 'apply_ailment', ailment: 'burn', amount: 25 },
      { type: 'apply_ailment', ailment: 'poison', amount: 15 },
      { type: 'apply_ailment', ailment: 'shock', amount: 30 },
    ];
    a.commands.push(...cmds);
    expect(a.commands).toHaveLength(7);
  });

  test('src/sim/actions.ts contains zero references to three, DOM, random, timers, or window', () => {
    const text = readFileSync(join(process.cwd(), 'src/sim/actions.ts'), 'utf8');
    expect(text).not.toMatch(/\b(three|document|window|navigator|Math\.random|Date\.now|performance\.now)\b/);
  });
});

describe('Digit1-Digit4 (skill1-skill4) keyboard bindings & overlay capture', () => {
  test('DEFAULT_BINDINGS maps Digit1..Digit4 to skill1..skill4', () => {
    expect(DEFAULT_BINDINGS.skill1).toEqual(['Digit1']);
    expect(DEFAULT_BINDINGS.skill2).toEqual(['Digit2']);
    expect(DEFAULT_BINDINGS.skill3).toEqual(['Digit3']);
    expect(DEFAULT_BINDINGS.skill4).toEqual(['Digit4']);
  });

  test('Digit1..Digit4 set skill1..skill4 actions for one frame, ignoring repeats', () => {
    const i = make();
    const actions = noActions();

    window.dispatchEvent(key('Digit1'));
    window.dispatchEvent(key('Digit3'));
    i.readSkillActions(actions);
    expect(actions.skill1).toBe(true);
    expect(actions.skill2).toBe(false);
    expect(actions.skill3).toBe(true);
    expect(actions.skill4).toBe(false);
    expect(i.held('skill1')).toBe(true);
    expect(i.held('skill3')).toBe(true);

    i.endFrame();
    window.dispatchEvent(key('Digit1', { repeat: true }));
    i.readSkillActions(actions);
    expect(actions.skill1).toBe(false);
    expect(actions.skill3).toBe(false);
    expect(i.held('skill1')).toBe(true);

    window.dispatchEvent(keyUp('Digit1'));
    window.dispatchEvent(keyUp('Digit3'));
    expect(i.held('skill1')).toBe(false);
    expect(i.held('skill3')).toBe(false);

    window.dispatchEvent(key('Digit2'));
    window.dispatchEvent(key('Digit4'));
    i.readSkillActions(actions);
    expect(actions.skill2).toBe(true);
    expect(actions.skill4).toBe(true);
  });

  test('respects overlay capture predicate and explicit captured flag by forcing skill1..skill4 false', () => {
    let overlayOpen = true;
    const i = make(DEFAULT_BINDINGS, { capture: () => overlayOpen });
    const actions = noActions();

    window.dispatchEvent(key('Digit1'));
    window.dispatchEvent(key('Digit2'));
    i.readSkillActions(actions);
    expect(actions.skill1).toBe(false);
    expect(actions.skill2).toBe(false);

    // Explicitly passing captured = true overrides even when capture() is false.
    overlayOpen = false;
    window.dispatchEvent(key('Digit3'));
    i.readSkillActions(actions, true);
    expect(actions.skill3).toBe(false);

    // When capture is inactive, Digit3 maps through.
    i.readSkillActions(actions);
    expect(actions.skill1).toBe(true);
    expect(actions.skill2).toBe(true);
    expect(actions.skill3).toBe(true);
    expect(actions.skill4).toBe(false);

    // mapSkillActions directly clears pre-existing true flags when captured.
    mapSkillActions(i, actions, true);
    expect(actions.skill1).toBe(false);
    expect(actions.skill2).toBe(false);
    expect(actions.skill3).toBe(false);
    expect(actions.skill4).toBe(false);
  });

  test('ignores Digit1..Digit4 when typing inside editable elements', () => {
    const i = make();
    const actions = noActions();

    window.dispatchEvent(key('Digit1', { target: { tagName: 'INPUT' } }));
    window.dispatchEvent(key('Digit2', { target: { tagName: 'TEXTAREA' } }));
    window.dispatchEvent(key('Digit3', { target: { tagName: 'DIV', isContentEditable: true } }));

    i.readSkillActions(actions);
    expect(actions.skill1).toBe(false);
    expect(actions.skill2).toBe(false);
    expect(actions.skill3).toBe(false);
  });

  test('supports remapped skill keys', () => {
    const i = make({ ...DEFAULT_BINDINGS, skill1: ['KeyR'], skill4: ['KeyT'] });
    const actions = noActions();

    window.dispatchEvent(key('Digit1'));
    i.readSkillActions(actions);
    expect(actions.skill1).toBe(false);

    window.dispatchEvent(key('KeyR'));
    window.dispatchEvent(key('KeyT'));
    i.readSkillActions(actions);
    expect(actions.skill1).toBe(true);
    expect(actions.skill4).toBe(true);
  });
});

describe('gamepad shoulder+face chords for skill1..skill4', () => {
  test('LB + X/Y/B/A trigger pad.skillPressed[0..3] on rising edge without firing normal face actions', () => {
    const i = make();
    const actions = noActions();
    let buttons = makeGamepadButtons([4]); // Hold LB

    vi.stubGlobal('navigator', {
      getGamepads: () => [{ connected: true, axes: [0, 0, 0, 0], buttons }],
    });

    // Frame 1: LB pressed alone -> dodgePressed, no skill chord.
    i.pollGamepad();
    expect(i.pad.dodgePressed).toBe(true);
    expect(i.pad.skillPressed).toEqual([false, false, false, false]);

    // Frame 2: LB held + X (2) pressed -> skill1 only, not interactPressed.
    buttons = makeGamepadButtons([4, 2]);
    i.pollGamepad();
    expect(i.pad.skillPressed).toEqual([true, false, false, false]);
    expect(i.pad.interactPressed).toBe(false);
    expect(i.pad.dodgePressed).toBe(false);
    i.readSkillActions(actions);
    expect(actions.skill1).toBe(true);
    expect(actions.skill2).toBe(false);

    // Frame 3: LB + X still held -> no repeat trigger.
    i.pollGamepad();
    expect(i.pad.skillPressed).toEqual([false, false, false, false]);

    // Frame 4: LB + Y (3), B (1), A (0) pressed -> skill2, skill3, skill4 without stim/dodge/attack.
    buttons = makeGamepadButtons([4, 3, 1, 0]);
    i.pollGamepad();
    expect(i.pad.skillPressed).toEqual([false, true, true, true]);
    expect(i.pad.stimPressed).toBe(false);
    expect(i.pad.dodgePressed).toBe(false);
    expect(i.pad.attack).toBe(false);
    expect(i.gesture).toBe(true);
    i.readSkillActions(actions);
    expect(actions.skill1).toBe(false);
    expect(actions.skill2).toBe(true);
    expect(actions.skill3).toBe(true);
    expect(actions.skill4).toBe(true);
  });

  test('LT + face chords work and overlay capture blocks gamepad skill actions', () => {
    let blocked = false;
    const i = make(DEFAULT_BINDINGS, { capture: () => blocked });
    const actions = noActions();
    let buttons = makeGamepadButtons([6, 2]); // LT + X on same frame

    vi.stubGlobal('navigator', {
      getGamepads: () => [{ connected: true, axes: [0, 0, 0, 0], buttons }],
    });

    i.pollGamepad();
    expect(i.pad.skillPressed).toEqual([true, false, false, false]);
    i.readSkillActions(actions);
    expect(actions.skill1).toBe(true);

    // Now block via overlay capture and trigger LT + Y.
    blocked = true;
    buttons = makeGamepadButtons([6, 3]);
    i.pollGamepad();
    expect(i.pad.skillPressed).toEqual([false, true, false, false]);
    i.readSkillActions(actions);
    expect(actions.skill2).toBe(false);

    // Disconnect clears skillPressed.
    buttons = makeGamepadButtons([]);
    vi.stubGlobal('navigator', { getGamepads: () => [null] });
    i.pollGamepad();
    expect(i.pad.active).toBe(false);
    expect(i.pad.skillPressed).toEqual([false, false, false, false]);
  });
});

describe('createViewportCache integration in createInput (zero layout thrashing)', () => {
  test('pointermove invokes getBoundingClientRect zero times in steady state and normalizes coordinates', () => {
    const i = make();
    // Measured once up front during createInput().
    expect(target.getBoundingClientRect).toHaveBeenCalledTimes(1);
    target.getBoundingClientRect.mockClear();

    // Dispatch 100 pointermove events across the cached [10..210, 20..120] rect.
    for (let step = 0; step < 100; step++) {
      window.dispatchEvent(evt('pointermove', { clientX: 10 + step * 2, clientY: 70 }));
    }
    expect(target.getBoundingClientRect).toHaveBeenCalledTimes(0);

    // Exact center (110, 70) -> (0, 0), inside = true.
    window.dispatchEvent(evt('pointermove', { clientX: 110, clientY: 70 }));
    expect(i.pointer.inside).toBe(true);
    expect(i.pointer.x).toBeCloseTo(0, 6);
    expect(i.pointer.y).toBeCloseTo(0, 6);

    // Top-left (10, 20) -> (-1, 1).
    window.dispatchEvent(evt('pointermove', { clientX: 10, clientY: 20 }));
    expect(i.pointer.inside).toBe(true);
    expect(i.pointer.x).toBeCloseTo(-1, 6);
    expect(i.pointer.y).toBeCloseTo(1, 6);

    // Outside keeps last position and marks inside = false.
    window.dispatchEvent(evt('pointermove', { clientX: 500, clientY: 500 }));
    expect(i.pointer.inside).toBe(false);
    expect(i.pointer.x).toBeCloseTo(-1, 6);
    expect(i.pointer.y).toBeCloseTo(1, 6);

    // Still zero getBoundingClientRect calls on pointerdown/pointermove!
    target.dispatchEvent(evt('pointerdown', { button: 0, clientX: 210, clientY: 120 }));
    expect(i.pointer.inside).toBe(true);
    expect(i.pointer.x).toBeCloseTo(1, 6);
    expect(i.pointer.y).toBeCloseTo(-1, 6);
    expect(target.getBoundingClientRect).toHaveBeenCalledTimes(0);
  });

  test('refreshes bounds lazily once after window resize and disconnects ResizeObserver on dispose()', () => {
    const observe = vi.fn();
    const disconnect = vi.fn();
    let roCallback: ((entries: Array<{ contentRect: DOMRectReadOnly }>) => void) | null = null;

    class MockResizeObserver {
      constructor(cb: (entries: Array<{ contentRect: DOMRectReadOnly }>) => void) {
        roCallback = cb;
      }
      observe = observe;
      disconnect = disconnect;
      unobserve = vi.fn();
    }
    vi.stubGlobal('ResizeObserver', MockResizeObserver);

    const i = make();
    expect(observe).toHaveBeenCalledTimes(1);
    expect(target.getBoundingClientRect).toHaveBeenCalledTimes(1);
    target.getBoundingClientRect.mockClear();

    // Update underlying bounds and dispatch window resize: lazy invalidation only.
    target.getBoundingClientRect.mockReturnValue({ left: 0, top: 0, width: 400, height: 200 });
    window.dispatchEvent(evt('resize'));
    expect(target.getBoundingClientRect).toHaveBeenCalledTimes(0);

    // Next pointermove refreshes once, then caches again.
    window.dispatchEvent(evt('pointermove', { clientX: 200, clientY: 100 }));
    expect(target.getBoundingClientRect).toHaveBeenCalledTimes(1);
    expect(i.pointer.x).toBeCloseTo(0, 6);
    expect(i.pointer.y).toBeCloseTo(0, 6);

    window.dispatchEvent(evt('pointermove', { clientX: 400, clientY: 0 }));
    expect(target.getBoundingClientRect).toHaveBeenCalledTimes(1);
    expect(i.pointer.x).toBeCloseTo(1, 6);
    expect(i.pointer.y).toBeCloseTo(1, 6);

    // ResizeObserver callback also updates cached bounds.
    target.getBoundingClientRect.mockReturnValue({ left: 0, top: 0, width: 100, height: 100 });
    (roCallback as ((entries: { contentRect: DOMRectReadOnly }[]) => void) | null)?.([
      { contentRect: { left: 0, top: 0, width: 100, height: 100 } as DOMRectReadOnly },
    ]);
    expect(target.getBoundingClientRect).toHaveBeenCalledTimes(2);

    // dispose() disconnects ResizeObserver via viewportCache.dispose() and stops listeners.
    i.dispose();
    expect(disconnect).toHaveBeenCalledTimes(1);
    target.getBoundingClientRect.mockClear();
    window.dispatchEvent(evt('pointermove', { clientX: 50, clientY: 50 }));
    expect(target.getBoundingClientRect).toHaveBeenCalledTimes(0);
  });
});

describe('Firefox browser differences', () => {
  test("/ and ' do not open quick find", () => {
    make();
    for (const k of ['/', "'"]) {
      const e = evt('keydown', { code: 'Slash', key: k, repeat: false }, true);
      window.dispatchEvent(e);
      expect(e.defaultPrevented).toBe(true);
    }
    const shortcut = evt('keydown', { code: 'Slash', key: '/', ctrlKey: true, repeat: false }, true);
    window.dispatchEvent(shortcut);
    expect(shortcut.defaultPrevented).toBe(false);
  });

  test('a button whose pointerup was lost to a context menu is released on the next move', () => {
    const i = make();
    target.dispatchEvent(evt('pointerdown', { button: 2, clientX: 110, clientY: 70 }));
    window.dispatchEvent(evt('pointermove', { clientX: 110, clientY: 70, buttons: 2 }));
    expect(i.rightHeld).toBe(true);
    window.dispatchEvent(evt('pointermove', { clientX: 111, clientY: 70, buttons: 0 }));
    expect(i.rightHeld).toBe(false);
  });
});
