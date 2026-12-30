import { describe, expect, test, vi } from 'vitest';
import { createWoundEdge, WOUND } from '../../../src/engine/woundEdge';
import { FEEDBACK } from '../../../src/game/contracts/feedback';
import { createScreenFeedback } from '../../../src/game/game/screenFeedback';
import type { SimEvent } from '../../../src/sim/world/events';

const DT = 1 / 60;
const RED = FEEDBACK.hurt.color;
const at = { x: 0, z: 0 };
const hurt: SimEvent = {
  type: 'hit',
  target: 1,
  ...at,
  amount: 30,
  crit: false,
  player: true,
  killed: false,
  heavy: 'melee',
};

describe('the red of a hit on the player', () => {
  // Scenario: Hits in every step
  test('ten seconds of hits never start twice within a second and never rise in between', () => {
    const wound = createWoundEdge();
    const startedAt: number[] = [];
    for (let step = 0; step < 600; step++) {
      const { starts } = wound;
      const { level } = wound.frame;
      wound.hit(1, RED);
      if (wound.starts > starts) startedAt.push(step);
      else expect(wound.frame.level).toBe(level);
      wound.update(DT, false);
    }
    expect(startedAt.length).toBeGreaterThan(5);
    startedAt.slice(1).forEach((step, i) => {
      expect(step - (startedAt[i] ?? 0)).toBeGreaterThan(60);
    });
  });

  test('it only fades, stands still meanwhile and is gone before the next one may start', () => {
    const wound = createWoundEdge();
    wound.hit(1, RED);
    const { seed } = wound.frame;
    let before = wound.frame.level;
    for (let t = 0; t < WOUND.length; t += DT) {
      wound.update(DT, false);
      expect(wound.frame.level).toBeLessThan(before);
      expect(wound.frame.seed).toBe(seed);
      before = wound.frame.level;
    }
    expect(wound.frame.level).toBe(0);
    expect(WOUND.length).toBeLessThan(WOUND.every);
  });

  test('with Reduce flashing there is none', () => {
    const wound = createWoundEdge();
    wound.hit(1, RED);
    wound.update(DT, true);
    expect(wound.frame.level).toBe(0);
  });

  // Scenario: Heavy hit
  test('neither a hit nor the death of the player floods the picture; an explosion still lights it', () => {
    for (const event of [hurt, { type: 'playerDeath', ...at } as SimEvent]) {
      const feedback = createScreenFeedback({ rig: { addShake: vi.fn() }, reducedMotion: () => false });
      feedback.handle([event]);
      expect(feedback.flash.level).toBe(0);
      expect(feedback.wound.frame).toMatchObject({ level: 1, color: RED });
    }
    const feedback = createScreenFeedback({ rig: { addShake: vi.fn() }, reducedMotion: () => false });
    feedback.handle([{ type: 'explosion', radius: 3, ...at }]);
    expect(feedback.flash.level).toBe(FEEDBACK.explosion.flash);
    expect(feedback.wound.frame.level).toBe(0);
  });
});
