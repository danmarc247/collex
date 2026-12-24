import { describe, expect, test } from 'vitest';
import { deriveModel } from '../../../src/game/hud/character/model';
import { createCharacterFeed } from '../../../src/game/hudSync/character';
import type { SimInternal } from '../../../src/sim/create';
import type { Item, ItemSlot, Stats, WeaponClass } from '../../../src/sim/items/types';
import { observeWorld } from '../../../src/sim/observations';
import {
  CHASSIS_PROFILE_IDS,
  getActiveChassisProfile,
  setActiveChassisProfile,
} from '../../../src/sim/systems/chassisProfiles';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { refreshStats } from '../../../src/sim/systems/flow';
import { weaponDamage } from '../../../src/sim/systems/player';
import { sheetCritChance, sheetCritMult, sheetWeaponDamage } from '../../../src/sim/systems/sheetNumbers';
import { getPassiveSkillsState } from '../../../src/sim/systems/survivalPassives';
import { ENEMY_STATS, PLAYER } from '../../../src/sim/tuning';
import { Health, Run } from '../../../src/sim/world/traits';
import { actions, inv, makeSim, must, refSim, run, runState, spawn } from './helpers';

function blank(p: Partial<Item> & Pick<Item, 'kind'>): Item {
  return {
    id: 0,
    base: 'test_item',
    name: 'Test item',
    tier: 1,
    level: 1,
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

function armed(seed: number, weaponClass: WeaponClass, stats: Stats, level: number): SimInternal {
  const sim = refSim(seed);
  const eq = inv(sim).equipped;
  for (const k of Object.keys(eq) as ItemSlot[]) eq[k] = null;
  const w = blank({ kind: 'weapon', weaponClass, base: `test_${weaponClass}`, stats });
  w.id = inv(sim).nextId++;
  eq.weapon = w;
  const r = runState(sim);
  r.level = level;
  sim.world.set(Run, r);
  refreshStats(sim);
  return sim;
}

/** Amount of a real `damageEnemy` weapon hit on a standin, with the crit roll forced either way. */
function realHit(sim: SimInternal, crit: boolean): number {
  const stats = sim.p.stats;
  const saved = stats.critPct;
  stats.critPct = crit ? 1000 : -1000;
  const foe = spawn(sim, 'standin', 6, 6);
  foe.set(Health, { hp: 1_000_000, max: 1_000_000 });
  sim.events.length = 0;
  const dealt = damageEnemy(sim, foe, weaponDamage(sim), {
    crit: true,
    dirX: 1,
    dirZ: 0,
    knockback: 0,
    stagger: 0,
  });
  stats.critPct = saved;
  return dealt;
}

const wrap = (n: number) => Math.max(1, Math.round(n * 10) / 10);

const BUILDS: { name: string; cls: WeaponClass; stats: Stats; level: number }[] = [
  { name: 'plain weapon', cls: 'halberd', stats: { damage: 24 }, level: 1 },
  {
    name: 'crit and crit damage',
    cls: 'rifle',
    stats: { damage: 30, critPct: 12, critDamagePct: 40 },
    level: 1,
  },
  { name: 'damagePct', cls: 'baton', stats: { damage: 20, damagePct: 25 }, level: 1 },
  { name: 'level multiplier', cls: 'shotgun', stats: { damage: 18, critPct: 5 }, level: 11 },
  { name: 'empty sheet', cls: 'halberd', stats: {}, level: 4 },
];

describe('Sheet numbers equal the combat path', () => {
  for (const b of BUILDS) {
    test(b.name, () => {
      const sim = armed(7, b.cls, b.stats, b.level);
      const dmg = sheetWeaponDamage(sim.p.stats, b.level, b.cls, sim.p.hasWeapon);
      expect(dmg).toBe(weaponDamage(sim));
      const armor = ENEMY_STATS.standin.armor;
      expect(realHit(sim, false)).toBe(wrap(dmg - armor));
      const mult = sheetCritMult(sim.p.stats);
      expect(realHit(sim, true)).toBe(wrap(dmg * mult - armor));
      expect(sheetCritChance(sim.p.stats)).toBeCloseTo(
        Math.min(1, (PLAYER.baseCritPct + (b.stats.critPct ?? 0)) / 100),
        9,
      );
    });
  }

  test('the crit chance is a probability', () => {
    expect(sheetCritChance({ critPct: 500 })).toBe(1);
    expect(sheetCritChance({ critPct: -500 })).toBe(0);
  });
});

describe('The character screen shows the exported numbers', () => {
  for (const b of BUILDS) {
    test(b.name, () => {
      const weapon = blank({ id: 1, kind: 'weapon', weaponClass: b.cls, stats: b.stats });
      const equipped = { weapon, head: null, chest: null, gloves: null, boots: null, lanyard: null };
      const m = deriveModel(
        {
          equipped,
          character: { level: b.level, xp: 0, xpNext: 100, weaponClass: b.cls, hasWeapon: true },
        },
        null,
      );
      expect(m.current.hit).toBe(sheetWeaponDamage(m.stats, b.level, b.cls, true));
      expect(m.current.critChance).toBe(sheetCritChance(m.stats));
      expect(m.current.critMult).toBe(sheetCritMult(m.stats));
      const sim = armed(7, b.cls, b.stats, b.level);
      expect(m.current.hit).toBe(weaponDamage(sim));
      expect(m.current.critMult).toBe(sheetCritMult(sim.p.stats));
    });
  }

  for (const profile of CHASSIS_PROFILE_IDS) {
    for (const level of [1, 14, 40]) {
      test(`${profile} at level ${level}: every stat equals the one combat uses`, () => {
        const sim = armed(7, 'rifle', { damage: 20, critPct: 8, armor: 3 }, level);
        setActiveChassisProfile(sim, profile);
        refreshStats(sim);
        const m = deriveModel(
          {
            equipped: inv(sim).equipped,
            character: {
              level,
              xp: 0,
              xpNext: 100,
              weaponClass: 'rifle',
              hasWeapon: true,
              chassisProfileId: profile,
            },
          },
          null,
        );
        expect(m.stats).toEqual(sim.p.stats);
        expect(m.current.hit).toBe(weaponDamage(sim));
      });
    }
  }
});

test.each(['standard', 'friction'] as const)(
  'Sovereign %s bonuses are included in weapon, HP and critical previews',
  (sovereignCatalysts) => {
    const sim = armed(7, 'rifle', {}, 30);
    inv(sim).sovereignCatalysts = sovereignCatalysts;
    refreshStats(sim);
    const model = deriveModel(
      {
        equipped: inv(sim).equipped,
        character: {
          level: 30,
          xp: 0,
          xpNext: 100,
          weaponClass: 'rifle',
          hasWeapon: true,
          sovereignCatalysts,
        },
      },
      null,
    );
    expect(model.stats).toEqual(sim.p.stats);
    expect(model.current.hit).toBe(weaponDamage(sim));
    expect(model.current.critMult).toBe(sheetCritMult(sim.p.stats));
  },
);

function readModel(sim: SimInternal, feed = createCharacterFeed()) {
  const v = feed.vitals(observeWorld(sim));
  const bag = inv(sim);
  const character = feed.character(
    runState(sim),
    v.weaponClass,
    !!bag.equipped.weapon,
    getActiveChassisProfile(sim),
    bag.sovereignCatalysts,
  );
  return deriveModel({ equipped: bag.equipped, character }, null);
}
test('sheet matches 200 noncritical hits with level passives, chassis perks and calibration', () => {
  const sim = armed(7, 'rifle', { damage: 30, damagePct: 12 }, 30);
  must(inv(sim).equipped.weapon).calibration = 10;
  setActiveChassisProfile(sim, 'optic_marksman');
  refreshStats(sim);
  expect(Object.values(getPassiveSkillsState(sim).unlocked).some(Boolean)).toBe(true);
  const model = readModel(sim);
  const mean = Array.from({ length: 200 }, () => realHit(sim, false)).reduce((a, b) => a + b, 0) / 200;
  expect(mean).toBeGreaterThan(0);
  expect(Math.abs(model.current.hit - mean) / mean).toBeLessThanOrEqual(0.02);
});
test('a bench respec refreshes character values on the very next HUD read', () => {
  const sim = makeSim({ scene: 'hub' });
  const feed = createCharacterFeed();
  const before = readModel(sim, feed);
  run(sim, actions({ commands: [{ type: 'respec_chassis', profileId: 'arc_technician' }] }), 1);
  const next = readModel(sim, feed);
  expect(getActiveChassisProfile(sim)).toBe('arc_technician');
  expect(next.stats).not.toEqual(before.stats);
  expect(next.stats).toEqual(sim.p.stats);
});
