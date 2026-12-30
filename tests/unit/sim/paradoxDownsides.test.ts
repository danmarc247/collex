import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import {
  awardOutpostStanding,
  createOutpostServicesState,
  generateOutpostVendorStock,
} from '../../../src/sim/economy/outpostServices';
import { affixText, describeItem, type Item, type ItemSlot, sheet } from '../../../src/sim/items';
import {
  createParadoxAffix,
  PARADOX_AFFIX_BY_ID,
  PARADOX_AFFIX_CATALOG,
} from '../../../src/sim/items/craftingParadox';
import { generateItem } from '../../../src/sim/items/generate';
import { ItemSchema } from '../../../src/sim/items/itemSchema';
import { step } from '../../../src/sim/step';
import { damageEnemy, hurtPlayer } from '../../../src/sim/systems/combat';
import { Health, Player } from '../../../src/sim/world/traits';
import { actions, hpOf, inv, player, playerPos, playerRec, refSim, spawn } from './helpers';

/** A piece of gear with nothing on it but the given paradox affix. */
function wear(sim: SimInternal, kind: ItemSlot, id: string, value: number): Item {
  const item = generateItem(sim.rng.loot, inv(sim), { kind, tier: 1, level: 1 });
  item.stats = {};
  item.affixes = [createParadoxAffix(id, value)];
  inv(sim).equipped[kind] = item;
  step(sim, actions());
  return item;
}

function bare(): SimInternal {
  const sim = refSim();
  for (const slot of Object.keys(inv(sim).equipped) as ItemSlot[]) inv(sim).equipped[slot] = null;
  step(sim, actions());
  return sim;
}

describe('paradox items of Outpost V show both sides', () => {
  test('an item from the vendor names its paradox affix and its downside', () => {
    const state = createOutpostServicesState(99, 5);
    awardOutpostStanding(state, 'hub_collapse', 500, 'supply');
    const stock = generateOutpostVendorStock(state, 'hub_collapse', { level: 12, friction: 45 });
    const item = stock.offers[3]?.item;
    const affix = item?.affixes.find((a) => a.paradox);
    if (!item || !affix) throw new Error('no paradox offer');
    const spec = PARADOX_AFFIX_BY_ID.get(affix.id);
    if (!spec) throw new Error(`${affix.id} is not in the catalog`);
    const line = describeItem(item).lines.find((l) => l.startsWith(`${spec.name}: `));
    expect(line).toContain(String(affix.value));
    expect(line).toContain(spec.doubleEdged.downsideSummary);
  });

  test.each(PARADOX_AFFIX_CATALOG)('$name', (spec) => {
    const { downsideSummary, downsideValue } = spec.doubleEdged;
    expect(downsideSummary).toContain(String(Math.abs(downsideValue)));
    const text = affixText(createParadoxAffix(spec.id, 30));
    expect(text).toMatch(new RegExp(`^${spec.name}: \\+30.*, .*\\(paradox\\)$`));
    expect(text).toContain(downsideSummary);
  });

  test('a paradox affix of a normal drop keeps its text', () => {
    expect(affixText({ id: 'paradox_armor', stat: 'armor', value: 9, paradox: true })).toBe(
      '+9 Armor (paradox)',
    );
  });
});

describe('the downside applies while the item is worn', () => {
  test.each([
    ['gloves', 'unbounded_impact', 'armor', -12],
    ['head', 'bleedthrough_leech', 'armor', -16],
    ['weapon', 'entropy_surge', 'retention', -25],
    ['gloves', 'ruptured_horizon', 'moveSpeedPct', -8],
    ['chest', 'redacted_plating', 'moveSpeedPct', -10],
  ] as const)('%s with %s: %s %i on the sheet', (kind, id, stat, value) => {
    const sim = bare();
    const before = sim.p.stats[stat] ?? 0;
    wear(sim, kind, id, 5);
    expect((sim.p.stats[stat] ?? 0) - before).toBe(value);
    expect(sheet(inv(sim).equipped)[stat]).toBe(value);
    inv(sim).equipped[kind] = null;
    step(sim, actions());
    expect(sim.p.stats[stat] ?? 0).toBe(before);
  });

  test('Overcapped Singularity: 18 % more damage taken', () => {
    const lost = (paradox: boolean) => {
      const sim = bare();
      if (paradox) wear(sim, 'head', 'overcapped_singularity', 60);
      const { x, z } = playerPos(sim);
      player(sim).set(Health, { hp: 1000, max: 1000 });
      hurtPlayer(sim, 50, x + 1, z, 0, null);
      return 1000 - hpOf(player(sim));
    };
    expect(lost(true)).toBeCloseTo(lost(false) * 1.18, 0);
  });

  test('Temporal Breach: 18 % less energy per step', () => {
    const gained = (paradox: boolean) => {
      const sim = bare();
      if (paradox) wear(sim, 'head', 'temporal_breach', 25);
      player(sim).set(Player, { ...playerRec(sim), energy: 0 });
      for (let i = 0; i < 30; i++) step(sim, actions());
      return playerRec(sim).energy;
    };
    expect(gained(true)).toBeCloseTo(gained(false) * 0.82, 5);
  });

  test('Redacted Velocity: a crit costs 2 % of its damage and never the last point of health', () => {
    const sim = bare();
    wear(sim, 'gloves', 'redacted_velocity', 20);
    const { x, z } = playerPos(sim);
    const e = spawn(sim, 'enforcer', x + 5, z);
    e.set(Health, { hp: 100000, max: 100000 });
    const hit = { dirX: 1, dirZ: 0, knockback: 0, stagger: 0, crit: true };
    player(sim).set(Health, { hp: 100, max: 100 });
    sim.p.stats.critPct = -1000;
    damageEnemy(sim, e, 500, hit);
    expect(hpOf(player(sim))).toBe(100);
    sim.p.stats.critPct = 1000;
    const dealt = damageEnemy(sim, e, 500, hit);
    expect(hpOf(player(sim))).toBeCloseTo(100 - dealt * 0.02, 5);
    player(sim).set(Health, { hp: 2, max: 100 });
    damageEnemy(sim, e, 5000, hit);
    expect(hpOf(player(sim))).toBe(1);
  });

  test('an item saved before the fix gets its downside too', () => {
    const sim = bare();
    const saved = JSON.parse(JSON.stringify(wear(sim, 'chest', 'redacted_plating', 12)));
    saved.tier = 6;
    const item = ItemSchema.parse(saved);
    expect(sheet({ ...inv(sim).equipped, chest: item }).moveSpeedPct).toBe(-10);
  });
});
