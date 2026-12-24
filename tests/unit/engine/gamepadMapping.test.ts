import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createInput, type InputState } from '../../../src/engine/input';

let input: InputState;
let held: number[] = [];
let axes = [0, 0, 0, 0];
let connected = true;
let mapping = 'standard';

beforeEach(() => {
  held = [];
  axes = [0, 0, 0, 0];
  connected = true;
  mapping = 'standard';
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', { body: {}, activeElement: null });
  vi.stubGlobal('navigator', {
    getGamepads: () => [
      {
        connected,
        mapping,
        axes,
        buttons: Array.from({ length: 16 }, (_, i) => ({
          pressed: held.includes(i),
          value: held.includes(i) ? 1 : 0,
        })),
      },
    ],
  });
  input = createInput(new EventTarget() as unknown as HTMLElement);
});
afterEach(() => {
  input.dispose();
  vi.unstubAllGlobals();
});

const poll = (buttons: number[] = []) => {
  held = buttons;
  input.pollGamepad();
  return input.pad;
};

describe('gamepad mapping', () => {
  test('sticks rescale past the dead zone, clamp diagonals to length 1 and flip Y', () => {
    axes = [0.59, 0, 0, -1];
    const p = poll();
    expect(p.moveX).toBeCloseTo(0.5);
    expect(p.aimY).toBeCloseTo(1);
    axes = [1, -1, 0.2, 0];
    poll();
    expect(Math.hypot(p.moveX, p.moveY)).toBeCloseTo(1);
    expect(p.moveY).toBeGreaterThan(0);
    expect(p.aimX).toBe(0);
  });

  test('RB is stim, RT attacks, Back and Start fire on the edge only', () => {
    expect(poll([5]).stimPressed).toBe(true);
    expect(poll([7]).attack).toBe(true);
    const p = poll([8, 9]);
    expect([p.inventoryPressed, p.pausePressed]).toEqual([true, true]);
    poll([8, 9]);
    expect([p.inventoryPressed, p.pausePressed]).toEqual([false, false]);
  });

  test('D-pad turns the camera and cancels out when both are held', () => {
    expect(poll([15]).camTurn).toBe(1);
    expect(poll([14]).camTurn).toBe(-1);
    expect(poll([14, 15]).camTurn).toBe(0);
  });

  test('reconnecting with a button held counts as a new press', () => {
    poll([9]);
    connected = false;
    expect(poll([9]).active).toBe(false);
    connected = true;
    expect(poll([9]).pausePressed).toBe(true);
  });

  test('Edge buttons: B held across three frames presses dodge on the first only', () => {
    expect([0, 1, 2].map(() => poll([1]).dodgePressed)).toEqual([true, false, false]);
  });

  test('Pad disconnected: the pad is inactive and all pad values are zero', () => {
    axes = [1, -1, 1, 1];
    poll([0, 1, 2, 3, 5, 7, 8, 9, 15]);
    connected = false;
    expect(poll([0, 1, 2, 3, 5, 7, 8, 9, 15])).toEqual({
      active: false,
      moveX: 0,
      moveY: 0,
      aimX: 0,
      aimY: 0,
      attack: false,
      dodgePressed: false,
      interactPressed: false,
      stimPressed: false,
      skillPressed: [false, false, false, false],
      inventoryPressed: false,
      pausePressed: false,
      camTurn: 0,
    });
  });

  test('idle pad does not count as a user gesture', () => {
    poll();
    expect(input.gesture).toBe(false);
  });
});

test('reassigning button zero to interact stops attack and triggers only on the edge', () => {
  input.setBindings(input.getBindings(), { interact: [0] });
  expect(poll([0])).toMatchObject({ interactPressed: true, attack: false });
  expect(poll([0]).interactPressed).toBe(false);
  expect(poll([7]).attack).toBe(true);
  expect(poll([2]).interactPressed).toBe(false);
});
test('nonstandard controllers keep the built-in layout', () => {
  mapping = 'unknown';
  input.setBindings(input.getBindings(), { interact: [0] });
  expect(poll([0])).toMatchObject({ interactPressed: false, attack: true });
  expect(poll([2]).interactPressed).toBe(true);
});
test('remapped buttons keep skill chords and pause independent', () => {
  input.setBindings(input.getBindings(), { interact: [10], camRight: [11], dodge: [12], stim: [13] });
  expect(poll([10, 11, 12, 13, 9])).toMatchObject({
    interactPressed: true,
    camTurn: 1,
    dodgePressed: true,
    stimPressed: true,
    pausePressed: true,
  });
  expect(poll([4, 2])).toMatchObject({
    skillPressed: [true, false, false, false],
    dodgePressed: false,
    interactPressed: false,
  });
});

describe('LB is dodge and opens the skill chords', () => {
  let now = 1000;
  const after = (ms: number, buttons: number[]) => {
    now += ms;
    const clock = vi.spyOn(performance, 'now').mockReturnValue(now);
    const pad = { ...poll(buttons), skill: input.pad.skillPressed[0] };
    clock.mockRestore();
    return pad;
  };

  test('Shoulder held for a skill: neither pressing LB nor letting it go dodges', () => {
    expect(after(0, [4]).dodgePressed).toBe(false);
    expect(after(80, [4, 2])).toMatchObject({ skill: true, dodgePressed: false });
    expect(after(80, [4]).dodgePressed).toBe(false);
    expect(after(16, []).dodgePressed).toBe(false);
    after(100, [4]);
    expect(after(500, []).dodgePressed).toBe(false);
  });

  test('Shoulder tapped: LB dodges once when it comes up, B at once', () => {
    after(0, [4]);
    expect(after(90, []).dodgePressed).toBe(true);
    expect(after(16, []).dodgePressed).toBe(false);
    expect(after(16, [1]).dodgePressed).toBe(true);
  });
});

describe('menu pad', () => {
  test('D-pad down repeats at 350 ms then every 110 ms and releases immediately', () => {
    held = [13];
    const moves = [];
    for (let ms = 0; ms <= 700; ms++) if (input.pollMenu(ms) === 'next') moves.push(ms);
    expect(moves).toEqual([0, 350, 460, 570, 680]);
    held = [];
    expect(input.pollMenu(790)).toBeNull();
    held = [12];
    expect(input.pollMenu(791)).toBe('previous');
  });
  test('raw stick crosses 0.5 in either direction and disconnect resets repeats', () => {
    for (const y of [0.4, 0.5, -0.5]) {
      axes[1] = y;
      expect(input.pollMenu(0)).toBeNull();
    }
    axes[1] = 0.51;
    expect(input.pollMenu(1)).toBe('next');
    axes[1] = -0.51;
    expect(input.pollMenu(2)).toBe('previous');
    connected = false;
    expect(input.pollMenu(3)).toBeNull();
    connected = true;
    expect(input.pollMenu(4)).toBe('previous');
  });
  test('activation and back are edges, and their held buttons cannot reach gameplay', () => {
    for (const [button, action] of [
      [0, 'activate'],
      [1, 'back'],
    ] as const) {
      held = [button];
      expect(input.pollMenu(1)).toBe(action);
      expect(input.pollMenu(2)).toBeNull();
      input.pollGamepad();
      expect(input.pad.attack).toBe(false);
      expect(input.pad.interactPressed).toBe(false);
      expect(input.pad.dodgePressed).toBe(false);
      held = [];
      input.pollGamepad();
    }
    held = [0];
    input.pollGamepad();
    expect(input.pad.attack).toBe(true);
    expect(input.pollMenu(10)).toBeNull();
  });
});
