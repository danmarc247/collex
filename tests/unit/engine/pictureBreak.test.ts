import { describe, expect, test } from 'vitest';
import type { PostControls } from '../../../src/engine/look';
import { BREAK, BREAK_KINDS, breakStrength, createPictureBreak } from '../../../src/engine/pictureBreak';
import { DEFAULT_SETTINGS } from '../../../src/game/contracts/hudState';
import { createScreenBreak } from '../../../src/game/game/screenBreak';
import type { SimEvent } from '../../../src/sim/world/events';

const hit = (heavy?: (typeof BREAK_KINDS)[number]): SimEvent => ({
  type: 'hit',
  target: 1,
  x: 0,
  z: 0,
  amount: 30,
  crit: false,
  player: true,
  killed: false,
  ...(heavy && { heavy }),
});

describe('the picture breaks up on a critical hit', () => {
  // Scenario: Length
  test('each disturbance lasts half a second to a second and leaves nothing behind', () => {
    for (const kind of BREAK_KINDS) {
      const end = BREAK.length[kind];
      expect(end).toBeGreaterThanOrEqual(0.5);
      expect(end).toBeLessThanOrEqual(1);
      const picture = createPictureBreak();
      picture.start(kind, 3);
      picture.update(3 + end - 0.02, 1, false);
      expect(picture.frame.amount).toBeGreaterThan(0);
      picture.update(3 + end, 1, false);
      expect(picture.frame).toMatchObject({ kind: -1, amount: 0, rim: 0 });
    }
  });

  // Scenario: Warning during a disturbance
  test('after a quarter second at most a quarter of the displacement is left', () => {
    for (const kind of BREAK_KINDS)
      for (let age = 0.25; age < 1.1; age += 0.01) expect(breakStrength(kind, age)).toBeLessThanOrEqual(0.25);
  });

  // Scenario: Hits in a row
  test('six seconds of critical hits start at most four', () => {
    const picture = createPictureBreak();
    for (let i = 0; i < 360; i++) picture.start('melee', i / 60);
    expect(picture.starts).toBe(4);
    // A new level starts its clock again and may break the picture at once.
    expect(picture.start('melee', 0)).toBe(true);
  });

  // Scenario: Calm settings
  test('calm settings show a still rim, off shows nothing, half is half', () => {
    const run = (patch: Partial<typeof DEFAULT_SETTINGS>, event = hit('laser')) => {
      const controls: Pick<PostControls, 'pictureBreak' | 'tornColor'> = {};
      const step = createScreenBreak(controls);
      const settings = { ...DEFAULT_SETTINGS, ...patch };
      step([event], 1, 'corroded_noir', settings);
      const first = { ...controls.pictureBreak };
      step([], 1.05, 'corroded_noir', settings);
      return [first, { ...controls.pictureBreak }];
    };
    for (const patch of [{ reduceFlashing: true }, { reducedMotion: true }]) {
      const [a, b] = run(patch);
      expect(a).toMatchObject({ amount: 0, rim: 1 });
      expect(b).toEqual(a);
    }
    expect(run({ screenBreak: 'off' })[0]).toMatchObject({ kind: -1, amount: 0, rim: 0 });
    expect(run({})[0]).toMatchObject({ amount: 1, rim: 0 });
    expect(run({ screenBreak: 'half' })[0]).toMatchObject({ amount: 0.5 });
    expect(run({}, hit())[0]).toMatchObject({ kind: -1 });
  });
});
