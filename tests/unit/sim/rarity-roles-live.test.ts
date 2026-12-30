/* What the rarity of a find is good for, played through drops, commands and steps. */
import { describe, expect, test } from 'vitest';
import { compareItem } from '../../../src/game/hud/inventory/comparison';
import { tierRole } from '../../../src/game/hud/inventory/tierRoleText';
import type { HudState } from '../../../src/game/hud/state';
import {
  AFFIX_BY_ID,
  addItem,
  affixCap,
  affixPair,
  craftSlots,
  drawbacksOf,
  type Item,
  isLegalAffix,
  legalAffixes,
  peakRollOf,
} from '../../../src/sim/items';
import { generateItem } from '../../../src/sim/items/generate';
import { SKILL_CHANGES } from '../../../src/sim/items/tierRoles.data';
import type { SkillChangeId, Tier } from '../../../src/sim/items/types';
import { parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { killEnemy } from '../../../src/sim/systems/combat';
import { hurtPlayer } from '../../../src/sim/systems/combat/playerDamage';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { getSkillLoadout, SKILL_DEFS } from '../../../src/sim/systems/skills';
import { Drop, Health } from '../../../src/sim/world/traits';
import oldSave from '../fixtures/saves/before-tier-roles.json';
import { actions, inv, must, player, playerRec, refSim, runState, spawn } from './helpers';

function level30(): SimInternal {
  const sim = refSim();
  runState(sim).level = 30;
  sim.statsDirty = true;
  step(sim, actions());
  return sim;
}

/** Kills elites the game's own way until `enough` is content with what lies on the floor. */
function finds(sim: SimInternal, enough: (items: Item[]) => boolean): Item[] {
  const out: Item[] = [];
  for (let i = 0; i < 1500 && !enough(out); i++) {
    killEnemy(sim, spawn(sim, 'standin', 6, 6, { elite: true, level: 30 }), false);
    for (const e of [...sim.world.query(Drop)]) {
      const item = e.get(Drop)?.item;
      if (item) out.push(item);
      e.destroy();
    }
  }
  return out;
}

const wear = (sim: SimInternal, item: Item): void => {
  addItem(inv(sim), item);
  step(sim, actions({ commands: [{ type: 'equip', itemId: item.id }] }));
  expect(Object.values(inv(sim).equipped)).toContain(item);
};
const make = (
  sim: SimInternal,
  tier: Tier,
  kind: 'weapon' | 'chest' | 'boots',
  over: Partial<Item> = {},
) => ({
  ...generateItem(sim.rng.loot, inv(sim), {
    tier,
    level: 30,
    kind,
    ...(kind === 'weapon' ? { weaponClass: 'halberd' as const } : {}),
  }),
  ...over,
});
const hud = (sim: SimInternal) =>
  ({
    equipped: inv(sim).equipped,
    character: { level: 30, chassisProfileId: 'vanguard_breacher' },
  }) as unknown as HudState;

// Scenario: Lower tier utility in play
test('a level 30 player has a legal use for a Common, an Uncommon and a Rare drop', () => {
  const sim = level30();
  const items = finds(sim, (all) =>
    all.some((donor) => {
      const peak = peakRollOf(donor);
      return peak && all.some((rare) => rare.tier === 3 && rare.affixes.some((a) => a.id === peak.id));
    }),
  );
  const gear = items.filter((i) => i.level === 30);
  const base = must(gear.find((i) => i.tier === 1));
  expect(craftSlots(base)).toBe(1);
  expect(legalAffixes(base).length).toBeGreaterThan(craftSlots(base));

  const donors = gear.filter((i) => peakRollOf(i));
  const pairs = donors.flatMap((donor) => {
    const peak = must(peakRollOf(donor));
    const rare = gear.find((i) => i.tier === 3 && i.affixes.some((a) => a.id === peak.id));
    return rare ? [{ donor, peak, rare }] : [];
  });
  expect(pairs.length).toBeGreaterThan(0);
  for (const { donor, peak, rare } of pairs) {
    expect(peak.value).toBeGreaterThan(must(rare.affixes.find((a) => a.id === peak.id)).value);
    expect(peak.value).toBeGreaterThan(affixCap(must(AFFIX_BY_ID.get(peak.id)), 30));
    // The donor's affix may go onto a Common or a Rare of the same slot.
    expect(isLegalAffix({ ...base, kind: donor.kind, weaponClass: donor.weaponClass }, peak.id)).toBe(true);
    expect(isLegalAffix({ ...rare, kind: donor.kind, weaponClass: donor.weaponClass }, peak.id)).toBe(true);
    expect(tierRole(donor)?.tag).toBe('PEAK ROLL');
  }
  expect(tierRole(base)?.text).toContain('Imprint one affix');
});

// Scenario: Upper tier tradeoffs in play
test('the comparison of a calibrated Epic with an Artifact names the drawback and what is lost', () => {
  const sim = level30();
  const epic = make(sim, 4, 'chest', { calibration: 10 });
  wear(sim, epic);
  const artifact = make(sim, 6, 'chest');
  const c = must(compareItem(hud(sim), artifact));
  expect(c.drawbacks).toEqual(drawbacksOf(artifact));
  expect(c.drawbacks.length).toBeGreaterThan(0);
  expect(c.lost).toContain(`Pair · ${affixPair(epic)?.name}`);
  // Taking it off again costs nothing and loses the rule of the Artifact, if it has one.
  wear(sim, artifact);
  expect(must(compareItem(hud(sim), epic)).drawbacks).toEqual([]);
});

describe('Legendary: one skill works differently while it is worn', () => {
  const cast = (change: SkillChangeId | null) => {
    const sim = level30();
    const skill = 'rebar_sweep' as const;
    const weapon = make(sim, 5, 'weapon', { affixes: [], effects: [], grantedSkills: [skill] });
    weapon.skillChange = change ? { skill, change } : undefined;
    wear(sim, weapon);
    step(sim, actions({ commands: [{ type: 'assign_skill', slot: 0, skillId: skill }] }));
    const before = playerRec(sim).energy;
    step(sim, actions({ skill1: true }));
    return { spent: before - playerRec(sim).energy, cooldown: getSkillLoadout(sim).slots[0].rechargeSteps };
  };

  test('Short Fuse recharges sooner, Low Power costs less energy', () => {
    const plain = cast(null);
    const def = SKILL_DEFS.rebar_sweep;
    expect(plain.spent).toBe(def.energyCost);
    expect(cast('quick').cooldown / plain.cooldown).toBeCloseTo(SKILL_CHANGES.quick.cooldown, 1);
    expect(cast('lean').spent).toBe(Math.round(def.energyCost * SKILL_CHANGES.lean.energy));
    expect(cast('heavy').cooldown).toBeGreaterThan(plain.cooldown);
  });
});

describe('Artifact: the drawback counts while it is worn', () => {
  const worn = (drawback: Item['drawback']) => {
    const sim = level30();
    wear(sim, make(sim, 6, 'boots', { affixes: [], effects: [], grantedSkills: [], drawback }));
    return sim;
  };

  test('damage taken, energy regeneration, move speed and crits', () => {
    const hurt = (sim: SimInternal) => {
      const e = player(sim);
      const max = must(e.get(Health)).max;
      e.set(Health, { hp: max, max });
      hurtPlayer(sim, 40, 0, 0, 0, null);
      return max - must(e.get(Health)).hp;
    };
    expect(hurt(worn('exposed')) / hurt(worn(undefined))).toBeCloseTo(1.12, 1);
    expect(worn('drained').p.downsides.energyRegenPct).toBe(-18);
    expect(worn('bloodprice').p.downsides.selfDamagePctOnCrit).toBe(2);
    const speed = (sim: SimInternal) => sim.p.stats.moveSpeedPct ?? 0;
    expect(speed(worn('heavy'))).toBe(speed(worn(undefined)) - 8);
  });
});

describe('Saves', () => {
  test('old equipment retains its identity and calibration under the new budgets', () => {
    const save = must(parseSave(structuredClone(oldSave)));
    const before = [...oldSave.inventory.items, ...Object.values(oldSave.inventory.equipped)].filter(Boolean);
    const after = [...save.inventory.items, ...Object.values(save.inventory.equipped)].filter(
      Boolean,
    ) as Item[];
    expect(after).toHaveLength(before.length);
    expect(after.length).toBeGreaterThanOrEqual(36);
    after.forEach((item, i) => {
      const old = must(before[i]) as unknown as Item;
      expect([item.id, item.base, item.level, item.calibration, item.tier]).toEqual([
        old.id,
        old.base,
        old.level,
        old.calibration,
        old.tier,
      ]);
      if (['lens', 'cue', 'prop'].includes(item.kind)) return;
      expect(item.affixes.length).toBeLessThanOrEqual([0, 0, 1, 3, 4, 2, 2][item.tier] ?? 0);
      if (item.tier === 6) expect(item.affixes.every((a) => a.paradox)).toBe(true);
    });
    const artifact = must(after.find((i) => i.tier === 6));
    expect(tierRole(artifact)?.tag).toBe('FIXED AFFIXES');
  });

  test('roles survive a round trip, and a damaged Legendary role is deterministically repaired', () => {
    const sim = level30();
    const legendary = make(sim, 5, 'boots');
    const artifact = make(sim, 6, 'chest');
    addItem(inv(sim), legendary);
    addItem(inv(sim), artifact);
    const raw = JSON.parse(JSON.stringify(toSave(sim)));
    const items = () => must(parseSave(structuredClone(raw))).inventory.items;
    expect(items().find((i) => i.id === legendary.id)?.skillChange).toEqual(legendary.skillChange);
    expect(items().find((i) => i.id === artifact.id)?.drawback).toBe(artifact.drawback);
    for (const i of raw.inventory.items) {
      if (i.skillChange) i.skillChange = { skill: 7, change: 'free_lunch' };
      if (i.drawback) i.drawback = 'none_at_all';
    }
    const damaged = items().filter((i) => i.id === legendary.id || i.id === artifact.id);
    expect(damaged).toHaveLength(2);
    expect(damaged.find((i) => i.id === legendary.id)?.skillChange).toEqual(legendary.skillChange);
    expect(damaged.find((i) => i.id === artifact.id)?.drawback).toBeUndefined();
  });
});
