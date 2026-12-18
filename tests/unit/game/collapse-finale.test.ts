import { describe, expect, test } from 'vitest';
import { CHORUS, chorusTargets } from '../../../src/engine/audio/collapse';
import { SOUNDS } from '../../../src/engine/audio/sounds';
import { COLLAPSE, type CollapseStart, collapseAt } from '../../../src/game/collapse';

const START: CollapseStart = {
  from: { x: 30, y: 17, z: 40 },
  target: { x: 17.5, y: 0.9, z: 26 },
  fov: 46,
  far: 220,
};
const at = (t: number, reduced = false) => collapseAt(t, START, reduced);
const audio = (t: number, over: { cut?: boolean; reduced?: boolean } = {}) => ({
  t,
  cut: false,
  reduced: false,
  ...over,
});

describe('Collapse: paint lifting off the floor (story-four-acts 6.8)', () => {
  test('The paint lifts off the floor from the start and the floor stays bare, with a field of motes', () => {
    expect(at(0).post.lift).toBe(0);
    let last = 0;
    for (let t = 0; t <= COLLAPSE.cut - 0.01; t += 0.5) {
      const lift = at(t).post.lift;
      expect(lift).toBeGreaterThanOrEqual(last);
      last = lift;
    }
    expect(at(COLLAPSE.lift.to).post.lift).toBe(1);
    expect(at(40).post.lift).toBe(1);
    // The motes rise with it, thin out in the corridor and are gone by the end of their fade.
    expect(at(0).post.motes).toBe(0);
    expect(at(6).post.motes).toBe(1);
    expect(at(COLLAPSE.motes.to).post.motes).toBe(0);
    expect(at(22).post.motes).toBeGreaterThan(0);
    expect(at(22).post.motes).toBeLessThan(1);
  });

  test('Reduced motion and the snap lift nothing', () => {
    expect(at(1.5, true).post.lift).toBe(0);
    expect(at(1.5, true).post.motes).toBe(0);
    expect(at(48.2).post.lift).toBe(0);
  });
});

describe('Collapse audio: the chorus of telemetry (story-four-acts 6.8)', () => {
  test('The chorus builds to a roar between 12 and 40 seconds', () => {
    expect(chorusTargets(audio(0))).toMatchObject({ rate: 0, level: 0 });
    expect(chorusTargets(audio(CHORUS.start - 0.01))).toMatchObject({ rate: 0, level: 0 });
    let last = chorusTargets(audio(CHORUS.start));
    expect(last.rate).toBeGreaterThan(0);
    for (let t = CHORUS.start + 1; t <= CHORUS.roar; t += 1) {
      const c = chorusTargets(audio(t));
      expect(c.rate).toBeGreaterThan(last.rate);
      expect(c.level).toBeGreaterThan(last.level);
      expect(c.semis).toBeGreaterThan(last.semis);
      last = c;
    }
    expect(last.rate).toBeCloseTo(CHORUS.rate.to, 5);
    // The roar holds until the cut.
    expect(chorusTargets(audio(47.99))).toEqual(last);
  });

  test('The cut and reduced motion silence the chorus', () => {
    expect(chorusTargets(audio(45, { cut: true }))).toMatchObject({ rate: 0, level: 0 });
    expect(chorusTargets(audio(45, { reduced: true }))).toMatchObject({ rate: 0, level: 0 });
    expect(chorusTargets(null)).toMatchObject({ rate: 0, level: 0 });
  });

  test('The chorus replays only sounds that exist in the engine table, combat and vendor kinds', () => {
    for (const name of CHORUS.sounds) expect(SOUNDS[name], name).toBeDefined();
    expect(CHORUS.sounds.some((n) => n.startsWith('vendor_'))).toBe(true);
    expect(CHORUS.sounds.some((n) => n.startsWith('hit') || n.startsWith('swing'))).toBe(true);
  });
});
