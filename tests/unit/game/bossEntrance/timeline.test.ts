import { describe, expect, test } from 'vitest';
import { createStartRule, type SeenBoss } from '../../../../src/game/game/bossEntrance/startRule';
import { ENTRANCE, entranceAt, entranceEnd } from '../../../../src/game/game/bossEntrance/timeline';

const times = Array.from({ length: 401 }, (_, i) => i / 100);

describe('course of a boss entrance', () => {
  // Scenario: First sight
  test('halt, zoom, name with sound, and return follow in this order within 3 to 5 seconds', () => {
    expect(entranceEnd(null)).toBeGreaterThanOrEqual(3);
    expect(entranceEnd(null)).toBeLessThanOrEqual(5);
    const zoomed = times.find((t) => entranceAt(t, null).zoom === 1) as number;
    const named = times.find((t) => entranceAt(t, null).name > 0) as number;
    const back = times.find((t) => t > named && entranceAt(t, null).zoom < 1) as number;
    expect(zoomed).toBeGreaterThan(0);
    expect(named).toBeGreaterThanOrEqual(zoomed);
    expect(ENTRANCE.sound).toBeGreaterThanOrEqual(zoomed);
    expect(back).toBeGreaterThan(ENTRANCE.impact);
    expect(entranceAt(0, null)).toMatchObject({ phase: 'in', zoom: 0, hud: 1, name: 0 });
    expect(entranceAt(2, null)).toMatchObject({ phase: 'pose', zoom: 1, hud: 0, name: 1 });
    expect(entranceAt(4, null)).toMatchObject({ phase: 'done', zoom: 0, hud: 1, name: 0 });
  });

  test('camera and interface never jump, with and without a skip', () => {
    for (const skip of [null, 0.4, 0.55, 1, 2.4, 3.3, 3.9]) {
      let before = entranceAt(0, skip);
      for (let t = 0; t <= entranceEnd(skip) + 0.02; t += 1 / 240) {
        const now = entranceAt(t, skip);
        expect(Math.abs(now.zoom - before.zoom)).toBeLessThan(0.05);
        expect(Math.abs(now.hud - before.hud)).toBeLessThan(0.05);
        before = now;
      }
    }
  });

  // Scenario: Skip
  test('a skip ends it within 0.3 seconds, and never later than its own end', () => {
    expect(ENTRANCE.skipFrom).toBe(0.4);
    for (const at of [0.4, 1, 2, 3.1]) expect(entranceEnd(at) - at).toBeLessThanOrEqual(0.3);
    expect(entranceEnd(3.95)).toBe(entranceEnd(null));
  });
});

describe('which boss starts an entrance', () => {
  const level = {};
  const boss = (id: number, x: number, more: Partial<SeenBoss> = {}): SeenBoss => ({
    id,
    kind: `boss ${id}`,
    x,
    z: 0,
    awake: true,
    hp: 100,
    maxHp: 100,
    ...more,
  });
  const hero = { x: 0, z: 0 };
  const open = () => true;

  // Scenario: First sight
  test('plays once for a boss, also after the player has left and come back', () => {
    const rule = createStartRule();
    expect(rule.next(level, [boss(1, 40)], hero, open)).toBeNull();
    expect(rule.next(level, [boss(1, 8)], hero, open)).toBe(1);
    expect(rule.next(level, [boss(1, 8)], hero, open)).toBeNull();
    expect(rule.next(level, [boss(1, 40)], hero, open)).toBeNull();
    expect(rule.next(level, [boss(1, 8)], hero, open)).toBeNull();
    expect(rule.next({}, [boss(1, 8)], hero, open)).toBe(1);
  });

  test('sleeping, dead and hidden bosses wait', () => {
    const rule = createStartRule();
    expect(rule.next(level, [boss(1, 8, { awake: false })], hero, open)).toBeNull();
    expect(rule.next(level, [boss(1, 8, { hp: 0 })], hero, open)).toBeNull();
    expect(rule.next(level, [boss(1, 8)], hero, () => false)).toBeNull();
    expect(rule.next(level, [boss(1, 8)], hero, open)).toBe(1);
  });

  test('several bosses share one entrance, the strongest is shown', () => {
    const rule = createStartRule();
    const both = [boss(1, 6), boss(2, 9, { maxHp: 900, hp: 500 })];
    expect(rule.next(level, both, hero, open)).toBe(2);
    expect(rule.next(level, both, hero, open)).toBeNull();
  });

  test('a second body of the same boss is no news', () => {
    const rule = createStartRule();
    const body = (id: number, x: number) => boss(id, x, { kind: 'entrance_pale' });
    expect(rule.next(level, [body(1, 8), body(2, 40)], hero, open)).toBe(1);
    expect(rule.next(level, [body(1, 8), body(2, 8)], hero, open)).toBeNull();
    rule.forget('entrance_pale');
    expect(rule.next(level, [body(2, 8)], hero, open)).toBe(2);
  });
});
