import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import type { HeroBoneName } from '../../../../src/game/view/actors/hero-rig';
import { type Hold, heroPuppet } from '../../fixtures/heroPuppet';

type Puppet = Awaited<ReturnType<typeof heroPuppet>>;
const DEG = 180 / Math.PI;
/** Metres from the hand to the middle of the hammer's head. */
const HEAD = 1.1;
const run: Hold = { z: 1 };
/** Pitch of the chest, positive ahead. */
const bent = (p: Puppet) => -Math.asin(p.frontOf('chest').y) * DEG;
/** The way of the hammer's head seen from the hips, against the way it looks: 0 straight ahead. */
const ahead = (p: Puppet) => {
  const head = p.weapon(HEAD).sub(p.at('hips'));
  return { angle: Math.atan2(head.x, head.z) * DEG, far: Math.hypot(head.x, head.z), up: head.y };
};
/** Strikes the blow `k` of the chain and stops before its first step. */
const chain = async (k: number, attackSpeed = 0) => {
  const p = await heroPuppet('halberd', { attackSpeed });
  p.hold({}, 40);
  for (let n = 0; n < k; n++) {
    p.step({ attack: true });
    const total = p.phases(n).reduce((a, b) => a + b, 0);
    p.hold({}, total);
  }
  return p;
};

describe('The picture of a blow fits its damage', () => {
  // Scenario: Contact on the step of the damage
  it.each([0, 1, 2].flatMap((k) => [0, 35, 90].map((pct) => [k, pct] as const)))(
    'blow %i at %i %% attack speed points at the target on the step of the damage',
    async (k, pct) => {
      const p = await chain(k, pct);
      const [windup] = p.phases(k);
      let halfway = ahead(p);
      p.step({ attack: true });
      expect(p.signs.combo).toBe(k);
      while (p.signs.steps < windup) {
        p.step();
        if (p.signs.steps === Math.round(windup / 2)) halfway = ahead(p);
      }
      expect(p.signs.steps).toBe(windup);
      const now = ahead(p);
      expect(Math.abs(now.angle)).toBeLessThan(25);
      expect(now.far).toBeGreaterThan(1.2);
      expect(Math.abs(halfway.angle) > 60 || halfway.up > 0.9).toBe(true);
    },
  );
});

describe('No input delay', () => {
  // Scenario: Attack and dash answer at once
  it.each([
    ['standing', {}],
    ['running', run],
  ] as const)('an attack and a dash show in the next frame while %s', async (_, keys) => {
    const moved = async (press: Hold) => {
      const [a, b] = [await heroPuppet(), await heroPuppet()];
      a.hold(keys, 60);
      b.hold(keys, 60);
      a.step({ ...keys, ...press });
      b.step(keys);
      const off = (name: HeroBoneName) =>
        a
          .at(name)
          .sub(a.at('hips'))
          .distanceTo(b.at(name).sub(b.at('hips')));
      return Math.max(
        off('handr'),
        off('head'),
        off('footr'),
        off('footl'),
        Math.abs(a.at('hips').y - b.at('hips').y),
      );
    };
    expect(await moved({ attack: true })).toBeGreaterThan(0.02);
    expect(await moved({ dodge: true })).toBeGreaterThan(0.04);
  });
});

/** Runs, turns round, stops, strikes three times. */
const course = (p: Puppet, each: (i: number) => void) => {
  p.hold(run, 50, each).hold({ z: -1 }, 40, each).hold({ x: 1 }, 30, each).hold({}, 40, each);
  p.hold({ attack: true }, 150, each).hold({}, 30, each);
};

describe('Feet and hands hold', () => {
  // Scenario: Planted feet
  it('a foot on the floor stays where it stands', async () => {
    const p = await heroPuppet();
    const from: (THREE.Vector3 | null)[] = [null, null];
    let worst = 0;
    course(p, () => {
      for (const [i, name] of (['footr', 'footl'] as const).entries()) {
        const at = p.at(name);
        const stands = at.y < 0.1;
        if (!stands) from[i] = null;
        else if (!from[i]) from[i] = at;
        else worst = Math.max(worst, Math.hypot(at.x - (from[i]?.x ?? 0), at.z - (from[i]?.z ?? 0)));
      }
    });
    expect(worst).toBeLessThan(0.05);
  });

  // Scenario: Both hands on the grip
  it('both hands stay on the hammer', async () => {
    const p = await heroPuppet();
    let worst = 0;
    course(p, () => {
      const shaft = new THREE.Line3(p.weapon(-0.4), p.weapon(0.5));
      for (const hand of ['slotr', 'slotl'] as const) {
        const at = hand === 'slotr' ? p.weapon(0) : p.hero.slotL.getWorldPosition(new THREE.Vector3());
        worst = Math.max(worst, at.distanceTo(shaft.closestPointToPoint(at, true, new THREE.Vector3())));
      }
    });
    expect(worst).toBeLessThan(0.05);
  });

  it('no bone breaks: every place is a number and the pelvis stays over the floor', async () => {
    for (const weapon of ['halberd', 'baton', 'shotgun', 'rifle', 'proptool'] as const) {
      const p = await heroPuppet(weapon);
      course(p, () => {
        const hips = p.at('hips').y;
        expect(hips).toBeGreaterThan(0.45);
        expect(hips).toBeLessThan(1.05);
        expect(p.at('head').y).toBeGreaterThan(hips + 0.15);
      });
    }
  });
});

describe('Weight', () => {
  // Scenario: Start, stop and turn
  it('leans into a start, sits back in a stop, and the hammer arrives last', async () => {
    const p = await heroPuppet();
    p.hold({}, 60);
    const rests = bent(p);
    let start = rests;
    p.hold(run, 14, () => {
      start = Math.max(start, bent(p));
    });
    p.hold(run, 60);
    let stop = bent(p);
    p.hold({}, 14, () => {
      stop = Math.min(stop, bent(p));
    });
    expect(start - rests).toBeGreaterThan(12);
    expect(stop).toBeLessThan(rests - 3);
    const swings = () => p.weapon(HEAD).sub(p.at('hips'));
    const early = swings();
    p.hold({}, 8);
    expect(swings().distanceTo(early)).toBeGreaterThan(0.03);
  });

  it('the chest turns after the figure', async () => {
    const p = await heroPuppet();
    p.hold(run, 60).hold({ x: 1 }, 3);
    const chest = p.frontOf('chest');
    const off = (p.signs.facing - Math.atan2(chest.x, chest.z)) * DEG;
    expect(off).toBeGreaterThan(20);
  });
});

describe('Reduced motion', () => {
  // Scenario: Calm figure
  it('stands still, and still strikes', async () => {
    const p = await heroPuppet('halberd', { calm: true });
    p.hold({}, 120);
    const at = () => (['chest', 'head', 'handr', 'footl'] as const).map((n) => p.at(n));
    const before = at();
    p.hold({}, 90);
    for (const [i, place] of at().entries())
      expect(place.distanceTo(before[i] as THREE.Vector3)).toBeLessThan(1e-3);
    p.step({ attack: true });
    p.hold({}, 12);
    expect(Math.abs(ahead(p).angle)).toBeLessThan(25);
  });
});
