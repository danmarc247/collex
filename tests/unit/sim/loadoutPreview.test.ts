import type { Entity } from 'koota';
import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import type { Affix, Item, ItemSlot, WeaponClass } from '../../../src/sim/items/types';
import { resetEnemyAilments } from '../../../src/sim/systems/ailmentCombos';
import { CHASSIS_PROFILE_IDS, setActiveChassisProfile } from '../../../src/sim/systems/chassisProfiles';
import { refreshStats } from '../../../src/sim/systems/flow';
import {
  conditionalAffixes,
  type LoadoutPreview,
  previewLoadout,
  previewSkill,
} from '../../../src/sim/systems/loadoutPreview';
import { getSkillLoadout, SKILL_DEFS, type SkillId } from '../../../src/sim/systems/skills';
import { cellAt } from '../../../src/sim/world/nav';
import { Enemy, Health, Player, Position, Run } from '../../../src/sim/world/traits';
import {
  actions,
  inv,
  invulnerable,
  must,
  ofType,
  placePlayer,
  player,
  playerRec,
  refSim,
  run,
  runState,
  spawn,
} from './helpers';

/* honest-item-and-skill-numbers: the previewed numbers against real fights through step(). */

let ids = 9000;
function gear(kind: Item['kind'], p: Partial<Item> = {}): Item {
  return {
    id: ids++,
    kind,
    base: `test_${kind}`,
    name: `Test ${kind}`,
    tier: 3,
    level: 5,
    weaponClass: null,
    stats: {},
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 0,
    ...p,
  } as Item;
}
const affix = (id: string, stat: Affix['stat'], value: number): Affix => ({
  id,
  stat,
  value,
  paradox: false,
});

type Chassis = (typeof CHASSIS_PROFILE_IDS)[number];

/** A character with exactly these items, at this level, on this chassis. */
function fighter(items: Partial<Record<ItemSlot, Item>>, level: number, chassis: Chassis): SimInternal {
  const sim = refSim(11);
  const eq = inv(sim).equipped;
  for (const k of Object.keys(eq) as ItemSlot[]) eq[k] = items[k] ?? null;
  sim.world.set(Run, { ...runState(sim), level });
  setActiveChassisProfile(sim, chassis);
  refreshStats(sim);
  return sim;
}
const numbers = (sim: SimInternal, chassis: Chassis): LoadoutPreview =>
  previewLoadout(inv(sim).equipped, runState(sim).level, chassis);

/** Beyond this distance the Vanguard's close-range bonus, a condition, no longer counts. */
const FAR = 3.9;

/** Shots knock a target back; with the arena wall behind it every pellet of a volley still lands. */
function wallZ(sim: SimInternal): number {
  let z = 12;
  while (sim.nav.walk[cellAt(sim.nav, 12, z + 0.05)] === 1) z += 0.05;
  return z;
}

/** A target that neither moves, dies, staggers, strikes back nor carries an ailment, and a player without charge or aim ramp. */
function dummy(sim: SimInternal, distance: number, foeZ = 12 + distance): () => void {
  const foe: Entity = spawn(sim, 'standin', 12, foeZ, { awake: false });
  invulnerable(sim);
  return () => {
    placePlayer(sim, 12, foeZ - distance);
    foe.set(Position, { x: 12, z: foeZ });
    foe.set(Health, { hp: 1e9, max: 1e9 });
    resetEnemyAilments(sim);
    foe.set(Enemy, {
      ...must(foe.get(Enemy)),
      state: 'idle',
      stateSteps: 0,
      stagger: 0,
      attackCooldown: 999,
    });
    player(sim).set(Player, { ...playerRec(sim), staticDebt: 0, stillSteps: 0, energy: 100 });
  };
}

function fight(sim: SimInternal, distance: number, steps: number) {
  const hold = dummy(sim, distance, wallZ(sim) - 0.05);
  const log = run(sim, actions({ attack: true, aimX: 12, aimZ: 60 }), steps, hold);
  return ofType(log, 'hit')
    .map((l) => l.ev)
    .filter((ev) => !ev.player);
}
const mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;

const WEAPONS: { cls: WeaponClass; distance: number; level: number; chassis: Chassis }[] = [
  { cls: 'halberd', distance: 1.6, level: 18, chassis: 'arc_technician' },
  { cls: 'baton', distance: 1.2, level: 9, chassis: 'optic_marksman' },
  { cls: 'shotgun', distance: 1.2, level: 12, chassis: 'arc_technician' },
  { cls: 'rifle', distance: FAR + 0.5, level: 20, chassis: 'vanguard_breacher' },
];

function build(cls: WeaponClass): Partial<Record<ItemSlot, Item>> {
  return {
    weapon: gear('weapon', {
      weaponClass: cls,
      calibration: 7,
      stats: { damage: 41 },
      affixes: [affix('flat_damage', 'damage', 6), affix('dmg_vs_elites', 'damagePct', 40)],
    }),
    chest: gear('chest', {
      stats: { armor: 12 },
      sockets: { lens: gear('lens', { stats: { damagePct: 9 } }), cue: null },
    }),
    gloves: gear('gloves', { affixes: [affix('attack_speed', 'attackSpeedPct', 13)] }),
  };
}

describe('Sheet equals fight', () => {
  for (const w of WEAPONS) {
    test(`${w.cls} with ${w.chassis} at level ${w.level}: mean hit and damage per second`, () => {
      const sim = fighter(build(w.cls), w.level, w.chassis);
      const shown = numbers(sim, w.chassis);
      const seconds = 200 / Math.min(3, shown.attacksPerSecond * shown.hitsPerAttack);
      const hits = fight(sim, w.distance, Math.round(seconds * 60));
      const plain = hits.filter((h) => !h.crit).map((h) => h.amount);
      expect(hits.length).toBeGreaterThanOrEqual(190);
      expect(Math.abs(mean(plain) / shown.hit - 1)).toBeLessThan(0.02);
      // Crits by their expected share: the seeded rolls of a few hundred hits scatter too much.
      const total = hits.length * shown.averageHit;
      expect(Math.abs(total / seconds / shown.dps - 1)).toBeLessThan(0.03);
    });
  }

  test('a crit deals the shown multiple', () => {
    const items = build('halberd');
    items.head = gear('head', { stats: { critPct: 200, critDamagePct: 30 } });
    const sim = fighter(items, 9, 'arc_technician');
    const shown = numbers(sim, 'arc_technician');
    expect(shown.critChance).toBe(1);
    const hits = fight(sim, 1.6, 60 * 60);
    expect(hits.every((h) => h.crit)).toBe(true);
    expect(Math.abs(mean(hits.map((h) => h.amount)) / shown.averageHit - 1)).toBeLessThan(0.02);
  });

  test('Chromatic Shearing splits a strike into parts, of which the first can crit', () => {
    const items = build('halberd');
    items.head = gear('head', { stats: { critPct: 200 } });
    const lens = gear('lens', { effects: ['chromatic_shearing'] });
    items.chest = gear('chest', { sockets: { lens, cue: null } });
    const sim = fighter(items, 9, 'arc_technician');
    const shown = numbers(sim, 'arc_technician');
    expect(shown.hitsPerAttack).toBe(3);
    const hits = fight(sim, 1.6, 60 * 80);
    expect(Math.abs(mean(hits.map((h) => h.amount)) / shown.averageHit - 1)).toBeLessThan(0.03);
    expect(Math.abs(hits.reduce((a, h) => a + h.amount, 0) / 80 / shown.dps - 1)).toBeLessThan(0.03);
  });

  test('maximum health and armour are the ones in play', () => {
    for (const chassis of CHASSIS_PROFILE_IDS) {
      const items = build('baton');
      items.boots = gear('boots', { stats: { retention: 33, armor: 4 } });
      const sim = fighter(items, 22, chassis);
      const shown = numbers(sim, chassis);
      expect(shown.stats).toEqual(sim.p.stats);
      expect(shown.maxHp).toBe(must(player(sim).get(Health)).max);
      expect(shown.armor).toBe(sim.p.stats.armor);
    }
  });

  test('without a weapon the numbers are those of bare hands', () => {
    const sim = fighter({}, 3, 'arc_technician');
    const hits = fight(sim, 1.2, 60 * 40).filter((h) => !h.crit);
    expect(Math.abs(mean(hits.map((h) => h.amount)) / numbers(sim, 'arc_technician').hit - 1)).toBeLessThan(
      0.05,
    );
  });
});

describe('Conditional bonuses', () => {
  test('are in no number and are listed', () => {
    const base = build('rifle');
    const weapon = must(base.weapon);
    const plain = { ...weapon, affixes: weapon.affixes.filter((a) => a.id !== 'dmg_vs_elites') };
    const eq = (w: Item) => ({ ...inv(fighter(base, 9, 'arc_technician')).equipped, weapon: w });
    const { stats: _a, ...withBonus } = previewLoadout(eq(weapon), 9, 'arc_technician');
    const { stats: _b, ...without } = previewLoadout(eq(plain), 9, 'arc_technician');
    expect(withBonus).toEqual(without);
    expect(conditionalAffixes(eq(weapon)).map((a) => a.id)).toEqual(['dmg_vs_elites']);
    expect(conditionalAffixes(eq(plain))).toEqual([]);
  });
});

describe('Skill preview', () => {
  for (const id of Object.keys(SKILL_DEFS) as SkillId[]) {
    test(`${id}: hit, hits per cast, cooldown and energy are those of the cast`, () => {
      const items = build('halberd');
      items.head = gear('head', { stats: { cooldownPct: 15 }, grantedSkills: [id] });
      const sim = fighter(items, 9, 'arc_technician');
      const shown = previewSkill(numbers(sim, 'arc_technician'), id);
      const hold = dummy(sim, 1.0);
      hold();
      run(sim, actions(), 1, hold);
      const loadout = getSkillLoadout(sim);
      const slot = loadout.slots.findIndex((s) => s.skillId === id);
      expect(slot).toBeGreaterThanOrEqual(0);

      const key = `skill${slot + 1}` as 'skill1' | 'skill2' | 'skill3' | 'skill4';
      hold();
      // Skills with an aim point land on the target.
      const aim = { aimX: 12, aimZ: 13 };
      const first = run(sim, actions({ [key]: true, ...aim }), 1);
      expect(100 - playerRec(sim).energy).toBeCloseTo(shown.energyCost, 0);
      expect(Math.abs((loadout.slots[slot]?.rechargeSteps ?? 0) - shown.cooldownSteps)).toBeLessThanOrEqual(
        1,
      );
      const rest = run(sim, actions(aim), 70 + (SKILL_DEFS[id].lastsSteps ?? 0), hold);
      const hits = ofType([...first, ...rest], 'hit')
        .map((l) => l.ev)
        .filter((ev) => !ev.player);
      // Return Policy hits once per returned shot, and nobody shoots here.
      expect(hits).toHaveLength(SKILL_DEFS[id].delivery === 'reflect' ? 0 : shown.hitsPerCast);
      for (const h of hits.filter((x) => !x.crit)) expect(h.amount).toBeCloseTo(shown.hit, 0);
      expect(shown.dps).toBeCloseTo((shown.averageHit * shown.hitsPerCast * 60) / shown.cooldownSteps, 6);
    });
  }

  test('Weapon swap: a stronger weapon raises the skill to what the simulation deals', () => {
    const cast = (damage: number) => {
      const items = build('halberd');
      items.weapon = gear('weapon', { weaponClass: 'halberd', stats: { damage } });
      items.head = gear('head', { grantedSkills: ['arc_discharge'], stats: { critPct: -100 } });
      const sim = fighter(items, 9, 'arc_technician');
      const hold = dummy(sim, 1.0);
      run(sim, actions(), 1, hold);
      const slot = getSkillLoadout(sim).slots.findIndex((s) => s.skillId === 'arc_discharge');
      hold();
      const log = [
        ...run(sim, actions({ [`skill${slot + 1}`]: true, aimX: 12, aimZ: 20 }), 1),
        ...run(sim, actions(), 40, hold),
      ];
      const dealt = ofType(log, 'hit').find((l) => !l.ev.player)?.ev.amount ?? 0;
      return { dealt, shown: previewSkill(numbers(sim, 'arc_technician'), 'arc_discharge').averageHit };
    };
    const weak = cast(20);
    const strong = cast(60);
    expect(strong.shown).toBeGreaterThan(weak.shown);
    expect(weak.shown).toBeCloseTo(weak.dealt, 0);
    expect(strong.shown).toBeCloseTo(strong.dealt, 0);
  });
});
