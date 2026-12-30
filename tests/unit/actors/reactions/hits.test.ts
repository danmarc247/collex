/** openspec: art-direction-overhaul, minor-figure-look "Weight in reactions". Hits, on the real skeleton. */
import { describe, expect, test } from 'vitest';
import { FROM, HARD, LIGHT, reactor } from '../../fixtures/reactionPuppet';
import { ROLES } from '../../fixtures/stancePuppet';

const each = test.each(ROLES);
const soft = test.each(['standin', 'runner', 'heretic'] as const);

// Scenario: A blow pushes the way it goes
describe('A blow pushes the way it goes', () => {
  each('%s: chest and head move with the blow, from every side', async (role) => {
    for (const [dirX, dirZ] of Object.values(FROM).map((f) => [f.dirX, f.dirZ] as const)) {
      const [a, still] = [await reactor(role), await reactor(role)];
      a.hit({ ...HARD, dirX, dirZ });
      let moved = 0;
      for (let i = 0; i < 2; i++) {
        a.wait(1);
        still.wait(1);
        const by = a.at('head').sub(still.at('head'));
        moved = Math.max(moved, by.x * dirX + by.z * dirZ);
      }
      expect(moved, `${dirX} ${dirZ}`).toBeGreaterThan(0.012 * a.p.height);
    }
  });

  soft('%s: a light hit from the side throws back the arm on that side', async (role) => {
    const [a, still] = [await reactor(role), await reactor(role)];
    a.hit({ ...LIGHT, ...FROM.left });
    a.wait(2);
    still.wait(2);
    const by = (k: string) => a.at(k).distanceTo(still.at(k));
    expect(by('lowerarml')).toBeGreaterThan(by('lowerarmr') * 1.2);
  });
});

// Scenario: Hard at once, then it settles
describe('Hard at once, then it settles', () => {
  each(
    '%s: at its worst within 2 frames, at rest within half a second, and only once past rest',
    async (role) => {
      const [a, still] = [await reactor(role), await reactor(role)];
      a.hit({ ...HARD, ...FROM.front });
      const off: number[] = [];
      a.wait(40, () => {
        still.wait(1);
        off.push(a.at('head').z - still.at('head').z);
      });
      const most = Math.min(...off);
      expect(Math.min(off[0] as number, off[1] as number)).toBeLessThan(most * 0.8);
      expect(off.slice(30).every((v) => Math.abs(v) < Math.abs(most) * 0.05)).toBe(true);
      expect(Math.max(...off)).toBeLessThan(Math.abs(most) * 0.45);
    },
  );

  test('the enforcer hardly bends, its plates jump', async () => {
    const turn = async (role: 'enforcer' | 'standin') => {
      const [a, still] = [await reactor(role), await reactor(role)];
      a.hit({ ...HARD, ...FROM.front });
      a.wait(1);
      still.wait(1);
      const angle = a.p.bone('chest').quaternion.angleTo(still.p.bone('chest').quaternion);
      const seat = a.p.bone('upperarml').position.distanceTo(still.p.bone('upperarml').position);
      return { angle, seat };
    };
    const [heavy, light] = [await turn('enforcer'), await turn('standin')];
    expect(heavy.angle).toBeLessThan(light.angle * 0.45);
    expect(heavy.seat).toBeGreaterThan(light.seat * 2.5);
    expect(heavy.seat).toBeGreaterThan(0.03);
  });

  soft('%s: a heavy blow makes it step along the blow, one foot stands', async (role) => {
    const [a, still] = [await reactor(role), await reactor(role)];
    a.hit({ ...HARD, ...FROM.front });
    a.wait(9);
    still.wait(9);
    const [l, r] = ['footl', 'footr'].map((k) => a.at(k).sub(still.at(k)));
    const [far, near] = Math.abs(l?.z ?? 0) > Math.abs(r?.z ?? 0) ? [l, r] : [r, l];
    expect(far?.z).toBeLessThan(-0.1 * a.p.height);
    expect(near?.length()).toBeLessThan(0.006 * a.p.height);
    expect(a.p.soles()).toBeGreaterThan(-0.01 * a.p.height);
    a.wait(40);
    still.wait(40);
    expect(a.at('footl').distanceTo(still.at('footl'))).toBeLessThan(0.003);
  });
});

// Scenario: Quick hits add up
describe('Quick hits add up', () => {
  each(
    '%s: more than one hit bends it farther, every hit moves it, and it never folds over',
    async (role) => {
      const one = await reactor(role);
      one.hit({ ...LIGHT, ...FROM.front });
      const many = await reactor(role);
      const still = await reactor(role);
      let single = 0;
      let most = 0;
      let last = many.at('head');
      const jumps: number[] = [];
      for (let k = 0; k < 14; k++) {
        many.hit({ ...LIGHT, ...FROM.front });
        many.wait(3, () => {
          still.wait(1);
          const now = many.at('head');
          most = Math.max(most, now.distanceTo(still.at('head')));
          jumps.push(now.distanceTo(last));
          last = now;
        });
        if (k === 0) single = most;
      }
      expect(most).toBeGreaterThan(single * 1.15);
      expect(most / many.p.height).toBeLessThan(0.4);
      // No three frames without a visible move.
      for (let i = 0; i + 2 < jumps.length; i++)
        expect(Math.max(...jumps.slice(i, i + 3)) / many.p.height).toBeGreaterThan(0.0025);
    },
  );
});

// Scenario: Calm reactions
describe('Calm reactions', () => {
  each('%s: with reduced motion a hit is a small lean without swing, step or jolt', async (role) => {
    const [calm, calmStill] = [await reactor(role, { calm: true }), await reactor(role, { calm: true })];
    const [full, fullStill] = [await reactor(role), await reactor(role)];
    for (const x of [calm, full]) x.hit({ ...HARD, ...FROM.front });
    const off = { calm: [] as number[], full: [] as number[] };
    for (let i = 0; i < 30; i++) {
      for (const x of [calm, calmStill, full, fullStill]) x.wait(1);
      off.calm.push(calm.at('head').z - calmStill.at('head').z);
      off.full.push(full.at('head').z - fullStill.at('head').z);
      expect(calm.at('footl').distanceTo(calmStill.at('footl'))).toBeLessThan(0.002);
    }
    expect(Math.min(...off.calm)).toBeGreaterThan(Math.min(...off.full) * 0.45);
    expect(Math.max(...off.calm)).toBeLessThan(0.003);
  });
});

describe('the layer itself', () => {
  each('%s: the same hits give the same pose, and nothing is left when it is over', async (role) => {
    const run = async () => {
      const a = await reactor(role, { seed: 0.7 });
      a.hit({ ...HARD, ...FROM.left });
      a.wait(5);
      a.hit({ ...LIGHT, ...FROM.back });
      a.wait(4);
      return a;
    };
    const [a, b, still] = [await run(), await run(), await reactor(role, { seed: 0.7 })];
    expect(a.p.state()).toEqual(b.p.state());
    a.wait(200);
    still.wait(209);
    a.p.state().forEach((v, i) => {
      expect(v).toBeCloseTo(still.p.state()[i] as number, 6);
    });
  });

  test('a frozen body takes no hit', async () => {
    const [a, still] = [await reactor('standin'), await reactor('standin')];
    for (const x of [a, still]) {
      x.p.play('frozen', 30);
      x.r.follow('frozen', true, 100);
    }
    a.hit({ ...HARD, ...FROM.front });
    for (const x of [a, still]) x.p.play('frozen', 5);
    expect(a.p.state()).toEqual(still.p.state());
  });
});
