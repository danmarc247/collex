import { describe, expect, test } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import { parseSave, SAVE_VERSION, toSave } from '../../../src/sim/save';
import { killEnemy } from '../../../src/sim/systems/combat';
import { loadLevel } from '../../../src/sim/systems/flow';
import { grantXp, maxHpFor, xpForLevel } from '../../../src/sim/systems/rating';
import { sheetWeaponDamage } from '../../../src/sim/systems/sheetNumbers';
import { Health, Run } from '../../../src/sim/world/traits';
import { actions, inv, makeSim, must, refSim, run, spawn } from './helpers';

const hpOf = (sim: ReturnType<typeof refSim>) => must(must(sim.player).get(Health));

function giveRetentionChest(sim: ReturnType<typeof refSim>, bonus: number) {
  const i = inv(sim);
  const chest = generateItem(sim.rng.loot, i, { level: 5, kind: 'chest', tier: 1 });
  chest.stats = { retention: bonus };
  i.items.push(chest);
  return chest;
}

describe('Max HP is a function of level and stats', () => {
  // Scenario: Level bonus survives equipment and the hub
  test('Level up twice, equip, enter the hub: both bonuses stay', () => {
    const sim = refSim();
    expect(hpOf(sim).max).toBe(100);
    grantXp(sim, xpForLevel(1));
    grantXp(sim, xpForLevel(2));
    expect(must(sim.world.get(Run)).level).toBe(3);
    expect(hpOf(sim).max).toBe(124);
    const chest = giveRetentionChest(sim, 30);
    run(sim, actions({ commands: [{ type: 'equip', itemId: chest.id }] }), 1);
    expect(hpOf(sim).max).toBe(maxHpFor(3, 30));
    expect(hpOf(sim).max).toBe(154);
    loadLevel(sim, 'hub', 0);
    expect(hpOf(sim).max).toBe(154);
    expect(hpOf(sim).hp).toBe(154);
  });

  // Scenario: Health never above maximum
  test('Equipping does not heal, and health never exceeds the maximum', () => {
    const sim = refSim();
    const pe = must(sim.player);
    pe.set(Health, { hp: 40, max: 100 });
    const chest = giveRetentionChest(sim, 50);
    run(sim, actions({ commands: [{ type: 'equip', itemId: chest.id }] }), 1);
    expect(hpOf(sim)).toEqual({ hp: 40, max: 150 });
    run(sim, actions({ commands: [{ type: 'unequip', slot: 'chest' }] }), 1);
    expect(hpOf(sim)).toEqual({ hp: 40, max: 100 });
    pe.set(Health, { hp: 150, max: 150 });
    run(sim, actions({ commands: [{ type: 'equip', itemId: chest.id }] }), 1);
    run(sim, actions({ commands: [{ type: 'unequip', slot: 'chest' }] }), 1);
    expect(hpOf(sim)).toEqual({ hp: 100, max: 100 });
  });

  test('Level up refills health', () => {
    const sim = refSim();
    must(sim.player).set(Health, { hp: 40, max: 100 });
    grantXp(sim, xpForLevel(1));
    expect(hpOf(sim)).toEqual({ hp: 112, max: 112 });
  });
});

describe('Level and XP are saved', () => {
  test('Level 7 with partial XP survives a save and load', () => {
    const sim = refSim();
    for (let l = 1; l < 7; l++) grantXp(sim, xpForLevel(l));
    grantXp(sim, 55);
    const r = must(sim.world.get(Run));
    expect([r.level, r.xp, r.xpNext]).toEqual([7, 55, xpForLevel(7)]);
    const maxBefore = hpOf(sim).max;
    expect(maxBefore).toBe(100 + 6 * 12);

    const parsed = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
    expect(parsed?.v).toBe(SAVE_VERSION);
    const loaded = createSim({ seed: 7, scene: 'reference', save: must(parsed) }) as SimInternal;
    try {
      const l = must(loaded.world.get(Run));
      expect([l.level, l.xp, l.xpNext]).toEqual([7, 55, xpForLevel(7)]);
      expect(must(must(loaded.player).get(Health)).max).toBe(maxBefore);
    } finally {
      destroySim(loaded);
    }
  });

  test('A version 1 save loads as level 1 with 0 XP', () => {
    const sim = makeSim({ scene: 'hub' });
    const old = JSON.parse(JSON.stringify(toSave(sim)));
    old.v = 1;
    old.run.level = undefined;
    old.run.xp = undefined;
    const parsed = parseSave(JSON.parse(JSON.stringify(old)));
    expect(parsed).not.toBeNull();
    expect(parsed?.v).toBe(2);
    expect([parsed?.run.level, parsed?.run.xp]).toEqual([1, 0]);
    const loaded = createSim({ seed: 7, save: must(parsed) }) as SimInternal;
    try {
      const l = must(loaded.world.get(Run));
      expect([l.level, l.xp, l.xpNext]).toEqual([1, 0, 100]);
      expect(must(must(loaded.player).get(Health)).max).toBe(100);
    } finally {
      destroySim(loaded);
    }
  });

  test('Bad level or XP is rejected; legacy level 31–99 is clamped to 30', () => {
    const base = JSON.parse(JSON.stringify(toSave(makeSim({ scene: 'hub' }))));
    for (const run of [
      { level: 0, xp: 0 },
      { level: 100, xp: 0 },
      { level: 1, xp: 100 },
      { level: 2.5, xp: 0 },
    ]) {
      expect(parseSave({ ...base, run: { ...base.run, ...run } })).toBeNull();
    }
    const clamped = parseSave({ ...base, run: { ...base.run, level: 99, xp: 50 } });
    expect(clamped).not.toBeNull();
    expect([clamped?.run.level, clamped?.run.xp]).toEqual([30, 0]);
  });
});

describe('Level curve and what a level changes', () => {
  test('Carry over: 90 XP plus 40 makes level 2 with 30 XP of 122', () => {
    const sim = refSim();
    grantXp(sim, 90);
    grantXp(sim, 40);
    expect(must(sim.world.get(Run))).toMatchObject({ level: 2, xp: 30, xpNext: 122 });
  });

  test('Four stand-ins to level 2: the fourth kill of a level 1 stand-in levels up', () => {
    const sim = refSim();
    const levels = [0, 1, 2, 3].map((i) => {
      killEnemy(sim, spawn(sim, 'standin', 4 + i * 3, 4, { level: 1 }), false);
      return must(sim.world.get(Run)).level;
    });
    expect(levels).toEqual([1, 1, 1, 2]);
  });

  test('Damage multiplier: a 24 damage weapon hits for 24.0, 43.2 and 120.0 at levels 1, 11 and 51', () => {
    const at = (level: number) => sheetWeaponDamage({ damage: 24 }, level, 'halberd', true);
    expect(at(1)).toBeCloseTo(24, 9);
    expect(at(11)).toBeCloseTo(43.2, 9);
    expect(at(51)).toBeCloseTo(120, 9);
  });

  test('Items do not change: a level up leaves the held level 3 halberd as it was', () => {
    const sim = refSim();
    const halberd = generateItem(sim.rng.loot, inv(sim), {
      level: 3,
      kind: 'weapon',
      base: 'rebar_halberd',
      tier: 3,
    });
    inv(sim).equipped.weapon = halberd;
    const before = structuredClone(halberd);
    expect(grantXp(sim, xpForLevel(1))).toBe(true);
    run(sim, actions(), 1);
    expect(inv(sim).equipped.weapon).toEqual(before);
  });
});
