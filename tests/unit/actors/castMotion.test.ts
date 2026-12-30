/** The new bodies with ways of their own: trooper, usher, and four that fly. openspec: hero-motion. */
import { describe, expect, it } from 'vitest';
import { feelOf } from '../../../src/game/view/actors/reactions/feel';
import { flierStance } from '../../../src/game/view/actors/stance/droneStance';
import type { DroneTilt } from '../../../src/game/view/actors/stance/droneTilt';
import { FLIERS } from '../../../src/game/view/actors/stance/fliers';
import { tempoOf } from '../../../src/game/view/actors/stance/tempo';
import { ENEMY_STATS } from '../../../src/sim/tuning';
import { puppet } from '../fixtures/stancePuppet';

type Id = keyof typeof FLIERS;
const IDS = Object.keys(FLIERS) as Id[];
const WALKERS = ['foundry_hand', 'gallery_usher'] as const;
const apart = (a: readonly number[], b: readonly number[]) =>
  Math.hypot(...a.map((v, k) => v - (b[k] as number)));

describe.each(WALKERS)('%s', (kit) => {
  // Scenario: Feet of the new bodies hold
  it('a foot on the floor goes back exactly as fast as the body goes ahead, and no sole sinks', async () => {
    const p = await puppet('standin', { kit });
    const plain = await puppet('standin');
    const speed = p.stats.speed;
    const slide = (who: typeof p) => {
      who.play('chase', 60, { speed });
      let worst = 0;
      const last = { l: who.at('footl'), r: who.at('footr') };
      who.play('chase', 180, { speed }, () => {
        for (const k of ['l', 'r'] as const) {
          const now = who.at(`foot${k}`);
          const other = who.at(`foot${k === 'l' ? 'r' : 'l'}`);
          if (now.y < other.y - 0.06) worst += Math.abs(now.z - last[k].z + speed / 60);
          last[k] = now;
        }
      });
      return worst;
    };
    expect(slide(p)).toBeLessThanOrEqual(slide(plain) * 1.1 + 0.02);
    p.play('chase', 30, {}, () => expect(p.soles()).toBeGreaterThan(-0.006 * p.height));
    for (const attack of [0, 1]) {
      for (const [state, n] of [
        ['windup', p.stats.windup],
        ['strike', p.stats.active],
        ['recover', p.stats.recover],
      ] as const)
        p.play(state, n, { attack }, () => expect(p.soles()).toBeGreaterThan(-0.006 * p.height));
    }
  });

  // Scenario: New bodies strike on the step of the damage
  it('the arm goes from the coil to the target within the active steps', async () => {
    for (const attack of [0, 1]) {
      const p = await puppet('standin', { kit });
      p.play('chase', 40);
      p.play('windup', p.stats.windup, { attack });
      const reach = () => Math.max(p.hand('l').z, p.hand('r').z);
      const coiled = reach();
      let most = coiled;
      p.play('strike', p.stats.active, { attack }, () => {
        most = Math.max(most, reach());
      });
      expect((most - coiled) / p.height).toBeGreaterThan(0.1);
    }
  });

  // Scenario: A movement for each build
  it('stands otherwise than the usual soldier', async () => {
    const [own, plain] = [await puppet('standin', { kit }), await puppet('standin')];
    own.play('chase', 60);
    plain.play('chase', 60);
    const far = ['head', 'chest', 'lowerarml', 'lowerarmr'].reduce(
      (s, n) => s + own.at(n).distanceTo(plain.at(n)),
      0,
    );
    expect(far / own.height).toBeGreaterThan(0.12);
  });
});

const hangs = (id: Id, time: number, state = 'chase', steps = 0, calm = false, turn = 0) => {
  const out: DroneTilt = { pitch: 0, roll: 0, lift: 0 };
  const times = id === 'astrolabe_arbiter' ? ENEMY_STATS.heretic : ENEMY_STATS.drone;
  flierStance(out, FLIERS[id], time, 0.4, state, steps, calm, tempoOf(id), turn, 0, times);
  return [out.pitch, out.roll, out.yaw ?? 0, out.lift, out.open ?? 0];
};

describe.each(IDS)('%s', (id) => {
  const { windup, active, recover } = id === 'astrolabe_arbiter' ? ENEMY_STATS.heretic : ENEMY_STATS.drone;

  // Scenario: New bodies strike on the step of the damage
  it('is drawn back before the hit and through the blow by the last active step', () => {
    for (const turn of [0, 1]) {
      const { coil, blow } = FLIERS[id].attacks[turn] as (typeof FLIERS)[Id]['attacks'][number];
      const drawn = hangs(id, 3, 'windup', windup, false, turn);
      const struck = hangs(id, 3, 'strike', active - 1, false, turn);
      expect(drawn[0]).toBeCloseTo(coil.pitch, 1);
      expect(struck[0]).toBeCloseTo(blow.pitch, 1);
      expect(apart(drawn, struck)).toBeGreaterThan(0.4);
      // Follow-through: it runs on past the blow before it comes back.
      const runs = hangs(id, 3, 'recover', Math.round(recover * 0.25), false, turn);
      expect(apart(runs, struck)).toBeGreaterThan(0.05);
    }
  });

  it('never jumps while it waits, and the same moment gives the same pose', () => {
    for (let i = 1; i < 1200; i++) {
      const [a, b] = [hangs(id, i / 60), hangs(id, (i - 1) / 60)];
      // Its turn is an angle: a full turn is none.
      const yaw = Math.abs((a[2] as number) - (b[2] as number));
      expect(Math.min(yaw, Math.PI * 2 - yaw)).toBeLessThan(0.25);
      a[2] = b[2] = 0;
      expect(apart(a, b)).toBeLessThan(0.2);
    }
    expect(hangs(id, 7.3)).toEqual(hangs(id, 7.3));
  });

  // Scenario: Calm bodies
  it('reduced motion: still while it waits, the wind-up stays', () => {
    for (let i = 0; i < 300; i += 7) expect(hangs(id, i / 60, 'chase', 0, true)).toEqual([0, 0, 0, 0, 0]);
    expect(apart(hangs(id, 3, 'windup', windup, true), [0, 0, 0, 0, 0])).toBeGreaterThan(0.2);
  });
});

// Scenario: A movement for each build
it('no two of them hang, give way or fall alike', () => {
  const course = (id: Id) => Array.from({ length: 60 }, (_, i) => hangs(id, i / 6)).flat();
  const falls = IDS.map((id) => JSON.stringify([feelOf(id)?.gives, feelOf(id)?.fall]));
  expect(new Set(falls).size).toBe(IDS.length);
  for (const [i, a] of IDS.entries())
    for (const b of IDS.slice(i + 1)) expect(apart(course(a), course(b)), `${a} ${b}`).toBeGreaterThan(0.8);
});
