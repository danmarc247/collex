import { describe, expect, test } from 'vitest';
import { createMenuPad, menuPadMask, pollMenuScroll } from '../../../src/engine/menuPad';

function makePad(buttons: number[], axes: number[], mapping: GamepadMappingType = 'standard'): Gamepad {
  return {
    connected: true,
    mapping,
    axes,
    buttons: Array.from({ length: 16 }, (_, i) => ({
      pressed: buttons.includes(i),
      touched: buttons.includes(i),
      value: buttons.includes(i) ? 1 : 0,
    })),
  } as unknown as Gamepad;
}

describe('menuPad expanded actions, non-standard pads, and right-stick scroll', () => {
  test('maps D-pad and left stick to 4-way directions with 350/110ms repeat', () => {
    const poll = createMenuPad();
    expect(poll(0, 1 << 14, 1 << 14, [])).toBe('left');
    expect(poll(100, 1 << 14, 0, [])).toBeNull();
    expect(poll(350, 1 << 14, 0, [])).toBe('left');
    expect(poll(460, 1 << 14, 0, [])).toBe('left');
    expect(poll(470, 0, 0, [0.8, 0])).toBe('right');
    expect(poll(480, 0, 0, [0, -0.8])).toBe('up');
    expect(poll(490, 0, 0, [0, 0.8])).toBe('down');
    expect(poll(500, 0, 0, [0.49, 0.49])).toBeNull();
  });

  test('maps face, shoulder, trigger, Back, and Start button edges', () => {
    const poll = createMenuPad();
    const cases: readonly (readonly [number, string])[] = [
      [0, 'activate'],
      [1, 'back'],
      [2, 'actionX'],
      [3, 'actionY'],
      [4, 'tabPrev'],
      [5, 'tabNext'],
      [6, 'zoomOut'],
      [7, 'zoomIn'],
      [8, 'toggleInventory'],
      [9, 'pause'],
    ];
    for (const [btn, expected] of cases) {
      expect(poll(10, 1 << btn, 1 << btn, [])).toBe(expected);
      expect(poll(11, 1 << btn, 0, [])).toBeNull();
    }
  });

  test('reads button masks from non-standard pads and applies 0.25 deadzone on right stick scroll', () => {
    const pad = makePad([0, 4, 10], [0, 0, 0.15, -0.18], '');
    expect(menuPadMask(pad)).toBe((1 << 0) | (1 << 4) | (1 << 10));
    expect(pollMenuScroll(pad)).toEqual({ x: 0, y: 0 });

    const active = makePad([], [0, 0, 0.75, -1], '');
    const scroll = pollMenuScroll(active);
    expect(scroll.x).toBeGreaterThan(0.4);
    expect(scroll.y).toBeLessThan(-0.7);
  });
});
