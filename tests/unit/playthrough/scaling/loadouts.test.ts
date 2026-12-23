import { expect, test } from 'vitest';
import { ITEM_SLOTS } from '../../../../src/sim/items';
import { weaponDamage } from '../../../../src/sim/systems/weaponDamage';
import { inv, refSim } from '../../sim/helpers';
import { equipProfile, power, profiles } from './loadouts';

test.each([1, 10, 20, 27, 30])(
  'empty equipment and generated kits at level %i agree with live stats',
  (level) => {
    const sim = refSim();
    const original = structuredClone(inv(sim).equipped);
    for (const kit of profiles) {
      equipProfile(sim, level, 'halberd', kit, original);
      const p = power(sim);
      expect(p.damage).toBeCloseTo(weaponDamage(sim));
      expect(p.armor).toBeCloseTo(sim.p.stats.armor ?? 0);
      const eq = inv(sim).equipped;
      if (kit === 'empty') {
        expect(ITEM_SLOTS.every((slot) => eq[slot] === null)).toBe(true);
        expect(sim.p.hasWeapon).toBe(false);
        expect(p.damage).toBeGreaterThan(0);
      }
      if (kit === 'starter') expect(Object.values(eq).filter(Boolean)).toHaveLength(1);
      if (kit === 'old') expect(eq.weapon?.level).toBe(Math.max(1, level - 10));
      if (kit === 'earned') expect(eq).toEqual(original);
    }
    expect(original.weapon?.calibration).toBe(0);
  },
);
