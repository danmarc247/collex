/** Spec gameplay-rulebook, damage-model, requirement "Target defence": hits that come in parts (Collex-nb02). */
import type { Entity } from 'koota';
import { describe, expect, test } from 'vitest';
import type { EnemyKind } from '../../../src/sim/level/schema';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { getSkillLoadout, SKILL_DEFS } from '../../../src/sim/systems/skills';
import { Enemy, Health, Player } from '../../../src/sim/traits';
import { ENEMY_STATS, SHEARING, WEAPONS } from '../../../src/sim/tuning';
import {
  actions,
  equipWeapon,
  invulnerable,
  must,
  ofType,
  placePlayer,
  player,
  refSim,
  run,
  spawn,
} from './helpers';

type Sim = ReturnType<typeof refSim>;

function arena(weapon: Parameters<typeof equipWeapon>[1]): Sim {
  const sim = refSim();
  equipWeapon(sim, weapon);
  placePlayer(sim, 12, 12);
  invulnerable(sim);
  sim.p.stats.critPct = -1000;
  return sim;
}

/** Awake but unable to act, so it stays in reach. */
function target(sim: Sim, kind: EnemyKind, z: number): Entity {
  const e = spawn(sim, kind, 12, z);
  e.set(Health, { hp: 1e6, max: 1e6 });
  e.set(Enemy, { ...must(e.get(Enemy)), state: 'frozen' });
  return e;
}

const amounts = (log: ReturnType<typeof run>, e: Entity) =>
  ofType(log, 'hit').flatMap((h) => (h.ev.target === (e as number) ? [h.ev.amount] : []));

/** Damage of the same attack on a target without armour and on one with it. */
function pair(kind: EnemyKind, attack: (sim: Sim, kind: EnemyKind) => number[]) {
  const make = (k: EnemyKind) => attack(arena('halberd'), k);
  return { bare: make('standin'), armoured: make(kind) };
}

describe('Armour counts once per attack', () => {
  test('Pellet: an enforcer takes off its armour times 0.35', () => {
    const sim = arena('shotgun');
    sim.p.stats.damage = 14;
    const { share } = must(WEAPONS.shotgun.projectile);
    const e = target(sim, 'enforcer', 13.4);
    const hits = amounts(run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 12), e);
    expect(hits.length).toBeGreaterThan(0);
    for (const h of hits) expect(h).toBeCloseTo((14 - ENEMY_STATS.enforcer.armor) * share, 5);
  });

  test('Pellet: a boss of the same level loses 2.8 to a pellet of 4.9, and a full hit still loses all 6', () => {
    const sim = arena('shotgun');
    // Hit before the first step, which scales the boss to the level of its zone.
    const boss = target(sim, 'understudy', 13.4);
    const hit = (raw: number, armorShare?: number) =>
      damageEnemy(sim, boss, raw, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0, armorShare });
    expect(hit(4.9, 0.35)).toBe(2.8);
    expect(hit(14)).toBe(8);
  });

  test('Chromatic Shearing: three parts of 0.4 take off 0.4 of the armour each', () => {
    const { bare, armoured } = pair('enforcer', (sim, kind) => {
      sim.p.effects.add('chromatic_shearing');
      const e = target(sim, kind, 13.6);
      run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 1);
      return amounts(run(sim, actions(), 35), e);
    });
    expect(bare).toHaveLength(SHEARING.hits);
    expect(armoured).toHaveLength(SHEARING.hits);
    armoured.forEach((a, i) => {
      expect(must(bare[i]) - a).toBeCloseTo(ENEMY_STATS.enforcer.armor * SHEARING.share, 1);
    });
  });

  test('Cryo Vent: every tick takes off the armour times its damage share', () => {
    const { bare, armoured } = pair('enforcer', (sim, kind) => {
      const slot = getSkillLoadout(sim).slots[0];
      slot.skillId = 'cryo_vent';
      slot.charges = slot.maxCharges = 1;
      player(sim).set(Player, { ...must(player(sim).get(Player)), energy: 100 });
      sim.p.stats.damage = 40;
      const e = target(sim, kind, 13.6);
      const aim = { aimX: 12, aimZ: 20 };
      run(sim, actions({ skill1: true, ...aim }), 1);
      return amounts(run(sim, actions(aim), 60), e).slice(0, 1);
    });
    const lost = ENEMY_STATS.enforcer.armor * SKILL_DEFS.cryo_vent.damageMult;
    expect(must(bare[0]) - must(armoured[0])).toBeCloseTo(lost, 1);
  });

  test('A rifle round is one hit: it takes off the full armour, not 2.2 times of it', () => {
    const shot = (kind: EnemyKind) => {
      const sim = arena('rifle');
      const e = target(sim, kind, 14);
      return must(amounts(run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 16), e)[0]);
    };
    expect(shot('standin') - shot('enforcer')).toBeCloseTo(ENEMY_STATS.enforcer.armor, 1);
  });

  test('The floor of 1 stays for a part that is weaker than its share of the armour', () => {
    const sim = arena('shotgun');
    sim.p.stats.damage = 3;
    const e = target(sim, 'enforcer', 13.4);
    const hits = amounts(run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 12), e);
    expect(new Set(hits)).toEqual(new Set([1]));
  });
});
