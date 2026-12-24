import { describe, expect, test } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import { parseSave, SAVE_VERSION, toSave } from '../../../src/sim/save';
import { loadLevel } from '../../../src/sim/systems/flow';
import { grantXp, maxHpFor, xpForLevel } from '../../../src/sim/systems/rating';
import { Health, Run } from '../../../src/sim/world/traits';
import { actions, inv, makeSim, must, refSim, run } from './helpers';

const hpOf = (sim: ReturnType<typeof refSim>) => must(must(sim.player).get(Health));

function giveRetentionChest(sim: ReturnType<typeof refSim>, bonus: number) {
  const i = inv(sim);
  const chest = generateItem(sim.rng.loot, i, { level: 5, kind: 'chest', tier: 1 });
  chest.stats = { retention: bonus };
  i.items.push(chest);
  return chest;
}

describe('Max HP is a function of level and stats', () => {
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
    sim.statsDirty = true;
    inv(sim).equipped.chest = null;
    run(sim, actions(), 1);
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
