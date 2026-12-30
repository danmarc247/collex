import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { type Hold, heroPuppet } from '../../fixtures/heroPuppet';

type Puppet = Awaited<ReturnType<typeof heroPuppet>>;
const DEG = 180 / Math.PI;
const PACES = [0, 35, 90] as const;
const TIP = 0.6;
const GUNS = ['rifle', 'shotgun'] as const;
/** Degrees between the way a point of the weapon lies from the hips and the way K-04 looks. */
const aside = (p: Puppet) => {
  const tip = p.weapon(TIP).sub(p.at('hips'));
  const off = Math.atan2(tip.x, tip.z) - p.signs.facing;
  return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) * DEG;
};
const barrel = (p: Puppet) => p.weapon(1).sub(p.weapon(0)).normalize();
const left = (p: Puppet) => p.hero.slotL.getWorldPosition(new THREE.Vector3());

describe('The picture of a blow or a shot fits its damage', () => {
  // Scenario: Contact of the stick on the step of the damage
  it.each([0, 1, 2].flatMap((k) => PACES.map((pct) => [k, pct] as const)))(
    'blow %i of the stick at %i %% attack speed is in front of K-04 on the step of the damage',
    async (k, pct) => {
      const p = await heroPuppet('baton', { attackSpeed: pct });
      p.hold({}, 40);
      for (let n = 0; n < k; n++) {
        p.step({ attack: true });
        p.hold(
          {},
          p.phases(n).reduce((a, b) => a + b, 0),
        );
      }
      p.step({ attack: true });
      expect(p.signs.combo).toBe(k);
      let coiled = 0;
      while (p.signs.steps < p.phases(k)[0]) {
        p.step();
        const tip = p.weapon(TIP).sub(p.at('hips'));
        coiled = Math.max(coiled, p.signs.steps < p.phases(k)[0] ? Math.max(aside(p) / 60, tip.y / 0.9) : 0);
      }
      expect(aside(p)).toBeLessThan(25);
      expect(Math.hypot(...p.weapon(TIP).sub(p.at('hips')).setY(0).toArray())).toBeGreaterThan(0.8);
      expect(coiled).toBeGreaterThan(1);
    },
  );

  // Scenario: On the target when the shot leaves
  it.each(GUNS.flatMap((gun) => PACES.map((pct) => [gun, pct] as const)))(
    'the %s at %i %% attack speed points at the target when it fires, and is thrown up after it',
    async (gun, pct) => {
      const p = await heroPuppet(gun, { attackSpeed: pct });
      p.hold({}, 40);
      p.step({ attack: true });
      while (p.signs.steps < p.phases(0)[0]) p.step();
      const way = barrel(p);
      expect(
        way.dot(new THREE.Vector3(Math.sin(p.signs.facing), 0, Math.cos(p.signs.facing))),
      ).toBeGreaterThan(Math.cos(6 / DEG));
      let up = way.y;
      p.hold({}, 5, () => {
        up = Math.max(up, barrel(p).y);
      });
      expect((up - way.y) * DEG).toBeGreaterThan(gun === 'shotgun' ? 14 : 4);
    },
  );
});

describe('Two hands on a gun', () => {
  // Scenario: Left hand on the fore-grip
  it.each(GUNS)('both hands stay on the %s while K-04 runs, turns, stops and fires', async (gun) => {
    const p = await heroPuppet(gun);
    let worst = 0;
    const each = () => {
      const fore = gun === 'rifle' ? 0.26 : 0.25;
      worst = Math.max(worst, left(p).distanceTo(p.weapon(fore)));
    };
    const course: readonly (readonly [Hold, number])[] = [
      [{ z: 1 }, 50],
      [{ z: -1 }, 40],
      [{ x: 1 }, 30],
      [{}, 40],
      [{ attack: true }, 90],
    ];
    for (const [keys, count] of course) p.hold(keys, count, each);
    expect(worst).toBeLessThan(0.07);
  });

  // Scenario: Every weapon has its own stance
  it('no two weapons are held alike', async () => {
    const holds = await Promise.all(
      (['halberd', 'baton', 'shotgun', 'rifle'] as const).map(async (w) => {
        const p = await heroPuppet(w, { calm: true });
        p.hold({}, 60);
        return [p.at('handr'), p.at('handl')] as const;
      }),
    );
    for (const [i, a] of holds.entries())
      for (const b of holds.slice(i + 1))
        expect(a[0].distanceTo(b[0]) + a[1].distanceTo(b[1])).toBeGreaterThan(0.12);
  });
});

describe('Footfalls', () => {
  // Scenario: A sound for every foot that lands
  it('tells every foot in turn, where it stands and only when it comes down', async () => {
    const p = await heroPuppet();
    const fell: { foot: string; off: number }[] = [];
    p.motion.feet.onLand = (foot, x, z, far) => {
      if (far < 0.25) return;
      const at = p.motion.feet.place(foot === 'r' ? 0 : 1);
      fell.push({ foot, off: Math.hypot(at.x - x, at.z - z) });
    };
    p.hold({}, 60);
    expect(fell).toHaveLength(0);
    p.hold({ z: 1 }, 120);
    expect(fell.length).toBeGreaterThan(6);
    for (const [i, f] of fell.entries()) {
      expect(f.off).toBeLessThan(1e-6);
      if (i) expect(f.foot).not.toBe(fell[i - 1]?.foot);
    }
  });
});
