import { describe, expect, test } from 'vitest';
import { rollDrops, starterInventory } from '../../../src/sim/items';
import { tierWeights } from '../../../src/sim/items/tier';
import { TIER_BOSS_MULT, TIER_ELITE_MULT } from '../../../src/sim/items/tuning';
import type { Tier } from '../../../src/sim/items/types';
import { createRng } from '../../../src/sim/rng';
import { complianceScale, STATIC_DEBT } from '../../../src/sim/tuning';
import { actions, equipWeapon, invulnerable, playerRec, refSim, run, spawn } from './helpers';

const TIERS_ALL: Tier[] = [1, 2, 3, 4, 5, 6];

describe('Boss tier multiplier', () => {
  test('Boss multipliers act on boss drops: weights are elite times boss', () => {
    const elite = tierWeights({ level: 3, elite: true, friction: 20 });
    const boss = tierWeights({ level: 3, elite: true, boss: true, friction: 20 });
    for (const t of TIERS_ALL) expect(boss[t]).toBeCloseTo(elite[t] * TIER_BOSS_MULT[t], 9);
    // Without the flag the weights are those of an elite alone.
    const plain = tierWeights({ level: 3, elite: true, boss: false, friction: 20 });
    expect(plain).toEqual(elite);
    expect(TIER_ELITE_MULT[5]).toBe(4);
  });

  test('A boss never drops tier 1 and rolls Contraband or better far more often than an elite', () => {
    const inv = starterInventory(createRng(1));
    const ctx = {
      enemyKind: 'understudy',
      elite: true,
      level: 3,
      friction: 0,
      compliance: 0,
      scripPct: 0,
    } as const;
    const share = (boss: boolean) => {
      const rng = createRng(42);
      let n = 0;
      let high = 0;
      for (let i = 0; i < 600; i++) {
        for (const d of rollDrops(rng, inv, { ...ctx, boss })) {
          if (d.what !== 'item') continue;
          n++;
          if (boss) expect(d.tier).toBeGreaterThan(1);
          if (d.tier >= 3) high++;
        }
      }
      return high / n;
    };
    expect(share(true)).toBeGreaterThan(share(false) + 0.15);
  });
});

describe('Static Debt relic', () => {
  test('Without the relic a halberd builds no Static Debt', () => {
    const sim = refSim();
    equipWeapon(sim, 'halberd');
    invulnerable(sim);
    spawn(sim, 'understudy', 12, 13.6);
    run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 60);
    expect(playerRec(sim).staticDebt).toBe(0);
  });

  test('With the relic every enemy hit adds 6 debt on any weapon', () => {
    const sim = refSim();
    equipWeapon(sim, 'halberd');
    sim.p.effects.add('static_debt');
    invulnerable(sim);
    spawn(sim, 'understudy', 12, 13.6);
    run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 60);
    const debt = playerRec(sim).staticDebt;
    expect(debt).toBeGreaterThan(0);
    expect(debt % STATIC_DEBT.relicPerHit).toBe(0);
  });

  test('With the relic a baton builds debt faster (12 plus 6 per hit)', () => {
    const sim = refSim();
    equipWeapon(sim, 'baton');
    sim.p.effects.add('static_debt');
    invulnerable(sim);
    spawn(sim, 'understudy', 12, 13.6);
    run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 20);
    const debt = playerRec(sim).staticDebt;
    expect(debt).toBeGreaterThan(0);
    expect(debt % 18).toBe(0);
  });
});

describe('Compliance presentation scale', () => {
  test('Scale is compliance over 100, clamped, and bad numbers read as 0', () => {
    expect(complianceScale(0)).toBe(0);
    expect(complianceScale(25)).toBe(0.25);
    expect(complianceScale(50)).toBe(0.5);
    expect(complianceScale(100)).toBe(1);
    expect(complianceScale(140)).toBe(1);
    expect(complianceScale(-5)).toBe(0);
    expect(complianceScale(Number.NaN)).toBe(0);
  });
});
