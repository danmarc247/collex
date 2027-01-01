import { readFileSync } from 'node:fs';
import { describe, expect, test, vi } from 'vitest';
import { WOUND } from '../../../src/engine/woundEdge';
import { FEEDBACK } from '../../../src/game/contracts/feedback';
import { createScreenFeedback } from '../../../src/game/game/screenFeedback';
import { createSim, destroySim } from '../../../src/sim/create';
import type { SimEvent } from '../../../src/sim/world/events';
import { Enemy } from '../../../src/sim/world/traits';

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
    expect(addShake.mock.calls).toEqual([[0.6]]);
  });

  test('a hit on the hero shakes, reddens the rim and freezes the game for a moment', () => {
    const { feedback, addShake } = setup();
    feedback.handle([hit({ player: true })]);
    expect(addShake).toHaveBeenCalledWith(0.35);
    expect(feedback.wound.frame.color).toBe(0xd1123f);
    expect(feedback.wound.frame.level).toBe(1);
    expect(feedback.flash.starts).toBe(0);
    expect(feedback.holds(0.02)).toBe(true);
    expect(feedback.holds(0.02)).toBe(true);
    expect(feedback.holds(0.02)).toBe(false);
  });

  test('a plain hit on an enemy only shakes; a critical one also pulses and freezes', () => {
    const { feedback, addShake } = setup();
    feedback.handle([hit({})]);
    expect(addShake).toHaveBeenLastCalledWith(0.08);
    expect(feedback.flash.pulse).toBe(0);
    expect(feedback.holds(0.01)).toBe(false);
    feedback.handle([hit({ crit: true })]);
    expect(addShake).toHaveBeenLastCalledWith(0.22);
    expect(feedback.flash.pulse).toBeCloseTo(0.35);
    expect(feedback.holds(0.01)).toBe(true);
  });

  test('reduced motion keeps the explosion flash at 0.15 without shake or hit-stop', () => {
    const { feedback, addShake } = setup(true);
    feedback.handle([{ type: 'explosion', x: 0, z: 0 } as SimEvent]);
    expect(feedback.flash.level).toBeCloseTo(0.15, 6);
    expect(addShake).not.toHaveBeenCalled();
    expect(feedback.holds(0.01)).toBe(false);
  });
  test('an explosion shakes and flashes; the contained one of a canister only shakes', () => {
    const { feedback, addShake } = setup();
    feedback.handle([{ type: 'explosion', x: 0, z: 0, radius: 3, contained: true }]);
    expect(addShake).toHaveBeenLastCalledWith(FEEDBACK.explosion.shake);
    expect(feedback.flash.starts).toBe(0);
    feedback.handle([{ type: 'explosion', x: 0, z: 0, radius: 3 }]);
    expect(feedback.flash.starts).toBe(1);
  });

  test('reduced motion: no shake and no freeze, the red rim stays', () => {
    const { feedback, addShake } = setup(true);
    feedback.handle([hit({ player: true }), { type: 'explosion', x: 0, z: 0, radius: 3 }]);
    expect(addShake).not.toHaveBeenCalled();
    expect(feedback.holds(0.01)).toBe(false);
    expect(feedback.wound.frame.level).toBeGreaterThan(0);
  });
});

describe('rulebook feedback timing', () => {
  test('ten ordinary hits in sixty steps never stop play', () => {
    const { feedback } = setup();
    for (let i = 0; i < 60; i++) {
      if (i % 6 === 0) feedback.handle([hit({})]);
      expect(feedback.holds(1 / 60)).toBe(false);
    }
  });
  test('hurt holds exactly two steps and reduced motion suppresses it', () => {
    for (const calm of [false, true]) {
      const { feedback } = setup(calm);
      feedback.handle([hit({ player: true })]);
      expect(feedback.holds(0.024)).toBe(!calm);
      expect(feedback.holds(0.01)).toBe(!calm);
      expect(feedback.holds(0.001)).toBe(false);
    }
  });
  test('explosions add 0.6 shake only when motion is enabled', () => {
    for (const calm of [false, true]) {
      const { feedback, addShake } = setup(calm);
      feedback.handle([{ type: 'explosion', x: 0, z: 0 } as SimEvent]);
      expect(addShake.mock.calls).toEqual(calm ? [] : [[0.6]]);
    }
  });
  test('step, splat and bark contribute no visual impulse', () => {
    const { feedback, addShake } = setup();
    feedback.handle(['step', 'splat', 'bark'].map((type) => ({ type }) as SimEvent));
    expect(addShake).not.toHaveBeenCalled();
    expect(feedback.holds(1 / 60)).toBe(false);
    expect(feedback.flash.starts).toBe(0);
    expect(feedback.flash.pulse).toBe(0);
  });
  test('a hurt freezes two 60 Hz frames and releases the third', () => {
    const { feedback } = setup();
    feedback.handle([hit({ player: true })]);
    expect([feedback.holds(1 / 60), feedback.holds(1 / 60), feedback.holds(1 / 60)]).toEqual([
      true,
      true,
      false,
    ]);
  });
  test('longest hit-stop wins regardless of event order', () => {
    const events = [hit({ crit: true }), hit({ player: true })];
    for (const order of [events, [...events].reverse()]) {
      const { feedback } = setup();
      feedback.handle(order);
      expect(feedback.holds(0.024)).toBe(true);
      expect(feedback.holds(0.01)).toBe(true);
      expect(feedback.holds(0.001)).toBe(false);
    }
  });
});

test('the composition root delegates hit-stop and shake tuning', () => {
  const game =
    readFileSync('src/game/game/index.ts', 'utf8') +
    '\n' +
    readFileSync('src/game/game/startRuntime.ts', 'utf8');
  expect(game).not.toMatch(/GAME\.(hitStop|shake)\b|rig\.addShake\(\s*[.\d]/);
});

test('saved scales adjust live impulses without scaling pulse or freeze', () => {
  const addShake = vi.fn();
  const feedback = createScreenFeedback({
    rig: { addShake },
    reducedMotion: () => false,
    scales: () => ({ shakeScale: 0.5, flashScale: 0 }),
  });
  feedback.handle([hit({ player: true })]);
  expect(addShake).toHaveBeenCalledWith(0.175);
  expect(feedback.flash.level).toBe(0);
  expect(feedback.flash.starts).toBe(0);
  expect(feedback.flash.pulse).toBe(0.6);
  expect(feedback.holds(1 / 60)).toBe(true);
});
test('boss death requests four steps, white 0.3 before the accessibility cap and one camera impulse', () => {
  const { feedback, addShake } = setup();
  const request = vi.spyOn(feedback.flash, 'flash');
  feedback.handle([{ type: 'death', entity: 17, kind: 'understudy', x: 1, z: 2, elite: true }]);
  expect(addShake.mock.calls).toEqual([[0.85]]);
  expect(request).toHaveBeenCalledWith(0.3, 0xffffff);
  expect(feedback.flash.level).toBe(0.25);
  expect(Array.from({ length: 5 }, () => feedback.holds(1 / 60))).toEqual([true, true, true, true, false]);
});
test('noncritical hit looks up elite status in the world before any actor is built', () => {
  const sim = createSim({ seed: 7 });
  const { world } = sim;
  try {
    const e = world.spawn(Enemy({ elite: true }));
    const addShake = vi.fn();
    const feedback = createScreenFeedback({ rig: { addShake }, sim, reducedMotion: () => false });
    feedback.handle([hit({ target: e })]);
    expect(addShake).toHaveBeenCalledWith(0.22);
    expect(feedback.flash.pulse).toBe(0.35);
    expect([feedback.holds(1 / 60), feedback.holds(1 / 60), feedback.holds(1 / 60)]).toEqual([
      true,
      true,
      false,
    ]);
    e.destroy();
    feedback.handle([hit({ target: e })]);
    expect(addShake).toHaveBeenLastCalledWith(0.08);
  } finally {
    destroySim(sim);
  }
});

test('one frame takes maxima before adding the impulse to existing camera shake', () => {
  let shake = 0.3;
  const feedback = createScreenFeedback({
    rig: {
      addShake(value) {
        shake = Math.min(1, shake + value);
      },
    },
    reducedMotion: () => false,
  });
  feedback.handle([
    hit({ killed: true }),
    hit({ player: true }),
    { type: 'explosion', x: 0, z: 0 } as SimEvent,
  ]);
  expect(shake).toBeCloseTo(0.9);
  expect(feedback.wound.frame.level).toBe(1);
  expect(feedback.wound.frame.color).toBe(0xd1123f);
  expect(Array.from({ length: 4 }, () => feedback.holds(1 / 60))).toEqual([true, true, true, false]);
});

// Scenario: Heavy hit. The pixels themselves are measured in tests/browser/woundEdge.browser.test.ts.
test('a heavy hit never colours the middle of the picture', () => {
  const { feedback } = setup();
  for (let frame = 0; frame < 180; frame++) {
    feedback.handle([hit({ player: true, amount: 999, crit: true })]);
    feedback.flash.update(1 / 60, false);
    feedback.wound.update(1 / 60, false);
    expect(feedback.flash.level).toBe(0);
  }
  expect(feedback.wound.starts).toBe(3);
  // The longest torn row and tooth end outside the middle, on a wide and on a nearly square screen.
  for (const aspect of [21 / 9, 16 / 9, 4 / 3]) expect((WOUND.row + WOUND.rim) / aspect).toBeLessThan(0.28);
  expect(WOUND.tooth + WOUND.rim / 2).toBeLessThan(0.1);
});
