/** What a full charge does when it is let go (openspec/specs/static-debt). */
import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { setActiveChassisProfile } from '../../../src/sim/systems/chassisProfiles';
import { dischargeStaticDebt } from '../../../src/sim/systems/relics/staticDebt';
import { weaponDamage } from '../../../src/sim/systems/weaponDamage';
import { PROPS, STATIC_DEBT } from '../../../src/sim/tuning';
import { Health, Position, PropEntity, Run } from '../../../src/sim/world/traits';
import { must, placePlayer, player, playerRec, refSim, spawn } from './helpers';

/** A charged player at (12, 12) and a tough sleeping enemy without armour, within reach of the blast. */
function charged(profile: 'arc_technician' | 'optic_marksman', level: number) {
  const sim = refSim() as SimInternal;
  placePlayer(sim, 12, 12);
  sim.world.set(Run, { ...must(sim.world.get(Run)), level });
  setActiveChassisProfile(sim, profile);
  sim.p.stats.critPct = -1000;
  const enemy = spawn(sim, 'standin', 12, 15.4, { awake: false });
  enemy.set(Health, { hp: 1e6, max: 1e6 });
  const detonate = () => {
    const P = { ...playerRec(sim), staticDebt: STATIC_DEBT.max, energy: 10, energyMax: 100 };
    dischargeStaticDebt(sim, P, { x: 12, z: 12 });
    return P;
  };
  const radius = () => {
    const blast = sim.events.find((e) => e.type === 'static');
    return blast?.type === 'static' ? blast.radius : 0;
  };
  return { sim, enemy, detonate, radius };
}

/** The damage of the blast on the enemy, as a multiple of the weapon damage (no critical hit). */
function multiple({ sim, enemy, detonate }: ReturnType<typeof charged>) {
  const weapon = weaponDamage(sim);
  detonate();
  const hit = sim.events.find((e) => e.type === 'hit' && e.target === (enemy as number));
  return (hit?.type === 'hit' ? hit.amount : 0) / weapon;
}

describe('the blast of a full charge', () => {
  test('Level 16: an Arc Technician reaches 4.725 m and deals 4.05 times the weapon damage', () => {
    const at16 = charged('arc_technician', 16);
    expect(multiple(at16)).toBeCloseTo(4.05, 2);
    expect(at16.radius()).toBeCloseTo(4.725, 9);
  });

  test('Other chassis: no energy back, and the plain radius and damage', () => {
    const other = charged('optic_marksman', 16);
    expect(multiple(other)).toBeCloseTo(STATIC_DEBT.damageMult, 2);
    expect(other.radius()).toBe(STATIC_DEBT.radius);
    const again = charged('optic_marksman', 16);
    expect(again.detonate().energy).toBe(10);
  });

  test('Prop in range: a crate within the blast keeps its hit points', () => {
    const s = charged('arc_technician', 16);
    const hp = PROPS.hp.crate ?? 1;
    const crate = s.sim.world.spawn(
      PropEntity({ index: 900, kind: 'crate', hp }),
      Position({ x: 13, z: 12 }),
    );
    s.detonate();
    expect(s.sim.world.has(crate)).toBe(true);
    expect(must(crate.get(PropEntity)).hp).toBe(hp);
  });

  test('Player in range: the health of the player is unchanged', () => {
    const s = charged('arc_technician', 16);
    const before = must(player(s.sim).get(Health)).hp;
    s.detonate();
    expect(must(player(s.sim).get(Health)).hp).toBe(before);
  });
});
