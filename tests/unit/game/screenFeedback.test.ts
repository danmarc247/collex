import { describe, expect, test, vi } from 'vitest';
import { createScreenFeedback } from '../../../src/game/game/screenFeedback';
import { GAME } from '../../../src/game/game/tuning.data';
import type { SimEvent } from '../../../src/sim/events';

const hit = (over: object) =>
  ({ type: 'hit', x: 0, z: 0, amount: 5, player: false, crit: false, killed: false, ...over }) as SimEvent;

const setup = (calm = false) => {
  const addShake = vi.fn();
  return { addShake, feedback: createScreenFeedback({ rig: { addShake }, reducedMotion: () => calm }) };
};

describe('screen feedback', () => {
  test('an explosion shakes the camera once at the configured strength', () => {
    const { feedback, addShake } = setup();
    feedback.handle([{ type: 'explosion', x: 0, z: 0, radius: 3 }]);
    expect(addShake.mock.calls).toEqual([[0.45]]);
  });

  test('a hit on the hero shakes, flashes red and freezes the game for a moment', () => {
    const { feedback, addShake } = setup();
    feedback.handle([hit({ player: true })]);
    expect(addShake).toHaveBeenCalledWith(GAME.shake.hurt);
    expect(feedback.flash.color).toBe(0xd1123f);
    expect(feedback.flash.level).toBeCloseTo(0.22);
    expect(feedback.holds(0.02)).toBe(true);
    expect(feedback.holds(0.02)).toBe(true); // 5 ms are left
    expect(feedback.holds(0.02)).toBe(false);
  });

  test('a plain hit on an enemy only shakes; a critical one also pulses and freezes', () => {
    const { feedback, addShake } = setup();
    feedback.handle([hit({})]);
    expect(addShake).toHaveBeenLastCalledWith(GAME.shake.hit);
    expect(feedback.flash.pulse).toBe(0);
    expect(feedback.holds(0.01)).toBe(false);
    feedback.handle([hit({ crit: true })]);
    expect(addShake).toHaveBeenLastCalledWith(GAME.shake.crit);
    expect(feedback.flash.pulse).toBeCloseTo(0.35);
    expect(feedback.holds(0.01)).toBe(true);
  });

  test('reduced motion keeps the explosion flash at 0.18 without shake or hit-stop', () => {
    const { feedback, addShake } = setup(true);
    feedback.handle([{ type: 'explosion', x: 0, z: 0 } as SimEvent]);
    expect(feedback.flash.level).toBeCloseTo(0.18, 6);
    expect(addShake).not.toHaveBeenCalled();
    expect(feedback.holds(0.01)).toBe(false);
  });
  test('reduced motion: no shake and no freeze, the flash stays', () => {
    const { feedback, addShake } = setup(true);
    feedback.handle([hit({ player: true }), { type: 'explosion', x: 0, z: 0, radius: 3 }]);
    expect(addShake).not.toHaveBeenCalled();
    expect(feedback.holds(0.01)).toBe(false);
    expect(feedback.flash.level).toBeGreaterThan(0);
  });
});
