import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { createWeaponRackState, type WeaponClass } from '../../../src/sim/items';
import { type ExtendedSaveData, parseSave, toSave } from '../../../src/sim/save';
import type { Sim } from '../../../src/sim/world/sim';

type MutableWeaponRack = {
  unlocked: Record<WeaponClass, boolean>;
  calibration: Record<WeaponClass, number>;
};

const liveSims: Sim[] = [];

function makeSim(opts: Parameters<typeof createSim>[0]): Sim {
  const sim = createSim(opts);
  liveSims.push(sim);
  return sim;
}

afterEach(() => {
  for (const sim of liveSims.splice(0)) destroySim(sim);
});

describe('weaponRack persistence on Sim and toSave()', () => {
  test('fresh createSim() leaves sim.weaponRack undefined and omits weaponRack from toSave(sim)', () => {
    const sim = makeSim({ seed: 17, scene: 'hub' });

    expect(sim.weaponRack).toBeUndefined();

    const saved = toSave(sim) as ExtendedSaveData;
    expect(saved.weaponRack).toBeUndefined();
    expect(Object.hasOwn(saved, 'weaponRack')).toBe(false);

    // Reloading a save without weaponRack also keeps the dynamic fallback path (undefined)
    const reloaded = makeSim({ seed: 17, scene: 'hub', save: saved });
    expect(reloaded.weaponRack).toBeUndefined();
    const resaved = toSave(reloaded) as ExtendedSaveData;
    expect(resaved.weaponRack).toBeUndefined();
    expect(Object.hasOwn(resaved, 'weaponRack')).toBe(false);
  });

  test('createSim({ save: { ..., weaponRack } }) preserves weaponRack on sim, round-trips via toSave(sim), and deep-clones', () => {
    const baseSave = toSave(makeSim({ seed: 31, scene: 'hub' }));
    const inputRack = createWeaponRackState({
      unlocked: { halberd: true, shotgun: true },
      calibration: { halberd: 7, shotgun: 3 },
    });
    const saveWithRack: ExtendedSaveData = {
      ...baseSave,
      weaponRack: inputRack,
    };

    const sim = makeSim({ seed: 31, scene: 'hub', save: saveWithRack });
    expect(sim.weaponRack).toEqual(inputRack);
    expect(sim.weaponRack).not.toBe(inputRack);

    // Mutating the input save object after createSim must not alias or mutate sim.weaponRack
    const mutableInput = inputRack as unknown as MutableWeaponRack;
    mutableInput.unlocked.halberd = false;
    mutableInput.unlocked.proptool = true;
    mutableInput.calibration.halberd = 0;
    mutableInput.calibration.proptool = 9;

    const expected = createWeaponRackState({
      unlocked: { halberd: true, shotgun: true },
      calibration: { halberd: 7, shotgun: 3 },
    });
    expect(sim.weaponRack).toEqual(expected);

    // toSave(sim) without extras preserves weaponRack
    const saved = toSave(sim) as ExtendedSaveData;
    expect(saved.weaponRack).toEqual(expected);
    expect(saved.weaponRack).not.toBe(sim.weaponRack);

    // Mutating the serialized output must not mutate sim.weaponRack
    const mutableOutput = saved.weaponRack as unknown as MutableWeaponRack;
    mutableOutput.unlocked.baton = true;
    mutableOutput.calibration.baton = 12;

    expect(sim.weaponRack).toEqual(expected);
    expect((toSave(sim) as ExtendedSaveData).weaponRack).toEqual(expected);

    // Full JSON + parseSave round-trip restores the exact weaponRack into a fresh Sim
    const parsed = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
    expect(parsed).not.toBeNull();
    expect(parsed?.weaponRack).toEqual(expected);

    const restored = makeSim({ seed: 31, scene: 'hub', save: parsed ?? undefined });
    expect(restored.weaponRack).toEqual(expected);
  });

  test('explicit toSave(sim, { weaponRack: override }) overrides sim.weaponRack without mutating sim', () => {
    const baseSave = toSave(makeSim({ seed: 42, scene: 'hub' }));
    const initialRack = createWeaponRackState({
      unlocked: { baton: true },
      calibration: { baton: 4 },
    });
    const sim = makeSim({
      seed: 42,
      scene: 'hub',
      save: { ...baseSave, weaponRack: initialRack } as ExtendedSaveData,
    });

    const override = createWeaponRackState({
      unlocked: { rifle: true, proptool: true },
      calibration: { rifle: 11, proptool: 6 },
    });

    const savedWithOverride = toSave(sim, { weaponRack: override });
    expect(savedWithOverride.weaponRack).toEqual(override);
    expect(savedWithOverride.weaponRack).not.toBe(override);

    // sim.weaponRack remains unchanged
    expect(sim.weaponRack).toEqual(initialRack);
    expect((toSave(sim) as ExtendedSaveData).weaponRack).toEqual(initialRack);
  });
});
