/** openspec: art-direction-overhaul, minor-figure-look "Weight in reactions". Deaths and entrances. */
import { describe, expect, test } from 'vitest';
import { blow } from '../../../../src/game/view/actors/reactions/blow';
import { pickFall } from '../../../../src/game/view/actors/reactions/deaths/pick';
import { FROM, HARD, LIGHT, reactor } from '../../fixtures/reactionPuppet';
import { ROLES } from '../../fixtures/stancePuppet';

const each = test.each(ROLES);
const LONG = 90;

// Scenario: A death shows the blow
describe('A death shows the blow', () => {
  test('blade, blunt weapon and current end differently, and the enforcer always comes down like a wall', () => {
    const from = (kind: ReturnType<typeof blow>['kind']) => ({ ...blow(), ahead: -1, weight: 0.6, kind });
    expect(pickFall('standin', from('blade'), 2, 0.5, false)).toBe('cut');
    expect(pickFall('standin', from('blunt'), 2, 0.5, false)).toBe('thrown');
    expect(pickFall('standin', { ...from('blunt'), ahead: 1 }, 2, 0.5, false)).toBe('pitched');
    expect(pickFall('standin', from('shock'), 2, 0.5, false)).toBe('fold');
    expect(pickFall('heretic', from('blade'), 2, 0.5, false)).toBe('fold');
    for (const kind of ['blade', 'blunt', 'bolt'] as const)
      expect(pickFall('enforcer', from(kind), 2, 0.5, false)).toBe('fell');
    // A wall behind it: it cannot be thrown.
    expect(pickFall('runner', from('blunt'), 0.1, 0.5, false)).toBe('fold');
  });

  test.each(['standin', 'runner', 'heretic'] as const)(
    '%s is thrown along the blow, from every side',
    async (role) => {
      for (const f of Object.values(FROM)) {
        const a = await reactor(role);
        a.kill({ ...HARD, ...f }, LONG, 'baton');
        const chest = a.at('chest');
        expect(chest.x * f.dirX + chest.z * f.dirZ).toBeGreaterThan(0.8);
        expect(a.at('head').y / a.p.height).toBeLessThan(0.2);
      }
    },
  );

  test('a wall stops the body', async () => {
    const a = await reactor('runner');
    a.kill({ ...HARD, ...FROM.front }, LONG, 'baton', undefined, () => 1.5);
    expect(Math.abs(a.p.rig.root.position.z)).toBeLessThanOrEqual(0.6 + 1e-6);
  });
});

// Scenario: A body stops dead
describe('A body stops dead', () => {
  const ENDS = [
    ['halberd', FROM.front],
    ['baton', FROM.front],
    ['baton', FROM.back],
    [undefined, {}],
  ] as const;

  each(
    '%s: down within 0.6 seconds, never through the floor, then still but for one twitch',
    async (role) => {
      for (const [weapon, from] of ENDS) {
        const a = await reactor(role);
        const heads: number[] = [];
        const hands: { y: number; shoulder: number }[] = [];
        const states: number[][] = [];
        a.kill({ ...LIGHT, ...from }, 80, weapon, (i) => {
          heads.push(a.at('head').y / a.p.height);
          if (i > 1) expect(a.span().low, `${role} ${weapon} step ${i}`).toBeGreaterThan(-0.02 * a.p.height);
          if (i > 1 && i < 6)
            hands.push(
              ...(['l', 'r'] as const).map((k) => ({
                y: a.p.hand(k).y,
                shoulder: Math.max(a.at('upperarml').y, a.at('upperarmr').y),
              })),
            );
          states.push(a.p.state());
        });
        const fell = heads.findIndex((h) => h < 0.42);
        expect(fell).toBeGreaterThan(4);
        expect(fell).toBeLessThan(36);
        // No arms in the air.
        for (const h of hands) expect(h.y).toBeLessThan(h.shoulder + 0.02);
        // Still at the end, to the last digit.
        expect(states[79]).toEqual(states[70]);
        expect(a.r.dead(80)).toBe(true);
        // The twitch: something moves again after the body lay still.
        const moves = states
          .slice(1)
          .map((s, i) => Math.max(...s.map((v, k) => Math.abs(v - (states[i]?.[k] ?? 0)))));
        expect(Math.max(...moves.slice(37, 68))).toBeGreaterThan(0.01);
      }
    },
  );

  each('%s: the same death twice is the same to the last digit', async (role) => {
    const run = async () => {
      const a = await reactor(role, { seed: 0.81 });
      a.kill({ ...HARD, ...FROM.left }, 25, 'halberd');
      return [...a.p.state(), ...a.p.rig.root.position.toArray(), a.p.rig.root.rotation.y];
    };
    expect(await run()).toEqual(await run());
  });

  each('%s: with reduced motion it sinks where it stands and does not twitch', async (role) => {
    const a = await reactor(role, { calm: true });
    const states: number[][] = [];
    a.kill({ ...HARD, ...FROM.front }, 90, 'baton', () => states.push(a.p.state()));
    expect(a.r.fall).toBe('fold');
    expect(a.p.rig.root.position.toArray()).toEqual([0, 0, 0]);
    expect(states[89]).toEqual(states[50]);
  });

  each('%s: a rig that comes back from its pool carries nothing over', async (role) => {
    const [a, still] = [await reactor(role), await reactor(role)];
    a.kill({ ...HARD, ...FROM.front }, 60, 'halberd');
    a.r.release();
    a.p.stance.release();
    a.p.rig.reset();
    still.p.stance.release();
    still.r.release();
    still.p.rig.reset();
    for (const x of [a, still]) {
      x.p.rig.afterUpdate = null;
      x.p.rig.play('Unarmed_Idle', 0);
      x.p.rig.update(1 / 60);
    }
    a.p.state().forEach((v, i) => {
      expect(v).toBeCloseTo(still.p.state()[i] as number, 6);
    });
  });
});

// Scenario: An entrance costs no time
describe('An entrance costs no time', () => {
  test('rising: low at first, up within half a second, with both feet where they stand', async () => {
    const [a, still] = [await reactor('standin'), await reactor('standin')];
    a.r.enters('rise');
    const low: number[] = [];
    a.wait(30, () => {
      still.wait(1);
      low.push(still.at('head').y - a.at('head').y);
      expect(a.at('footl').distanceTo(still.at('footl'))).toBeLessThan(0.01);
    });
    expect(Math.max(...low.slice(0, 6)) / a.p.height).toBeGreaterThan(0.2);
    expect(Math.abs(low[29] as number)).toBeLessThan(0.002);
  });

  test('dropping: from above, on the floor within 11 steps', async () => {
    const a = await reactor('enforcer');
    a.r.enters('drop');
    const heights: number[] = [];
    a.wait(12, () => {
      a.p.rig.root.position.y = 0;
      a.r.place(a.p.rig.root);
      heights.push(a.p.rig.root.position.y);
    });
    expect(heights[0]).toBeGreaterThan(3.5);
    expect(heights[11]).toBe(0);
  });

  each('%s: a wind-up ends it within 4 steps', async (role) => {
    const [a, still] = [await reactor(role), await reactor(role)];
    a.r.enters('rise');
    a.wait(4);
    still.wait(4);
    a.r.follow('windup', true, 100);
    for (const x of [a, still]) x.p.play('windup', 5);
    a.p.state().forEach((v, i) => {
      expect(v).toBeCloseTo(still.p.state()[i] as number, 6);
    });
  });

  test('reduced motion has none', async () => {
    const [a, still] = [await reactor('runner', { calm: true }), await reactor('runner', { calm: true })];
    a.r.spawned();
    a.wait(3);
    still.wait(3);
    expect(a.p.state()).toEqual(still.p.state());
  });
});
