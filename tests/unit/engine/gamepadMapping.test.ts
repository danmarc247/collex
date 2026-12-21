import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createInput, type InputState } from '../../../src/engine/input';

let input: InputState;
let held: number[] = [];
let axes = [0, 0, 0, 0];
let connected = true;

beforeEach(() => {
  held = [];
  axes = [0, 0, 0, 0];
  connected = true;
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', { body: {}, activeElement: null });
  vi.stubGlobal('navigator', {
    getGamepads: () => [
      {
        connected,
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

  test('idle pad does not count as a user gesture', () => {
    poll();
    expect(input.gesture).toBe(false);
  });
});
