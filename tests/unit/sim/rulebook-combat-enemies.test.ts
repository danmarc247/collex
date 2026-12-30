import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { createSim, destroySim } from '../../../src/sim/create';
import { generateItem, makeGem, scaledBaseStats } from '../../../src/sim/items';
import { isConditional } from '../../../src/sim/items/affixes';
import { BASE_BY_ID } from '../../../src/sim/items/bases';
import { rollDrops } from '../../../src/sim/items/drops';
import { calibratedStats, sheet } from '../../../src/sim/items/stats';
import { EXOTIC_WEIGHT, TIERS } from '../../../src/sim/items/tuning';
import type { Item, WeaponClass } from '../../../src/sim/items/types';
import { Tile } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import { circleFree } from '../../../src/sim/systems/collide';
import {
  damageEnemy,
  elitePromotionChance,
  enemyDamage,
  enemyMaxHp,
  hurtPlayer,
  levelMult,
  spawnEnemy,
  wakePack,
} from '../../../src/sim/systems/combat';
import { refreshStats, respawn, sceneLevel } from '../../../src/sim/systems/flow';
import { paintAt, paintCell } from '../../../src/sim/systems/paint';
import { streakAttackSpeedPct, weaponDamage, weaponLevelMult } from '../../../src/sim/systems/player';
import {
  DODGE,
  ENEMY,
  ENEMY_STATS,
  PAINT_RULES,
  PLAYER,
  STATIC_DEBT,
  UNARMED_DAMAGE_SHARE,
  WEAPONS,
} from '../../../src/sim/tuning';
import { Paint } from '../../../src/sim/world/events';
import { buildNav } from '../../../src/sim/world/nav';
import {
  Body,
  Decoy,
  Enemy,
  Health,
  Player,
  Position,
  Projectile,
  PropEntity,
  Run,
} from '../../../src/sim/world/traits';
import { addBagKit } from '../fixtures/bagKit';
import {
  actions,
  hpOf,
  inv,
  invulnerable,
  makeSim,
  must,
  ofType,
  placePlayer,
  player,
  playerRec,
  refSim,
  run,
  runState,
  spawn,
  tick,
} from './helpers';

const DEG = Math.PI / 180;

function customItem(partial: Partial<Item> & Pick<Item, 'id' | 'kind' | 'base' | 'name'>): Item {
  return {
    tier: 1,
    level: 1,
    weaponClass: null,
    stats: {},
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 10,
    ...partial,
  };
}

function equipCustomWeapon(
  sim: ReturnType<typeof refSim>,
  weaponClass: WeaponClass,
  stats: Item['stats'],
  extra: Partial<Item> = {},
): Item {
  const item = customItem({
    id: 0, // assigned below from inv(sim).nextId++
    kind: 'weapon',
    base: `test_${weaponClass}`,
    name: `Test ${weaponClass}`,
    weaponClass,
    stats,
    ...extra,
  });
  item.id = inv(sim).nextId++;
  inv(sim).equipped.weapon = item;
  refreshStats(sim);
  return item;
}

function clearArmor(sim: ReturnType<typeof refSim>): void {
  for (const slot of ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const) {
    inv(sim).equipped[slot] = null;
  }
  refreshStats(sim);
}

describe('Section 3: Attack phases, attack speed, and combo chains', () => {
  test('class timings, arcs, ranges, and multipliers match the tuning table', () => {
    expect(WEAPONS.halberd.windup).toEqual([12, 12, 14]);
    expect(WEAPONS.halberd.active).toEqual([4, 4, 6]);
    expect(WEAPONS.halberd.recover).toEqual([14, 14, 18]);
    expect(WEAPONS.halberd.arc.map((a) => Math.round(a / DEG))).toEqual([150, 150, 360]);
    expect(WEAPONS.halberd.range).toEqual([3.0, 3.0, 3.2]);
    expect(WEAPONS.halberd.mult).toEqual([1, 1.1, 1.5]);

    expect(WEAPONS.baton.windup).toEqual([5, 5, 6]);
    expect(WEAPONS.baton.active).toEqual([3, 3, 3]);
    expect(WEAPONS.baton.recover).toEqual([6, 6, 9]);
    expect(WEAPONS.baton.arc.map((a) => Math.round(a / DEG))).toEqual([100, 100, 120]);
    expect(WEAPONS.baton.range).toEqual([1.9, 1.9, 2.0]);
    expect(WEAPONS.baton.mult).toEqual([1, 1, 1.3]);

    expect(WEAPONS.shotgun.windup).toEqual([4, 4, 4]);
    expect(WEAPONS.shotgun.active).toEqual([1, 1, 1]);
    expect(WEAPONS.shotgun.recover).toEqual([26, 26, 26]);
    expect(WEAPONS.shotgun.arc.map((a) => Math.round(a / DEG))).toEqual([34, 34, 34]);
    expect(WEAPONS.shotgun.range).toEqual([8, 8, 8]);
    expect(WEAPONS.shotgun.mult).toEqual([1, 1, 1]);

    expect(WEAPONS.rifle.windup).toEqual([8, 8, 8]);
    expect(WEAPONS.rifle.active).toEqual([1, 1, 1]);
    expect(WEAPONS.rifle.recover).toEqual([18, 18, 18]);
    expect(WEAPONS.rifle.range).toEqual([30, 30, 30]);
    expect(WEAPONS.rifle.mult).toEqual([1, 1, 1]);
  });

  test('starter weapon timings and attack speed affix scaling', () => {
    const checkPhases = (
      baseId: string,
      weaponClass: WeaponClass,
      extraAffixSpeed = 0,
    ): [number, number, number] => {
      const sim = refSim();
      const base = must(BASE_BY_ID.get(baseId));
      equipCustomWeapon(sim, weaponClass, base.stats, {
        affixes:
          extraAffixSpeed !== 0
            ? [{ id: 'attack_speed', stat: 'attackSpeedPct', value: extraAffixSpeed, paradox: false }]
            : [],
      });
      step(sim, actions({ attack: true, aimX: 12, aimZ: 20 }));
      return [sim.p.windup, sim.p.active, sim.p.recover];
    };

    expect(checkPhases('rebar_halberd', 'halberd')).toEqual([16, 5, 19]);
    expect(checkPhases('rebar_halberd', 'halberd', 10)).toEqual([14, 5, 16]);
    expect(checkPhases('shock_baton', 'baton')).toEqual([4, 3, 5]);
    expect(checkPhases('pneumatic_shotgun', 'shotgun')).toEqual([4, 1, 26]);
    expect(checkPhases('telephoto_rifle', 'rifle')).toEqual([12, 2, 28]);

    // Starter attack 3 timings for halberd (51 steps) and baton (16 steps).
    const simH = refSim();
    inv(simH).equipped.weapon = generateItem(simH.rng.loot, inv(simH), {
      tier: 1,
      level: 1,
      kind: 'weapon',
      weaponClass: 'halberd',
      base: 'rebar_halberd',
    });
    must(inv(simH).equipped.weapon).affixes = [];
    refreshStats(simH);
    run(simH, actions({ attack: true, aimX: 12, aimZ: 20 }), 82);
    expect(playerRec(simH).combo).toBe(2);
    expect([simH.p.windup, simH.p.active, simH.p.recover]).toEqual([19, 8, 24]);

    const simB = refSim();
    inv(simB).equipped.weapon = generateItem(simB.rng.loot, inv(simB), {
      tier: 1,
      level: 1,
      kind: 'weapon',
      weaponClass: 'baton',
      base: 'shock_baton',
    });
    must(inv(simB).equipped.weapon).affixes = [];
    refreshStats(simB);
    run(simB, actions({ attack: true, aimX: 12, aimZ: 20 }), 26);
    expect(playerRec(simB).combo).toBe(2);
    expect([simB.p.windup, simB.p.active, simB.p.recover]).toEqual([5, 3, 8]);
  });

  test('streak speeds attacks up by 3% per kill capped at 36%', () => {
    expect(streakAttackSpeedPct(0)).toBe(0);
    expect(streakAttackSpeedPct(4)).toBe(12);
    expect(streakAttackSpeedPct(12)).toBe(36);
    expect(streakAttackSpeedPct(20)).toBe(36);

    const sim = refSim();
    equipCustomWeapon(sim, 'baton', { damage: 9, attackSpeedPct: 0 });
    const r = runState(sim);
    r.streak = 4;
    sim.world.set(Run, r);
    step(sim, actions({ attack: true, aimX: 12, aimZ: 20 }));
    expect([sim.p.windup, sim.p.active, sim.p.recover]).toEqual([4, 3, 5]);
  });

  test('halberd and baton swing and completion step counts', () => {
    // Starter Rebar Hammer: swing 16 steps after press, ends 40 steps after press.
    const simH = refSim();
    equipCustomWeapon(simH, 'halberd', must(BASE_BY_ID.get('rebar_halberd')).stats);
    const logH = run(simH, actions({ attack: true, aimX: 12, aimZ: 20 }), 1);
    const pressTickH = tick(simH);
    logH.push(...run(simH, actions({ aimX: 12, aimZ: 20 }), 45));
    const swingsH = ofType(logH, 'swing');
    expect(swingsH).toHaveLength(1);
    expect(must(swingsH[0]).tick - pressTickH).toBe(16);
    expect(playerRec(simH).state).toBe('idle');

    // Verify exact end step (40 steps after press).
    const simH2 = refSim();
    equipCustomWeapon(simH2, 'halberd', must(BASE_BY_ID.get('rebar_halberd')).stats);
    step(simH2, actions({ attack: true, aimX: 12, aimZ: 20 }));
    run(simH2, actions(), 39);
    expect(playerRec(simH2).state).toBe('attack');
    step(simH2, actions());
    expect(playerRec(simH2).state).toBe('idle');

    // Starter Shock Baton: swing 4 steps after press, ends after 12 steps.
    const simB = refSim();
    equipCustomWeapon(simB, 'baton', must(BASE_BY_ID.get('shock_baton')).stats);
    const logB = run(simB, actions({ attack: true, aimX: 12, aimZ: 20 }), 1);
    const pressTickB = tick(simB);
    logB.push(...run(simB, actions(), 11));
    const swingsB = ofType(logB, 'swing');
    expect(swingsB).toHaveLength(1);
    expect(must(swingsB[0]).tick - pressTickB).toBe(4);
    expect(playerRec(simB).state).toBe('attack');
    step(simB, actions());
    expect(playerRec(simB).state).toBe('idle');
  });

  test('cannot start attack while dodging and aim direction is fixed at press', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', { damage: 24 });
    step(sim, actions({ dodge: true, moveX: 1 }));
    expect(playerRec(sim).state).toBe('dodge');
    const logDodge = run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), DODGE.steps - 2);
    expect(ofType(logDodge, 'swing')).toHaveLength(0);
    expect(playerRec(sim).state).toBe('dodge');

    // Aim direction fixed at press even when pointer moves 90 degrees during wind-up.
    const simAim = refSim();
    placePlayer(simAim, 12, 12);
    equipCustomWeapon(simAim, 'halberd', { damage: 24 });
    step(simAim, actions({ attack: true, aimX: 12, aimZ: 20 })); // angle 0 (+z)
    const logAim = run(simAim, actions({ aimX: 20, aimZ: 12 }), 15); // 90 deg (+x)
    const swings = ofType(logAim, 'swing');
    expect(swings).toHaveLength(1);
    expect(must(swings[0]).ev.angle).toBeCloseTo(0, 5);
  });

  test('holding attack chains three swings at steps 16, 56, 99 with arcs 150, 150, 360', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', must(BASE_BY_ID.get('rebar_halberd')).stats);
    const log = run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 130);
    const swings = ofType(log, 'swing');
    expect(swings).toHaveLength(3);
    expect(swings.map((s) => s.tick - 1)).toEqual([16, 56, 99]);
    expect(swings.map((s) => Math.round(s.ev.arc / DEG))).toEqual([150, 150, 360]);
  });

  test('combo window keeps chain at 15 steps and breaks at 25 steps', () => {
    const testDelay = (gapSteps: number) => {
      const sim = refSim();
      equipCustomWeapon(sim, 'halberd', must(BASE_BY_ID.get('rebar_halberd')).stats);
      step(sim, actions({ attack: true, aimX: 12, aimZ: 20 }));
      run(sim, actions(), 40); // attack 1 ends on step 41
      expect(playerRec(sim).state).toBe('idle');
      run(sim, actions(), gapSteps - 1);
      step(sim, actions({ attack: true, aimX: 12, aimZ: 20 }));
      return playerRec(sim).combo;
    };

    expect(testDelay(15)).toBe(1);
    expect(testDelay(25)).toBe(0);
  });

  test('halberd finisher multiplier deals 24.0, 26.4, 36.0 across the three swings', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', { damage: 24 });
    sim.p.stats.critPct = -1000;
    invulnerable(sim);
    const target = spawn(sim, 'standin', 12, 13.5, { level: 50 }); // high HP so it survives all 3 hits
    const log = run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 100);
    const hits = ofType(log, 'hit').filter((h) => h.ev.target === (target as number));
    expect(hits).toHaveLength(3);
    expect(hits.map((h) => h.ev.amount)).toEqual([24.0, 26.4, 36.0]);
  });
});

describe('Section 3: Rebar-Hammer cleaves and paints', () => {
  test('halberd hit test geometry (distance + subtended radius angle) and 360 finisher', () => {
    const checkHit = (x: number, z: number, comboIdx: 0 | 2) => {
      const sim = refSim();
      placePlayer(sim, 12, 12);
      equipCustomWeapon(sim, 'halberd', { damage: 24 });
      sim.p.stats.critPct = -1000;
      invulnerable(sim);
      if (comboIdx === 2) {
        // Complete two empty attacks to reach combo 2 (third attack).
        step(sim, actions({ attack: true, aimX: 12, aimZ: 20 }));
        run(sim, actions(), 35);
        step(sim, actions({ attack: true, aimX: 12, aimZ: 20 }));
        run(sim, actions(), 35);
      }
      const target = spawn(sim, 'standin', x, z);
      // Freeze target so it stays at the exact tested coordinates during the 12-step wind-up.
      target.set(Enemy, { ...must(target.get(Enemy)), state: 'frozen', awake: true });
      const log = run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 20);
      return ofType(log, 'hit').some((h) => h.ev.target === (target as number));
    };

    // Dead ahead (+z): range 3.0 + radius 0.4 = 3.4 m.
    expect(checkHit(12, 12 + 3.3, 0)).toBe(true);
    expect(checkHit(12, 12 + 3.5, 0)).toBe(false);
    // 2.0 m at 80 deg off (+z) -> half-arc 75 deg + asin(0.4/2.0)=11.5 deg = 86.5 deg -> hit.
    expect(checkHit(12 + Math.sin(80 * DEG) * 2.0, 12 + Math.cos(80 * DEG) * 2.0, 0)).toBe(true);
    // 2.0 m at 100 deg off -> missed by attack 1, hit by attack 3 (360 deg).
    expect(checkHit(12 + Math.sin(100 * DEG) * 2.0, 12 + Math.cos(100 * DEG) * 2.0, 0)).toBe(false);
    expect(checkHit(12 + Math.sin(100 * DEG) * 2.0, 12 + Math.cos(100 * DEG) * 2.0, 2)).toBe(true);
  });

  test('halberd push scales by stagger resistance and elite factor', () => {
    const sim = refSim();
    const normal = spawn(sim, 'enforcer', 12, 14, { elite: false });
    const elite = spawn(sim, 'enforcer', 14, 14, { elite: true });
    damageEnemy(sim, normal, 10, { dirX: 0, dirZ: 1, knockback: WEAPONS.halberd.knockback, stagger: 0 });
    damageEnemy(sim, elite, 10, { dirX: 0, dirZ: 1, knockback: WEAPONS.halberd.knockback, stagger: 0 });

    const dzNormal = must(normal.get(Position)).z - 14;
    const dzElite = must(elite.get(Position)).z - 14;
    expect(dzNormal).toBeCloseTo(1.1 / Math.sqrt(3), 4);
    expect(dzNormal).toBeCloseTo(0.635, 2);
    expect(dzElite).toBeCloseTo(1.1 / Math.sqrt(3) / 1.3, 4);
    expect(dzElite).toBeCloseTo(0.488, 2);
  });

  test('halberd cleaves group, third attack hits all 4 sides, streak needs hit and paints cyan/crimson/ochre', () => {
    // Miss paints no streak.
    const simMiss = refSim();
    equipCustomWeapon(simMiss, 'halberd', { damage: 24 });
    const logMiss = run(simMiss, actions({ attack: true, aimX: 12, aimZ: 20 }), 20);
    expect(ofType(logMiss, 'splat')).toHaveLength(0);

    // Hit 3 stand-ins on combo 1, then hit through 3-swing chain -> cyan, crimson, ochre streaks.
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', { damage: 24 });
    sim.p.stats.critPct = -1000;
    invulnerable(sim);
    const e1 = spawn(sim, 'standin', 11.2, 14, { level: 50 });
    const e2 = spawn(sim, 'standin', 12, 14, { level: 50 });
    const e3 = spawn(sim, 'standin', 12.8, 14, { level: 50 });
    const log = run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 100);
    const hits = ofType(log, 'hit').filter((h) => !h.ev.player);
    expect(hits.filter((h) => h.tick === hits[0]?.tick)).toHaveLength(3);
    expect(new Set(hits.map((h) => h.ev.target))).toEqual(
      new Set([e1 as number, e2 as number, e3 as number]),
    );

    const streaks = ofType(log, 'splat').filter((s) => s.ev.streak > 0);
    expect(streaks.map((s) => s.ev.paint)).toEqual([Paint.CYAN, Paint.CRIMSON, Paint.OCHRE]);
    expect(streaks[0]?.ev.streak).toBeGreaterThan(0);

    // Third attack hits enemies on all 4 sides at 2 m.
    const sim4 = refSim();
    equipCustomWeapon(sim4, 'halberd', { damage: 24 });
    sim4.p.stats.critPct = -1000;
    invulnerable(sim4);
    // Do 2 empty swings to advance combo index to 2.
    step(sim4, actions({ attack: true, aimX: 12, aimZ: 20 }));
    run(sim4, actions(), 35);
    step(sim4, actions({ attack: true, aimX: 12, aimZ: 20 }));
    run(sim4, actions(), 35);
    const fourSides = [
      spawn(sim4, 'standin', 14, 12),
      spawn(sim4, 'standin', 10, 12),
      spawn(sim4, 'standin', 12, 14),
      spawn(sim4, 'standin', 12, 10),
    ];
    const log4 = run(sim4, actions({ attack: true, aimX: 12, aimZ: 20 }), 20);
    const hitIds = new Set(ofType(log4, 'hit').map((h) => h.ev.target));
    for (const e of fourSides) expect(hitIds.has(e as number)).toBe(true);
  });

  test('halberd breaks crate prop in arc and emits propBreak', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', { damage: 24 });
    // Reference arena has crates at (6, 7) and (7, 7). Place player at (6, 9) aiming at (6, 7).
    placePlayer(sim, 6, 9);
    const beforeProps = sim.world.query(PropEntity).length;
    const log = run(sim, actions({ attack: true, aimX: 6, aimZ: 7 }), 20);
    const breaks = ofType(log, 'propBreak');
    expect(breaks.length).toBeGreaterThanOrEqual(1);
    expect(breaks[0]?.ev.kind).toContain('crate');
    expect(sim.world.query(PropEntity).length).toBeLessThan(beforeProps);
  });
});

describe('Section 3: Shock-Baton Static Charge and Prop-Tool', () => {
  test('3 enemies per swing builds 36, 72, 108 and detonates on swing 3', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    equipCustomWeapon(sim, 'baton', { damage: 9 });
    sim.p.stats.critPct = -1000;
    invulnerable(sim);
    spawn(sim, 'understudy', 11.4, 13.4, { awake: false });
    spawn(sim, 'understudy', 12.0, 13.5, { awake: false });
    spawn(sim, 'understudy', 12.6, 13.4, { awake: false });

    // Swing 1 (14 steps per baton swing at 0% speed: 5 + 3 + 6).
    run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 14);
    expect(playerRec(sim).staticDebt).toBe(36);
    // Swing 2.
    run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 14);
    expect(playerRec(sim).staticDebt).toBe(72);
    // Swing 3 -> reaches 108 -> detonates and resets to 0.
    const log3 = run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 14);
    const statics = ofType(log3, 'static');
    expect(statics).toHaveLength(1);
    expect(statics[0]?.ev.radius).toBe(STATIC_DEBT.radius);
    expect(playerRec(sim).staticDebt).toBe(0);
  });

  test('ninth single-target hit detonates Static Charge, deals 27.0 on armor 0, and staggers a lesser enemy for 12 steps', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    equipCustomWeapon(sim, 'baton', { damage: 9 });
    sim.p.stats.critPct = -1000;
    invulnerable(sim);
    const boss = spawn(sim, 'understudy', 12, 13.0, { awake: false });
    // Stand-in within 3.5 m detonation radius, behind player so baton swing doesn't hit it.
    const bystander = spawn(sim, 'standin', 12, 9.5, { level: 50, awake: true });

    // 8 single-target hits -> 96 debt, no detonation yet (hits at steps 6, 20, 35 | 52, 66, 81 | 98, 112).
    const log8 = run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 113);
    expect(ofType(log8, 'static')).toHaveLength(0);
    expect(playerRec(sim).staticDebt).toBe(96);

    // Run step-by-step until the 9th hit triggers detonation so we observe stagger on its exact tick.
    const log9: ReturnType<typeof run> = [];
    for (let i = 0; i < 20; i++) {
      log9.push(...run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 1));
      if (sim.events.some((ev) => ev.type === 'static')) break;
    }
    const statics = ofType(log9, 'static');
    expect(statics).toHaveLength(1);
    expect(statics[0]?.ev.radius).toBe(3.5);
    expect(playerRec(sim).staticDebt).toBe(0);

    const bystanderHits = ofType(log9, 'hit').filter((h) => h.ev.target === (bystander as number));
    // The ninth hit is also a finisher on a shocked enemy: its arc comes first, with half its damage.
    const ninth = must(ofType(log9, 'hit').find((h) => h.ev.target === (boss as number)));
    expect(bystanderHits).toHaveLength(2);
    expect(Math.abs(must(bystanderHits[0]).ev.amount - ninth.ev.amount / 2)).toBeLessThanOrEqual(0.1);
    expect(bystanderHits[1]?.ev.amount).toBe(27.0);
    expect(must(bystander.get(Enemy)).state).toBe('stagger');
    expect(must(boss.get(Enemy)).state).not.toBe('stagger'); // understudy has staggerResist 8 -> 100/8 = 12.5 stagger

    // The flinch lasts 12 enemyStep ticks (step 1 on the detonation tick, step 12 -> chase at stagStart + 11).
    const stagStart = must(statics[0]).tick;
    let unStaggeredAt = -1;
    for (let i = 0; i < 60; i++) {
      step(sim, actions());
      if (must(bystander.get(Enemy)).state !== 'stagger') {
        unStaggeredAt = tick(sim);
        break;
      }
    }
    expect(unStaggeredAt - stagStart).toBe(11);
  });

  test('respawn clears Static Charge to 0', () => {
    const sim = refSim();
    const pe = player(sim);
    const P = playerRec(sim);
    P.staticDebt = 60;
    pe.set(Player, P);
    clearArmor(sim);
    hurtPlayer(sim, 999, 10, 12, 0, null);
    expect(runState(sim).flow).toBe('dead');
    expect(respawn(sim)).toBe(true);
    expect(playerRec(sim).staticDebt).toBe(0);
  });

  test('Prop-Tool uses baton timings/arc/range, is absent from plain T1 drops, ~11% at T5, and Floodlight adds 30% splatter', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'proptool', must(BASE_BY_ID.get('leaky_floodlight')).stats);
    const log = run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 10);
    const swing = must(ofType(log, 'swing')[0]);
    expect(swing.tick).toBe(6); // windup 5 -> strike on 5 steps after press (tick 1 + 5 = 6)
    expect(Math.round(swing.ev.arc / DEG)).toBe(100);
    expect(swing.ev.range).toBe(1.9);

    // 1000 tier 1 weapons without allowExotic -> 0 proptools.
    const rng1 = createRng(101);
    const dummyInv = inv(sim);
    let t1Exotics = 0;
    for (let i = 0; i < 1000; i++) {
      const it = generateItem(rng1, dummyInv, { tier: 1, level: 1, kind: 'weapon' });
      if (it.weaponClass === 'proptool') t1Exotics++;
    }
    expect(t1Exotics).toBe(0);

    // 10000 tier 5 weapons -> ~0.5 / 4.5 (11.1%) proptools.
    const rng5 = createRng(202);
    let t5Exotics = 0;
    const N = 10000;
    for (let i = 0; i < N; i++) {
      const it = generateItem(rng5, dummyInv, { tier: 5, level: 1, kind: 'weapon' });
      if (it.weaponClass === 'proptool') t5Exotics++;
    }
    const share = t5Exotics / N;
    const expectedShare = EXOTIC_WEIGHT / (4 + EXOTIC_WEIGHT);
    expect(share).toBeGreaterThan(expectedShare - 0.02);
    expect(share).toBeLessThan(expectedShare + 0.02);

    // Floodlight (+30% splatter) scales kill blob radius by 1.3x.
    const killRadiusWithSplatter = (splatterPct: number) => {
      const s = refSim(77);
      equipCustomWeapon(s, 'proptool', { damage: 20, splatterPct });
      const e = spawn(s, 'standin', 12, 13.5);
      damageEnemy(s, e, 999, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
      const splat = must(s.events.find((ev) => ev.type === 'splat'));
      return splat.radius;
    };
    const baseR = killRadiusWithSplatter(0);
    const boostedR = killRadiusWithSplatter(30);
    expect(boostedR).toBeCloseTo(baseR * 1.3, 5);
    expect(PAINT_RULES.killRadiusMin).toBe(1.5);
  });
});

describe('Section 3: Pneumatic Shotgun and Scoped Rifle', () => {
  test('shotgun fires 9 pellets in 34 deg cone and deals 4.9 / 3.5 point-blank per pellet', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'shotgun', must(BASE_BY_ID.get('pneumatic_shotgun')).stats);
    const log = run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 5);
    expect(ofType(log, 'shot')).toHaveLength(1);
    const pellets = sim.world.query(Projectile, Position);
    expect(pellets).toHaveLength(9);

    // Point-blank vs stand-in (armor 0 -> 4.9) and enforcer (armor 4 * 0.35 -> 3.5) in a 1-hex cul-de-sac so all 9 pellets hit.
    const testPointBlank = (kind: 'standin' | 'enforcer') => {
      const s = refSim();
      const w = s.level.w;
      for (const [col, row] of [
        [10, 14],
        [12, 14],
        [11, 15],
        [12, 15],
      ] as const) {
        s.level.tiles[row * w + col] = Tile.WALL;
      }
      s.nav = buildNav(s.level);
      placePlayer(s, 12.35, 12.3);
      equipCustomWeapon(s, 'shotgun', { damage: 14 });
      s.p.stats.critPct = -1000;
      invulnerable(s);
      const target = spawn(s, kind, 12.35, 13.48, { level: 50 });
      const l = run(s, actions({ attack: true, aimX: 12.35, aimZ: 20 }), 10);
      return ofType(l, 'hit').filter((h) => h.ev.target === (target as number));
    };

    const standinHits = testPointBlank('standin');
    expect(standinHits).toHaveLength(9);
    for (const h of standinHits) expect(h.ev.amount).toBe(4.9);
    expect(standinHits.reduce((a, b) => a + b.ev.amount, 0)).toBeCloseTo(44.1, 5);

    const enforcerHits = testPointBlank('enforcer');
    expect(enforcerHits).toHaveLength(9);
    for (const h of enforcerHits) expect(h.ev.amount).toBe(3.5);
    expect(enforcerHits.reduce((a, b) => a + b.ev.amount, 0)).toBeCloseTo(31.5, 5);
  });

  test('shotgun short range misses at 9.5 m and knockback stops at wall without overlap', () => {
    const simRange = refSim();
    equipCustomWeapon(simRange, 'shotgun', { damage: 14 });
    placePlayer(simRange, 4, 12);
    const farTarget = spawn(simRange, 'standin', 13.5, 12); // 9.5 m away
    const logFar = run(simRange, actions({ attack: true, aimX: 15, aimZ: 12 }), 30);
    expect(ofType(logFar, 'hit').filter((h) => h.ev.target === (farTarget as number))).toHaveLength(0);

    // Stand-in in front of the east wall (hex col 23 wall sits around x ~ 25.2).
    const simWall = refSim();
    equipCustomWeapon(simWall, 'shotgun', { damage: 1 });
    simWall.p.stats.critPct = -1000;
    placePlayer(simWall, 22, 12);
    const nearWall = spawn(simWall, 'standin', 23.6, 12, { level: 50 });
    run(simWall, actions({ attack: true, aimX: 25, aimZ: 12 }), 15);
    const endPos = must(nearWall.get(Position));
    const r = must(nearWall.get(Body)).radius;
    expect(endPos.x).toBeGreaterThan(23.6);
    expect(circleFree(simWall.nav, endPos.x, endPos.z, r)).toBe(true);
  });

  test('shotgun pellets roll crit independently (~5% per pellet across 1000 shots)', () => {
    let totalCrits = 0;
    let totalHits = 0;
    // Run 1000 shots against a stationary target at close range so all 9 pellets hit every shot.
    const sim = refSim(99);
    placePlayer(sim, 12, 12);
    equipCustomWeapon(sim, 'shotgun', { damage: 1 });
    sim.p.stats.critPct = 5 - PLAYER.baseCritPct; // exact 5% crit chance
    invulnerable(sim);
    const target = spawn(sim, 'understudy', 12, 13.5, { level: 99, awake: false });
    for (let s = 0; s < 1000; s++) {
      // Keep target alive and stationary.
      target.set(Health, { hp: 100000, max: 100000 });
      target.set(Position, { x: 12, z: 13.5 });
      const log = run(sim, actions({ attack: true, aimX: 12, aimZ: 20 }), 31);
      for (const h of ofType(log, 'hit')) {
        if (h.ev.target === (target as number)) {
          totalHits++;
          if (h.ev.crit) totalCrits++;
        }
      }
    }
    expect(totalHits).toBe(9000);
    // Binomial(9000, 0.05): mean 450, sd ~20.7. 5-sigma window [346, 554].
    expect(totalCrits).toBeGreaterThan(346);
    expect(totalCrits).toBeLessThan(554);
  });

  test('rifle stillness ramp values, cap at 240, and moving reset', () => {
    const shootAtStill = (targetStillAtShot: number, moveBeforeShot = false) => {
      const sim = refSim();
      equipCustomWeapon(sim, 'rifle', { damage: 32 });
      sim.p.stats.critPct = -1000;
      placePlayer(sim, 3, 12);
      const target = spawn(sim, 'standin', 15, 12, { level: 99 }); // armor 0
      // Wind-up is 8 steps and the 9th (firing) step counts as still too, so +9 steps accrue
      // (rulebook damage-model "Example E": the shot after 120 still steps reads 120).
      if (targetStillAtShot === 0) {
        // Keep moving during wind-up so stillSteps stays 0 when the round spawns.
        const logMove = run(sim, actions({ attack: true, moveZ: 1, aimX: 15, aimZ: 12 }), 9);
        logMove.push(...run(sim, actions({ aimX: 15, aimZ: 12 }), 11));
        return must(ofType(logMove, 'hit').find((h) => h.ev.target === (target as number))).ev.amount;
      }
      const priorSteps = Math.max(0, targetStillAtShot - 9);
      if (priorSteps > 0) run(sim, actions(), priorSteps);
      if (moveBeforeShot) {
        // Move for 1 step to reset stillSteps, then walk during windup so stillSteps stays 0.
        step(sim, actions({ moveZ: 1 }));
        expect(playerRec(sim).stillSteps).toBe(0);
        const logReset = run(sim, actions({ attack: true, moveZ: 1, aimX: 15, aimZ: 12 }), 9);
        logReset.push(...run(sim, actions({ aimX: 15, aimZ: 12 }), 11));
        return must(ofType(logReset, 'hit').find((h) => h.ev.target === (target as number))).ev.amount;
      }
      const log = run(sim, actions({ attack: true, aimX: 15, aimZ: 12 }), 20);
      return must(ofType(log, 'hit').find((h) => h.ev.target === (target as number))).ev.amount;
    };

    expect(shootAtStill(0)).toBe(32);
    expect(shootAtStill(60)).toBe(44);
    expect(shootAtStill(120)).toBe(56);
    expect(shootAtStill(180)).toBe(68);
    expect(shootAtStill(240)).toBe(80);
    expect(shootAtStill(600)).toBe(80);
    expect(shootAtStill(240, true)).toBe(32);
  });

  test('rifle pierces first two enemies and expires before 31 m', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'rifle', { damage: 32 });
    sim.p.stats.critPct = -1000;
    placePlayer(sim, 2, 12);
    const e1 = spawn(sim, 'standin', 8, 12, { level: 50 });
    const e2 = spawn(sim, 'standin', 12, 12, { level: 50 });
    const e3 = spawn(sim, 'standin', 16, 12, { level: 50 });
    const log = run(sim, actions({ attack: true, aimX: 18, aimZ: 12 }), 25);
    const hitTargets = new Set(ofType(log, 'hit').map((h) => h.ev.target));
    expect(hitTargets.has(e1 as number)).toBe(true);
    expect(hitTargets.has(e2 as number)).toBe(true);
    expect(hitTargets.has(e3 as number)).toBe(false);

    // 31 m range check on an expanded 40x10 corridor.
    const simLong = refSim();
    simLong.level.w = 40;
    simLong.level.h = 10;
    simLong.level.tiles = new Array<number>(40 * 10).fill(Tile.FLOOR);
    simLong.level.surface = new Array<number>(40 * 10).fill(0);
    for (let x = 0; x < 40; x++) {
      simLong.level.tiles[x] = Tile.WALL;
      simLong.level.tiles[9 * 40 + x] = Tile.WALL;
    }
    for (let z = 0; z < 10; z++) {
      simLong.level.tiles[z * 40] = Tile.WALL;
      simLong.level.tiles[z * 40 + 39] = Tile.WALL;
    }
    simLong.nav = buildNav(simLong.level);
    equipCustomWeapon(simLong, 'rifle', { damage: 32 });
    placePlayer(simLong, 2, 5);
    // Muzzle spawns at +0.5 m (x=2.5), ttl 30 at 60 m/s = 30 m travel -> expires at x=32.5.
    // Enemy at 31 m from muzzle (x=33.5) is missed.
    const farEnemy = spawn(simLong, 'standin', 33.5, 5, { level: 50 });
    const logLong = run(simLong, actions({ attack: true, aimX: 35, aimZ: 5 }), 45);
    expect(ofType(logLong, 'hit').some((h) => h.ev.target === (farEnemy as number))).toBe(false);
  });
});

describe('Section 3: Unarmed, weapon swap, lens gems, cue cores, and relics', () => {
  test('unarmed deals 3.5 (1.0 vs armor 6), equip swaps class and returns previous weapon', () => {
    const sim = refSim();
    inv(sim).equipped.weapon = null;
    refreshStats(sim);
    expect(weaponDamage(sim)).toBe(WEAPONS.baton.baseDamage * UNARMED_DAMAGE_SHARE);

    const standin = spawn(sim, 'standin', 12, 13.5);
    const boss = spawn(sim, 'understudy', 14, 14);
    expect(damageEnemy(sim, standin, weaponDamage(sim), { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(
      3.5,
    );
    expect(damageEnemy(sim, boss, weaponDamage(sim), { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(
      1.0,
    );

    // Swap halberd -> shotgun from bag.
    const simSwap = refSim();
    addBagKit(simSwap.rng.loot, inv(simSwap));
    const halberd = must(inv(simSwap).equipped.weapon);
    const shotgun = must(inv(simSwap).items.find((i) => i.weaponClass === 'shotgun'));
    expect(playerRec(simSwap).weaponClass).toBe('halberd');
    step(simSwap, actions({ commands: [{ type: 'equip', itemId: shotgun.id }] }));
    expect(playerRec(simSwap).weaponClass).toBe('shotgun');
    expect(inv(simSwap).items.some((i) => i.id === halberd.id)).toBe(true);

    // Invalid equip id changes nothing.
    step(simSwap, actions({ commands: [{ type: 'equip', itemId: 999999 }] }));
    expect(playerRec(simSwap).weaponClass).toBe('shotgun');
  });

  test('lens gems: Glare Lens, Triple Strike Lens, Speed Paint Lens, and Compliance Lens', () => {
    // Glare Lens: amber on crit kill, crimson on non-crit kill.
    const testSodium = (forceCrit: boolean) => {
      const s = refSim();
      const gem = makeGem(s.rng.loot, inv(s), 'lens', 1, 3, 'lens_sodium_overdrive');
      const rig = generateItem(s.rng.loot, inv(s), { tier: 5, level: 1, kind: 'chest' });
      rig.sockets = { lens: gem, cue: null };
      inv(s).equipped.chest = rig;
      refreshStats(s);
      s.p.stats.critPct = forceCrit ? 1000 : -1000;
      const e = spawn(s, 'standin', 12, 14);
      damageEnemy(s, e, 100, { crit: true, dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
      return must(s.events.find((ev) => ev.type === 'splat')).paint;
    };
    expect(testSodium(true)).toBe(Paint.AMBER);
    expect(testSodium(false)).toBe(Paint.CRIMSON);

    // Triple Strike Lens: three hits of 9.6 at ticks T, T+9, T+18; delayed hits cannot crit.
    const sShear = refSim();
    equipCustomWeapon(sShear, 'halberd', { damage: 24 });
    const shearGem = makeGem(sShear.rng.loot, inv(sShear), 'lens', 1, 3, 'lens_chromatic_shearing');
    const rigShear = generateItem(sShear.rng.loot, inv(sShear), { tier: 5, level: 1, kind: 'chest' });
    rigShear.sockets = { lens: shearGem, cue: null };
    inv(sShear).equipped.chest = rigShear;
    refreshStats(sShear);
    sShear.p.stats.critPct = 1000; // guarantee first hit crits while delayed hits must remain non-crit
    invulnerable(sShear);
    const eShear = spawn(sShear, 'standin', 12, 13.5, { level: 50 });
    const logShear = run(sShear, actions({ attack: true, aimX: 12, aimZ: 20 }), 1);
    logShear.push(...run(sShear, actions({ aimX: 12, aimZ: 20 }), 44));
    const shearHits = ofType(logShear, 'hit').filter((h) => h.ev.target === (eShear as number));
    expect(shearHits).toHaveLength(3);
    expect(shearHits.map((h) => h.tick - must(shearHits[0]).tick)).toEqual([0, 9, 18]);
    expect(shearHits[0]?.ev.crit).toBe(true);
    expect(shearHits[1]?.ev.crit).toBe(false);
    expect(shearHits[2]?.ev.crit).toBe(false);
    expect(shearHits[1]?.ev.amount).toBe(9.6);
    expect(shearHits[2]?.ev.amount).toBe(9.6);

    // Without crit on first hit, all three are 9.6.
    const sShearPlain = refSim();
    equipCustomWeapon(sShearPlain, 'halberd', { damage: 24 });
    const shearGem2 = makeGem(
      sShearPlain.rng.loot,
      inv(sShearPlain),
      'lens',
      1,
      3,
      'lens_chromatic_shearing',
    );
    const rigShear2 = generateItem(sShearPlain.rng.loot, inv(sShearPlain), {
      tier: 5,
      level: 1,
      kind: 'chest',
    });
    rigShear2.sockets = { lens: shearGem2, cue: null };
    inv(sShearPlain).equipped.chest = rigShear2;
    refreshStats(sShearPlain);
    sShearPlain.p.stats.critPct = -1000;
    invulnerable(sShearPlain);
    const eShearPlain = spawn(sShearPlain, 'standin', 12, 13.5, { level: 50 });
    const logPlain = run(sShearPlain, actions({ attack: true, aimX: 12, aimZ: 20 }), 1);
    logPlain.push(...run(sShearPlain, actions({ aimX: 12, aimZ: 20 }), 44));
    const plainHits = ofType(logPlain, 'hit').filter((h) => h.ev.target === (eShearPlain as number));
    expect(plainHits.map((h) => h.ev.amount)).toEqual([9.6, 9.6, 9.6]);

    // Speed Paint Lens beats Compliance Lens paint, while Bleach still raises Compliance 1.5x.
    const sBoth = refSim();
    const cyanGem = makeGem(sBoth.rng.loot, inv(sBoth), 'lens', 1, 3, 'lens_industrial_cyan');
    const bleachGem = makeGem(sBoth.rng.loot, inv(sBoth), 'lens', 1, 3, 'lens_monochrome_bleach');
    const rig1 = generateItem(sBoth.rng.loot, inv(sBoth), { tier: 5, level: 1, kind: 'chest' });
    const rig2 = generateItem(sBoth.rng.loot, inv(sBoth), { tier: 5, level: 1, kind: 'head' });
    rig1.sockets = { lens: cyanGem, cue: null };
    rig2.sockets = { lens: bleachGem, cue: null };
    inv(sBoth).equipped.chest = rig1;
    inv(sBoth).equipped.head = rig2;
    refreshStats(sBoth);
    const eKill = spawn(sBoth, 'standin', 12, 14);
    damageEnemy(sBoth, eKill, 999, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(must(sBoth.events.find((ev) => ev.type === 'splat')).paint).toBe(Paint.CYAN);
    // Streak 1 with Bleach -> (1 + 1/3) * 1.5 = 2.0.
    expect(runState(sBoth).compliance).toBeCloseTo(2.0, 5);
  });

  test('cue cores: Freeze Dodge Cue, Cardboard Pack Cue, and Void Tile Cue', () => {
    // Freeze Dodge Cue freezes standin for 108 steps, boss immune.
    const sMark = refSim();
    const markGem = makeGem(sMark.rng.loot, inv(sMark), 'cue', 1, 3, 'cue_missed_mark');
    const rigMark = generateItem(sMark.rng.loot, inv(sMark), { tier: 5, level: 1, kind: 'chest' });
    rigMark.sockets = { lens: null, cue: markGem };
    inv(sMark).equipped.chest = rigMark;
    refreshStats(sMark);
    const standin = spawn(sMark, 'standin', 12, 13.5, { awake: true });
    const boss = spawn(sMark, 'understudy', 14, 14, { awake: true });
    invulnerable(sMark);
    expect(hurtPlayer(sMark, 8, 12, 13.5, 0, standin)).toBe(false);
    expect(must(standin.get(Enemy)).state).toBe('frozen');
    expect(sMark.events.some((ev) => ev.type === 'bark' && ev.speaker === 'intercom')).toBe(true);
    expect(hurtPlayer(sMark, 30, 14, 14, 0, boss)).toBe(false);
    expect(must(boss.get(Enemy)).state).not.toBe('frozen');

    run(sMark, actions(), ENEMY.frozenSteps - 1);
    expect(must(standin.get(Enemy)).state).toBe('frozen');
    step(sMark, actions());
    expect(must(standin.get(Enemy)).state).toBe('chase');

    // Cardboard Pack Cue: 5 kills within 180 steps arms fragileNext; next waking pack is fragile and clears arming.
    const sCut = refSim();
    const cutGem = makeGem(sCut.rng.loot, inv(sCut), 'cue', 1, 3, 'cue_budget_cut');
    const rigCut = generateItem(sCut.rng.loot, inv(sCut), { tier: 5, level: 1, kind: 'chest' });
    rigCut.sockets = { lens: null, cue: cutGem };
    inv(sCut).equipped.chest = rigCut;
    refreshStats(sCut);

    for (let k = 0; k < 5; k++) {
      const f = spawn(sCut, 'standin', 12, 14, { pack: 200 + k });
      damageEnemy(sCut, f, 999, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
      run(sCut, actions(), 10);
    }
    expect(sCut.fragileNext).toBe(true);

    const pack1 = [
      spawn(sCut, 'enforcer', 21, 21, { pack: 50 }),
      spawn(sCut, 'enforcer', 21.5, 21, { pack: 50 }),
    ];
    wakePack(sCut, 50);
    for (const m of pack1) expect(must(m.get(Enemy)).fragile).toBe(true);
    expect(sCut.fragileNext).toBe(false);

    // 6th kill (1 more kill after arming) does not arm again; 5 more (10 total) arms a second time.
    const extra = spawn(sCut, 'standin', 12, 14, { pack: 210 });
    damageEnemy(sCut, extra, 999, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(sCut.fragileNext).toBe(false);
    for (let k = 0; k < 4; k++) {
      const f = spawn(sCut, 'standin', 12, 14, { pack: 220 + k });
      damageEnemy(sCut, f, 999, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    }
    expect(sCut.fragileNext).toBe(true);

    // Void Tile Cue: crit kill turns cell to Paint.VOID and later splats do not overwrite it.
    const sVoid = refSim();
    const voidGem = makeGem(sVoid.rng.loot, inv(sVoid), 'cue', 1, 3, 'cue_cut_to_black');
    const rigVoid = generateItem(sVoid.rng.loot, inv(sVoid), { tier: 5, level: 1, kind: 'chest' });
    rigVoid.sockets = { lens: null, cue: voidGem };
    inv(sVoid).equipped.chest = rigVoid;
    refreshStats(sVoid);
    sVoid.p.stats.critPct = 1000;
    const eVoid = spawn(sVoid, 'standin', 12.5, 14.5);
    damageEnemy(sVoid, eVoid, 999, { crit: true, dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(paintAt(sVoid, 12.5, 14.5)).toBe(Paint.VOID);
    paintCell(sVoid, 12.5, 14.5, Paint.CRIMSON);
    expect(paintAt(sVoid, 12.5, 14.5)).toBe(Paint.VOID);
  });

  test('Cardboard Decoy relic spawns decoys for 120 steps and draws aggro within 8 m only', () => {
    const sim = refSim();
    const relic = generateItem(sim.rng.loot, inv(sim), {
      tier: 4,
      level: 1,
      kind: 'boots',
      base: 'rubber_treads',
    });
    inv(sim).equipped.boots = relic;
    refreshStats(sim);
    expect(sim.p.effects.has('cardboard_decoy')).toBe(true);

    placePlayer(sim, 12, 12);
    step(sim, actions({ dodge: true, moveX: 1 })); // dodge at tick 1
    expect(sim.world.query(Decoy)).toHaveLength(1);
    const decoyPos = must(must(sim.world.query(Decoy)[0]).get(Position));

    // Enemy within decoy aggro range (< 3 m for direct seek vs 9 m out of aggro range).
    placePlayer(sim, 19, 12);
    const nearDecoy = spawn(sim, 'standin', decoyPos.x, decoyPos.z + 2.5, { awake: true });
    const farDecoy = spawn(sim, 'standin', decoyPos.x, decoyPos.z + 9, { awake: true });
    run(sim, actions(), 16);
    const nearAfter = must(nearDecoy.get(Position));
    const farAfter = must(farDecoy.get(Position));
    expect(Math.hypot(nearAfter.x - decoyPos.x, nearAfter.z - decoyPos.z)).toBeLessThan(2.5);
    expect(Math.hypot(farAfter.x - 19, farAfter.z - 12)).toBeLessThan(
      Math.hypot(decoyPos.x - 19, decoyPos.z + 9 - 12),
    );

    // Two dodges within 120 steps leave two decoys at the same time; first expires after 120 steps.
    run(sim, actions(), DODGE.cooldown + DODGE.steps);
    step(sim, actions({ dodge: true, moveX: -1 }));
    expect(sim.world.query(Decoy)).toHaveLength(2);

    // Advance until first decoy finishes its 120-step lifetime.
    while (tick(sim) < 122) step(sim, actions()); // rulebook weapons "Decoy lifetime": dropped at T, gone at T + 121
    expect(sim.world.query(Decoy)).toHaveLength(1);
  });
});

describe('Section 4: Item scaling, calibration, stat sheet, and damage pipeline', () => {
  test('item base stats scale with level and tier, clamp at level 30, and keep fixed stats unscaled', () => {
    const halberd = must(BASE_BY_ID.get('rebar_halberd'));
    const baton = must(BASE_BY_ID.get('shock_baton'));
    const coat = must(BASE_BY_ID.get('utility_coat'));

    expect(scaledBaseStats(halberd, 1, 1).damage).toBe(24);
    expect(scaledBaseStats(halberd, 5, 3).damage).toBe(54);

    // Worked table checks for tiers 1, 3, 5, 6.
    const checkTiers = (base: typeof halberd, level: number, key: 'damage' | 'retention') =>
      ([1, 3, 5, 6] as const).map((t) => scaledBaseStats(base, level, t)[key]);

    expect(checkTiers(halberd, 1, 'damage')).toEqual([24, 32, 45, 56]);
    expect(checkTiers(halberd, 5, 'damage')).toEqual([41, 54, 78, 97]);
    expect(checkTiers(halberd, 10, 'damage')).toEqual([63, 83, 118, 148]);
    expect(checkTiers(halberd, 20, 'damage')).toEqual([106, 140, 199, 249]);

    expect(checkTiers(baton, 5, 'damage')).toEqual([15, 20, 29, 36]);
    expect(checkTiers(baton, 20, 'damage')).toEqual([40, 53, 75, 93]);

    expect(checkTiers(coat, 1, 'retention')).toEqual([20, 26, 38, 47]);
    expect(checkTiers(coat, 10, 'retention')).toEqual([52, 69, 99, 123]);

    // Fixed stats do not scale.
    expect(scaledBaseStats(halberd, 50, 6).attackSpeedPct).toBe(-25);
    expect(scaledBaseStats(halberd, 50, 6).splatterPct).toBe(10);

    // Level clamped to 30.
    const sim = refSim();
    const clamped = generateItem(sim.rng.loot, inv(sim), {
      tier: 1,
      level: 150,
      kind: 'weapon',
      base: 'rebar_halberd',
    });
    expect(clamped.level).toBe(30);
    expect(clamped.stats.damage).toBe(scaledBaseStats(halberd, 30, 1).damage);
    expect(TIERS).toHaveLength(6);
  });

  test('calibration scales damage/armor/retention unrounded in sheet and caps at 15', () => {
    const item = customItem({
      id: 1,
      kind: 'weapon',
      base: 'rebar_halberd',
      name: 'Hammer',
      weaponClass: 'halberd',
      stats: { damage: 54 },
      calibration: 3,
    });
    expect(calibratedStats(item).damage).toBeCloseTo(63.72, 5);
    item.affixes.push({ id: 'flat_damage', stat: 'damage', value: 4, paradox: false });
    const sh = sheet({
      weapon: item,
      head: null,
      chest: null,
      gloves: null,
      boots: null,
      lanyard: null,
    });
    expect(sh.damage).toBeCloseTo(67.72, 5);

    const coat = customItem({
      id: 2,
      kind: 'chest',
      base: 'utility_coat',
      name: 'Work Coat',
      stats: { armor: 8, retention: 20 },
      calibration: 10,
    });
    expect(calibratedStats(coat).armor).toBeCloseTo(12.8, 5);
    expect(calibratedStats(coat).retention).toBeCloseTo(32.0, 5);

    // Calibrate command cap at 15 spends nothing.
    const sim = makeSim({ scene: 'hub' });
    const maxItem = customItem({
      id: inv(sim).nextId++,
      kind: 'weapon',
      base: 'rebar_halberd',
      name: 'Maxed',
      weaponClass: 'halberd',
      stats: { damage: 24 },
      calibration: 15,
    });
    inv(sim).equipped.weapon = maxItem;
    inv(sim).currencies.tape = 500;
    const pt = must(sim.level.stations.find((s) => s.kind === 'proptable'));
    placePlayer(sim, pt.x, pt.z);
    step(sim, actions({ commands: [{ type: 'calibrate', itemId: maxItem.id }] }));
    expect(maxItem.calibration).toBe(15);
    expect(inv(sim).currencies.tape).toBe(500);
  });

  test('stat sheet sums equipped gear, adds percentages before multiplying, and adjusts max HP', () => {
    const sh = sheet({
      weapon: customItem({
        id: 1,
        kind: 'weapon',
        base: 'rebar_halberd',
        name: 'Hammer',
        weaponClass: 'halberd',
        stats: { damage: 24, attackSpeedPct: -25, splatterPct: 10 },
      }),
      chest: customItem({
        id: 2,
        kind: 'chest',
        base: 'utility_coat',
        name: 'Coat',
        stats: { armor: 8, retention: 20 },
      }),
      head: customItem({
        id: 3,
        kind: 'head',
        base: 'plastic_visor',
        name: 'Visor',
        stats: { armor: 3, detection: 1 },
      }),
      boots: customItem({
        id: 4,
        kind: 'boots',
        base: 'rubber_treads',
        name: 'Treads',
        stats: { armor: 3, moveSpeedPct: 3 },
      }),
      gloves: null,
      lanyard: null,
    });
    expect(sh.damage).toBe(24);
    expect(sh.armor).toBe(14);
    expect(sh.retention).toBe(20);
    expect(sh.detection).toBe(1);
    expect(sh.moveSpeedPct).toBe(3);
    expect(sh.attackSpeedPct).toBe(-25);
    expect(sh.splatterPct).toBe(10);

    // Percentages add before multiplying (+10% and +5% on 30 = 34.5).
    const simPct = refSim();
    equipCustomWeapon(
      simPct,
      'halberd',
      { damage: 30 },
      {
        affixes: [
          { id: 'pct_damage', stat: 'damagePct', value: 10, paradox: false },
          { id: 'pct_damage_2', stat: 'damagePct', value: 5, paradox: false },
        ],
      },
    );
    expect(weaponDamage(simPct)).toBeCloseTo(34.5, 5);

    // Equipping retention raises max HP; unequipping lowers max HP and clamps current HP.
    const simHp = refSim();
    clearArmor(simHp);
    expect(must(player(simHp).get(Health)).max).toBe(100);
    inv(simHp).equipped.chest = customItem({
      id: 50,
      kind: 'chest',
      base: 'utility_coat',
      name: 'Coat',
      stats: { retention: 20 },
    });
    refreshStats(simHp);
    expect(must(player(simHp).get(Health)).max).toBe(120);
    player(simHp).set(Health, { hp: 120, max: 120 });
    inv(simHp).equipped.chest = null;
    refreshStats(simHp);
    expect(must(player(simHp).get(Health))).toEqual({ hp: 100, max: 100 });
  });

  test('damage pipeline stages, character level scaling, class base fallback, rounding, and floor', () => {
    // Character level 11 with sheet 24 -> 24 * 1.8 = 43.2.
    expect(weaponLevelMult(11)).toBeCloseTo(1.8, 5);
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', { damage: 24 });
    const r = runState(sim);
    r.level = 11;
    sim.world.set(Run, r);
    expect(weaponDamage(sim)).toBeCloseTo(43.2, 5);

    // Class base damage fallback when sheet damage is 0.
    for (const [wc, expected] of [
      ['halberd', 14],
      ['baton', 7],
      ['shotgun', 10],
      ['rifle', 16],
    ] as const) {
      const s = refSim();
      equipCustomWeapon(s, wc, { damage: 0 });
      expect(weaponDamage(s)).toBe(expected);
    }

    // Order of stages: ((40 * 1.1) * 1.5) * 1.5 - 4 = 95.0.
    const simStage = refSim();
    equipCustomWeapon(simStage, 'halberd', { damage: 40, damagePct: 10, critDamagePct: -25 });
    simStage.p.stats.critPct = 1000;
    const enforcer = spawn(simStage, 'enforcer', 12, 14, { level: 10 });
    const dealt = damageEnemy(simStage, enforcer, weaponDamage(simStage) * 1.5, {
      crit: true,
      dirX: 0,
      dirZ: 1,
      knockback: 0,
      stagger: 0,
    });
    expect(dealt).toBe(95.0);

    // Rounding to 1 decimal and floor of 1.0.
    const simRound = refSim();
    const s1 = spawn(simRound, 'standin', 12, 14);
    const s2 = spawn(simRound, 'standin', 13, 14);
    const s3 = spawn(simRound, 'enforcer', 14, 14);
    expect(damageEnemy(simRound, s1, 7.34, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(7.3);
    expect(damageEnemy(simRound, s2, 7.36, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(7.4);
    expect(damageEnemy(simRound, s3, 2.5, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(1.0);
  });

  test('critical hit probability (5-sigma), multipliers, rifle stillness gating, and determinism', () => {
    // 10000 rolls at base 12% crit chance.
    const simRolls = refSim(12345);
    const target = spawn(simRolls, 'standin', 12, 14, { level: 1 });
    let crits = 0;
    for (let i = 0; i < 10000; i++) {
      simRolls.events.length = 0;
      target.set(Health, { hp: 10000, max: 10000 });
      damageEnemy(simRolls, target, 10, { crit: true, dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
      if (must(simRolls.events.find((e) => e.type === 'hit')).crit) crits++;
    }
    // Binomial(10000, 0.12): mean 1200, sd ~32.5 -> 5 sigma [1037, 1363].
    expect(crits).toBeGreaterThan(1037);
    expect(crits).toBeLessThan(1363);

    // Multiplier table: 0 -> 1.75, 25 -> 2.00, 100 -> 2.75.
    const critHit = (critDamagePct: number) => {
      const s = refSim();
      equipCustomWeapon(s, 'halberd', { damage: 24, critDamagePct });
      s.p.stats.critPct = 1000;
      const t = spawn(s, 'standin', 12, 14, { level: 10 });
      return damageEnemy(s, t, 24, { crit: true, dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    };
    expect(critHit(0)).toBe(42.0);
    expect(critHit(25)).toBe(48.0);
    expect(critHit(100)).toBe(66.0);

    // Stillness crit bonus requires rifle + >= 240 stillSteps.
    expect(isConditional('crit_still')).toBe(true);
    const batonStill = refSim();
    equipCustomWeapon(batonStill, 'baton', { damage: 20, stillCritPct: 40 });
    batonStill.p.stats.critPct = 1000;
    run(batonStill, actions(), 300);
    const tb = spawn(batonStill, 'standin', 12, 14, { level: 10 });
    expect(damageEnemy(batonStill, tb, 20, { crit: true, dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(
      35.0,
    ); // 20 * 1.75

    const rifleStill = refSim();
    equipCustomWeapon(rifleStill, 'rifle', { damage: 20, stillCritPct: 40 });
    rifleStill.p.stats.critPct = 1000;
    run(rifleStill, actions(), 240);
    const tr = spawn(rifleStill, 'standin', 12, 14, { level: 10 });
    expect(damageEnemy(rifleStill, tr, 20, { crit: true, dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(
      43.0,
    ); // 20 * 2.15

    // Determinism across identical runs.
    const runCritSequence = (seed: number) => {
      const s = refSim(seed);
      equipCustomWeapon(s, 'baton', { damage: 5 });
      invulnerable(s);
      spawn(s, 'understudy', 12, 13.5, { awake: false });
      const log = run(s, actions({ attack: true, aimX: 12, aimZ: 20 }), 120);
      return ofType(log, 'hit').map((h) => h.ev.crit);
    };
    expect(runCritSequence(777)).toEqual(runCritSequence(777));
  });

  test('target defence: flat armor values, fragile bypass, and floor of 1.0', () => {
    expect(ENEMY_STATS.standin.armor).toBe(0);
    expect(ENEMY_STATS.runner.armor).toBe(0);
    expect(ENEMY_STATS.drone.armor).toBe(0);
    expect(ENEMY_STATS.heretic.armor).toBe(0);
    expect(ENEMY_STATS.enforcer.armor).toBe(4);
    expect(ENEMY_STATS.understudy.armor).toBe(6);

    const sim = refSim();
    const enf = spawn(sim, 'enforcer', 12, 14, { level: 5 });
    expect(damageEnemy(sim, enf, 36.0, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(32.0);

    const fragEnf = spawn(sim, 'enforcer', 14, 14, { level: 5 });
    fragEnf.set(Enemy, { ...must(fragEnf.get(Enemy)), fragile: true });
    expect(damageEnemy(sim, fragEnf, 24.0, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(39.6);
    // Remains fragile on second hit.
    expect(damageEnemy(sim, fragEnf, 24.0, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(39.6);

    const boss = spawn(sim, 'understudy', 16, 14);
    expect(damageEnemy(sim, boss, 4.9, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(1.0);
  });

  test('player damage taken, armor table, never-immune floor, iframes, and death', () => {
    const takeDmg = (armor: number, raw: number) => {
      const s = refSim();
      clearArmor(s);
      s.p.stats.armor = armor;
      const before = hpOf(player(s));
      hurtPlayer(s, raw, 10, 12, 0, null);
      return Math.round((before - hpOf(player(s))) * 10) / 10;
    };

    expect(takeDmg(0, 8.0)).toBe(8.0);
    expect(takeDmg(0, 11.2)).toBe(11.2);
    expect(takeDmg(0, 26.0)).toBe(26.0);
    expect(takeDmg(10, 8.0)).toBe(7.3);
    expect(takeDmg(10, 11.2)).toBe(10.2);
    expect(takeDmg(10, 26.0)).toBe(23.6);
    expect(takeDmg(40, 8.0)).toBe(5.7);
    expect(takeDmg(40, 11.2)).toBe(8.0);
    expect(takeDmg(40, 26.0)).toBe(18.6);
    expect(takeDmg(500, 8.0)).toBe(1.3);
    expect(takeDmg(5000, 1.0)).toBe(1.0);

    // Iframes negate during dodge step 5.
    const simDodge = refSim();
    clearArmor(simDodge);
    step(simDodge, actions({ dodge: true, moveX: 1 }));
    run(simDodge, actions(), 4);
    const hp0 = hpOf(player(simDodge));
    expect(hurtPlayer(simDodge, 26, 10, 12, 0, null)).toBe(false);
    expect(hpOf(player(simDodge))).toBe(hp0);
    expect(simDodge.events.some((e) => e.type === 'hit')).toBe(false);

    // Death at zero emits playerDeath and sets flow to dead.
    const simDead = refSim();
    clearArmor(simDead);
    player(simDead).set(Health, { hp: 12, max: 100 });
    expect(hurtPlayer(simDead, 12, 10, 12, 0, null)).toBe(true);
    expect(hpOf(player(simDead))).toBe(0);
    expect(runState(simDead).flow).toBe('dead');
    expect(simDead.events.some((e) => e.type === 'playerDeath')).toBe(true);
  });

  test('stagger buildup, 40-step duration, resistance values, and frozen immunity', () => {
    expect(ENEMY_STATS.standin.staggerResist).toBe(1);
    expect(ENEMY_STATS.runner.staggerResist).toBe(0.8);
    expect(ENEMY_STATS.drone.staggerResist).toBe(0.6);
    expect(ENEMY_STATS.heretic.staggerResist).toBe(1);
    expect(ENEMY_STATS.enforcer.staggerResist).toBe(3);
    expect(ENEMY_STATS.understudy.staggerResist).toBe(8);

    const sim = refSim();
    sim.p.stats.staggerPct = 25;
    const st = spawn(sim, 'standin', 12, 14, { level: 20, awake: true });
    for (let i = 0; i < 4; i++) {
      damageEnemy(sim, st, 2, { dirX: 0, dirZ: 1, knockback: 0, stagger: 18 });
      expect(must(st.get(Enemy)).stagger).toBeCloseTo(22.5 * (i + 1), 5);
      expect(must(st.get(Enemy)).state).toBe('chase');
    }
    damageEnemy(sim, st, 2, { dirX: 0, dirZ: 1, knockback: 0, stagger: 18 });
    expect(must(st.get(Enemy)).state).toBe('stagger');
    expect(must(st.get(Enemy)).stagger).toBe(0);

    // Enforcer needs 14 hits of 22.5 / 3 = 7.5 stagger each.
    const enf = spawn(sim, 'enforcer', 15, 14, { level: 20, awake: true });
    for (let i = 0; i < 13; i++) {
      damageEnemy(sim, enf, 5, { dirX: 0, dirZ: 1, knockback: 0, stagger: 18 });
      expect(must(enf.get(Enemy)).state).toBe('chase');
    }
    damageEnemy(sim, enf, 5, { dirX: 0, dirZ: 1, knockback: 0, stagger: 18 });
    expect(must(enf.get(Enemy)).state).toBe('stagger');

    // Frozen enemy builds no stagger.
    const frozen = spawn(sim, 'standin', 18, 14, { level: 20, awake: true });
    frozen.set(Enemy, { ...must(frozen.get(Enemy)), state: 'frozen', stagger: 10 });
    damageEnemy(sim, frozen, 2, { dirX: 0, dirZ: 1, knockback: 0, stagger: 100 });
    expect(must(frozen.get(Enemy)).stagger).toBe(10);
    expect(must(frozen.get(Enemy)).state).toBe('frozen');
  });

  test('leech heals 3%, caps at max HP, skips barrel/explosion/dead player', () => {
    const sim = refSim();
    sim.p.stats.leechPct = 3;
    player(sim).set(Health, { hp: 50, max: 100 });
    const target = spawn(sim, 'standin', 12, 14, { level: 50 });
    target.set(Health, { hp: 10000, max: 10000 });
    damageEnemy(sim, target, 113.5, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0, leech: true });
    expect(hpOf(player(sim))).toBeCloseTo(53.405, 3);

    // Cap at max HP.
    player(sim).set(Health, { hp: 99.5, max: 100 });
    damageEnemy(sim, target, 113.5, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0, leech: true });
    expect(hpOf(player(sim))).toBe(100);

    // Barrel explosion does not leech.
    const simBarrel = refSim();
    simBarrel.p.stats.leechPct = 3;
    player(simBarrel).set(Health, { hp: 50, max: 100 });
    placePlayer(simBarrel, 12, 12);
    spawn(simBarrel, 'standin', 17, 7, { level: 10 }); // next to barrel_red at (17, 7)
    simBarrel.pendingExplosions.push({ x: 17, z: 7 });
    step(simBarrel, actions());
    expect(hpOf(player(simBarrel))).toBe(50);

    // Dead player does not heal from leech.
    player(sim).set(Health, { hp: 0, max: 100 });
    damageEnemy(sim, target, 100, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0, leech: true });
    expect(hpOf(player(sim))).toBe(0);
  });

  test('kill shockwave splashes on crit/elite kills, skips plain kills, and never chains', () => {
    // Crit kill of 42.0 splashes 13.0 (round(42 * 0.32)) with radius 2.5 and does not chain.
    const sim = refSim();
    sim.p.stats.critPct = 1000;
    const victim = spawn(sim, 'standin', 12, 14);
    const nearby = spawn(sim, 'standin', 12, 16.0); // 2.0 m away, low hp so splash kills it too
    nearby.set(Health, { hp: 10, max: 22 });
    const third = spawn(sim, 'standin', 12, 18.0); // 2.0 m from nearby, 4.0 m from victim
    damageEnemy(sim, victim, 24, { crit: true, dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    const explosions = sim.events.filter((e) => e.type === 'explosion');
    expect(explosions).toHaveLength(1);
    expect(explosions[0]?.type === 'explosion' ? explosions[0].radius : 0).toBe(2.5);
    const splashHit = must(
      sim.events.find(
        (e): e is Extract<typeof e, { type: 'hit' }> => e.type === 'hit' && e.target === (nearby as number),
      ),
    );
    expect(splashHit.amount).toBe(13.0);
    // Splash killed `nearby`, must not trigger a second explosion onto `third`.
    expect(hpOf(third)).toBe(ENEMY_STATS.standin.hp);

    // Plain non-crit kill of non-elite emits no explosion.
    const simPlain = refSim();
    const plain = spawn(simPlain, 'standin', 12, 14);
    damageEnemy(simPlain, plain, 50, { crit: false, dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(simPlain.events.some((e) => e.type === 'explosion')).toBe(false);

    // Elite kill splashes radius 3.2 and 0.45 share.
    const simElite = refSim();
    const eliteVictim = spawn(simElite, 'standin', 12, 14, { elite: true });
    const farBystander = spawn(simElite, 'standin', 12, 17.0, { level: 5 }); // 3.0 m away
    damageEnemy(simElite, eliteVictim, 100, { crit: false, dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    const eliteExp = must(simElite.events.find((e) => e.type === 'explosion'));
    expect(eliteExp.radius).toBe(3.2);
    const eliteSplash = must(
      simElite.events.find(
        (e): e is Extract<typeof e, { type: 'hit' }> =>
          e.type === 'hit' && e.target === (farBystander as number),
      ),
    );
    expect(eliteSplash.amount).toBe(45.0);
  });

  test('worked damage examples A through J match exact spec numbers', () => {
    // Example A: starter halberd attack 1 (sheet 24, mult 1.0) on stand-in -> 24.0 / 42.0.
    const simA = refSim();
    equipCustomWeapon(simA, 'halberd', { damage: 24 });
    const stA1 = spawn(simA, 'standin', 12, 14, { level: 10 });
    const stA2 = spawn(simA, 'standin', 13, 14, { level: 10 });
    simA.p.stats.critPct = -1000;
    expect(
      damageEnemy(simA, stA1, weaponDamage(simA) * 1.0, {
        crit: true,
        dirX: 0,
        dirZ: 1,
        knockback: 0,
        stagger: 0,
      }),
    ).toBe(24.0);
    simA.p.stats.critPct = 1000;
    expect(
      damageEnemy(simA, stA2, weaponDamage(simA) * 1.0, {
        crit: true,
        dirX: 0,
        dirZ: 1,
        knockback: 0,
        stagger: 0,
      }),
    ).toBe(42.0);

    // Example B: halberd finisher (mult 1.5, pre 36.0) on enforcer (armor 4) -> 32.0 / 59.0.
    const simB = refSim();
    equipCustomWeapon(simB, 'halberd', { damage: 24 });
    const enfB1 = spawn(simB, 'enforcer', 12, 14);
    const enfB2 = spawn(simB, 'enforcer', 14, 14);
    simB.p.stats.critPct = -1000;
    expect(
      damageEnemy(simB, enfB1, weaponDamage(simB) * 1.5, {
        crit: true,
        dirX: 0,
        dirZ: 1,
        knockback: 0,
        stagger: 0,
      }),
    ).toBe(32.0);
    simB.p.stats.critPct = 1000;
    expect(
      damageEnemy(simB, enfB2, weaponDamage(simB) * 1.5, {
        crit: true,
        dirX: 0,
        dirZ: 1,
        knockback: 0,
        stagger: 0,
      }),
    ).toBe(59.0);

    // Example C: Contraband L5 T3 halberd (base 54, cal 3, +4 flat, +10% dmg, +20 crit dmg, atk 2 mult 1.1) -> 77.9 / 155.8.
    const simC = refSim();
    equipCustomWeapon(
      simC,
      'halberd',
      { damage: 54 },
      {
        tier: 3,
        level: 5,
        calibration: 3,
        affixes: [
          { id: 'flat_damage', stat: 'damage', value: 4, paradox: false },
          { id: 'pct_damage', stat: 'damagePct', value: 10, paradox: false },
          { id: 'crit_damage', stat: 'critDamagePct', value: 20, paradox: false },
        ],
      },
    );
    const preC = weaponDamage(simC) * WEAPONS.halberd.mult[1];
    expect(preC).toBeCloseTo(81.9412, 3);
    const enfC1 = spawn(simC, 'enforcer', 12, 14, { level: 3 });
    const enfC2 = spawn(simC, 'enforcer', 14, 14, { level: 3 });
    simC.p.stats.critPct = -1000;
    expect(damageEnemy(simC, enfC1, preC, { crit: true, dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(
      77.9,
    );
    simC.p.stats.critPct = 1000;
    expect(damageEnemy(simC, enfC2, preC, { crit: true, dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(
      155.8,
    );

    // Example D: shotgun pellets (sheet 14, share 0.35) -> 4.9 stand-in, 1.0 enforcer.
    const simD = refSim();
    equipCustomWeapon(simD, 'shotgun', { damage: 14 });
    const pelletRaw = weaponDamage(simD) * must(WEAPONS.shotgun.projectile).share;
    expect(
      damageEnemy(simD, spawn(simD, 'standin', 12, 14), pelletRaw, {
        dirX: 0,
        dirZ: 1,
        knockback: 0,
        stagger: 0,
      }),
    ).toBe(4.9);
    expect(
      damageEnemy(simD, spawn(simD, 'enforcer', 14, 14), pelletRaw, {
        dirX: 0,
        dirZ: 1,
        knockback: 0,
        stagger: 0,
      }),
    ).toBe(1.0);

    // Example E: rifle on foundry boss (sheet 32, share 0.55, armor 6) moving / 120 / 240 -> 11.6, 24.8, 38.
    const simE = refSim();
    const bossE = spawn(simE, 'understudy', 12, 14, { level: 3, elite: true });
    expect(damageEnemy(simE, bossE, 32 * 0.55 * 1.0, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(
      11.6,
    );
    expect(damageEnemy(simE, bossE, 32 * 0.55 * 1.75, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(
      24.8,
    );
    expect(damageEnemy(simE, bossE, 32 * 0.55 * 2.5, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(
      38,
    );

    // Example F: halberd atk 1 (24) on normal vs fragile enforcer -> 20.0 vs 39.6.
    const simF = refSim();
    const normF = spawn(simF, 'enforcer', 12, 14, { level: 3 });
    const fragF = spawn(simF, 'enforcer', 14, 14, { level: 3 });
    fragF.set(Enemy, { ...must(fragF.get(Enemy)), fragile: true });
    expect(damageEnemy(simF, normF, 24, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(20.0);
    expect(damageEnemy(simF, fragF, 24, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 })).toBe(39.6);

    // Example G: Triple Strike Lens (base 24 * 0.4 = 9.6) vs armor 0, 4, 6 -> 9.6, 5.6, 3.6 (totals 28.8, 16.8, 10.8).
    const simG = refSim();
    const g0 = spawn(simG, 'standin', 12, 14, { level: 10 });
    const g4 = spawn(simG, 'enforcer', 14, 14, { level: 10 });
    const g6 = spawn(simG, 'understudy', 16, 14, { level: 10 });
    expect(damageEnemy(simG, g0, 9.6, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 }) * 3).toBeCloseTo(
      28.8,
      5,
    );
    expect(damageEnemy(simG, g4, 9.6, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 }) * 3).toBeCloseTo(
      16.8,
      5,
    );
    expect(damageEnemy(simG, g6, 9.6, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 }) * 3).toBeCloseTo(
      10.8,
      5,
    );

    // Example H: Static Charge detonation (9 * 3 = 27) vs armor 0 and 4 -> 27.0 and 23.0.
    const simH = refSim();
    const h0 = spawn(simH, 'standin', 12, 14, { level: 10 });
    const h4 = spawn(simH, 'enforcer', 14, 14, { level: 10 });
    expect(
      damageEnemy(simH, h0, 9 * STATIC_DEBT.damageMult, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 }),
    ).toBe(27.0);
    expect(
      damageEnemy(simH, h4, 9 * STATIC_DEBT.damageMult, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 }),
    ).toBe(23.0);

    // Example I: unarmed (3.5) vs boss (armor 6) -> 1.0.
    const simI = refSim();
    expect(
      damageEnemy(simI, spawn(simI, 'understudy', 12, 14), 3.5, {
        dirX: 0,
        dirZ: 1,
        knockback: 0,
        stagger: 0,
      }),
    ).toBe(1.0);

    // Example J: elite foundry enforcer slam (raw 45.136) vs player armor 0, 8, 20, 40 -> 45.1, 41.8, 37.6, 32.2.
    const rawJ = enemyDamage('enforcer', 3, true);
    expect(rawJ).toBeCloseTo(45.136, 4);
    for (const [armor, expected] of [
      [0, 45.1],
      [8, 41.8],
      [20, 37.6],
      [40, 32.2],
    ] as const) {
      const simJ = refSim();
      clearArmor(simJ);
      simJ.p.stats.armor = armor;
      const before = hpOf(player(simJ));
      hurtPlayer(simJ, rawJ, 10, 12, 0, null);
      expect(Math.round((before - hpOf(player(simJ))) * 10) / 10).toBe(expected);
    }
  });
});

describe('Section 4/5: Enemy stats, aggro, pack-pulling, and elite scaling', () => {
  test('enemy level scaling table and scene levels match rulebook', () => {
    expect(levelMult(1)).toBe(1);
    expect(levelMult(3)).toBeCloseTo(1.24, 5);
    expect(enemyMaxHp('standin', 3, false)).toBe(27);
    expect(enemyDamage('standin', 3, false)).toBeCloseTo(9.92, 5);

    expect(enemyMaxHp('enforcer', 3, true)).toBe(355);
    expect(enemyDamage('enforcer', 3, true)).toBeCloseTo(45.136, 5);

    expect(enemyMaxHp('understudy', 3, true)).toBe(4514);
    expect(enemyDamage('understudy', 3, true)).toBeCloseTo(52.08, 5);

    // Spot check level 6, 12, 26 across kinds.
    expect(enemyMaxHp('standin', 6, false)).toBe(35);
    expect(enemyMaxHp('standin', 26, true)).toBe(229);
    expect(enemyMaxHp('enforcer', 12, false)).toBe(255);
    expect(enemyMaxHp('understudy', 26, false)).toBe(5600);
    expect(enemyMaxHp('understudy', 26, true)).toBe(14560);

    // Scene levels.
    expect(sceneLevel('tenement')).toBe(1);
    expect(sceneLevel('foundry')).toBe(3);
    expect(sceneLevel('stacks')).toBe(3);
  });

  test('elite scaling: 2.6x HP, 1.4x damage, 1.2x radius, Friction promotion probability, and HP share preservation', () => {
    const sim = refSim();
    const eliteEnf = spawn(sim, 'enforcer', 12, 14, { level: 3, elite: true });
    expect(must(eliteEnf.get(Health)).max).toBe(355);
    expect(must(eliteEnf.get(Body)).radius).toBeCloseTo(ENEMY_STATS.enforcer.radius * ENEMY.eliteRadius, 5);
    expect(must(eliteEnf.get(Body)).radius).toBeCloseTo(0.72, 5);

    // Elite promotion formula.
    expect(elitePromotionChance(0)).toBe(0);
    expect(elitePromotionChance(20)).toBeCloseTo(0.05, 5);
    expect(elitePromotionChance(50)).toBeCloseTo(0.125, 5);
    expect(elitePromotionChance(100)).toBeCloseTo(0.25, 5);

    // Friction 0 never promotes across 1000 packs of 5.
    const s0 = createSim({ seed: 44, scene: 'reference' });
    try {
      let promoted0 = 0;
      for (let p = 0; p < 1000; p++) {
        const packId = 500 + p;
        for (let m = 0; m < 5; m++)
          spawnEnemy(s0 as never, 'standin', 12, 12, { pack: packId, elite: false, level: 1 });
        wakePack(s0 as never, packId);
      }
      for (const e of (s0 as ReturnType<typeof refSim>).world.query(Enemy)) {
        if (must(e.get(Enemy)).elite) promoted0++;
      }
      expect(promoted0).toBe(0);
    } finally {
      destroySim(s0);
    }

    // Friction 100 promotes ~25% across 4000 enemies.
    const s100 = createSim({ seed: 55, scene: 'reference' });
    try {
      const internal = s100 as ReturnType<typeof refSim>;
      const r = runState(internal);
      r.friction = 100;
      internal.world.set(Run, r);
      for (let i = 0; i < 4000; i++) {
        spawnEnemy(internal, 'standin', 12, 12, { pack: 1000 + i, elite: false, level: 1 });
        wakePack(internal, 1000 + i);
      }
      let promoted100 = 0;
      for (const e of internal.world.query(Enemy)) {
        if (must(e.get(Enemy)).elite) promoted100++;
      }
      // Binomial(4000, 0.25): mean 1000, sd ~27.4 -> 5-sigma [863, 1137].
      expect(promoted100).toBeGreaterThan(863);
      expect(promoted100).toBeLessThan(1137);
    } finally {
      destroySim(s100);
    }

    // Promotion preserves health share: damaged enforcer 55/110 becomes 143/286.
    const simShare = refSim();
    const rShare = runState(simShare);
    rShare.friction = 400; // 100% promotion chance when clamped? Let's verify elitePromotionChance(400) = 1.0
    simShare.world.set(Run, rShare);
    const dmgEnf = spawn(simShare, 'enforcer', 12, 14, { pack: 777, elite: false, level: 1 });
    dmgEnf.set(Health, { hp: 55, max: 110 });
    wakePack(simShare, 777);
    expect(must(dmgEnf.get(Enemy)).elite).toBe(true);
    expect(must(dmgEnf.get(Health))).toEqual({ hp: 143, max: 286 });
    expect(must(dmgEnf.get(Body)).radius).toBeCloseTo(0.72, 5);

    // Elite drops always include at least one item and 2.5x scrip; guard kill opens exit.
    const rngDrop = createRng(9);
    for (let i = 0; i < 50; i++) {
      const drops = rollDrops(rngDrop, inv(sim), {
        enemyKind: 'standin',
        elite: true,
        level: 1,
        characterLevel: 1,
        friction: 0,
        compliance: 0,
        scripPct: 0,
      });
      expect(drops.some((d) => d.what === 'item')).toBe(true);
    }

    const simGuard = refSim();
    const rg = runState(simGuard);
    rg.scene = 'foundry';
    rg.exitOpen = false;
    simGuard.world.set(Run, rg);
    const g1 = spawn(simGuard, 'enforcer', 10, 14, { elite: true, guard: true });
    const g2 = spawn(simGuard, 'enforcer', 18, 14, { elite: true, guard: true });
    damageEnemy(simGuard, g1, 999, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(runState(simGuard).exitOpen).toBe(false);
    damageEnemy(simGuard, g2, 999, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(runState(simGuard).exitOpen).toBe(true);
    expect(simGuard.events.some((e) => e.type === 'exitOpen')).toBe(true);
  });

  test('aggro and pack-pulling: wake radius, wall LoS blocking, damage wake, and bounded chain pulls', () => {
    // Wall blocks sight at 5 m; clear LoS within 9 m wakes whole pack with centroid event.
    const simWall = refSim();
    for (let z = 2; z < 22; z++) simWall.level.tiles[z * simWall.level.w + 12] = Tile.WALL;
    simWall.nav = buildNav(simWall.level);
    placePlayer(simWall, 9, 12);
    const behindWall = spawn(simWall, 'standin', 14, 12, { pack: 1 }); // 5 m away across x=12 wall
    run(simWall, actions(), 5);
    expect(must(behindWall.get(Enemy)).awake).toBe(false);

    // Damage from > 9 m wakes entire pack.
    const simDmgWake = refSim();
    placePlayer(simDmgWake, 3, 12);
    const sniperTarget = spawn(simDmgWake, 'standin', 18, 12, { pack: 10, level: 10 });
    const packMate = spawn(simDmgWake, 'standin', 20, 14, { pack: 10, level: 10 });
    damageEnemy(simDmgWake, sniperTarget, 5, { dirX: 1, dirZ: 0, knockback: 0, stagger: 0 });
    expect(must(sniperTarget.get(Enemy)).awake).toBe(true);
    expect(must(packMate.get(Enemy)).awake).toBe(true);
    const wakeEv = must(simDmgWake.events.find((e) => e.type === 'wake'));
    expect(wakeEv.pack).toBe(10);
    expect(wakeEv.count).toBe(2);
    expect(wakeEv.x).toBeCloseTo(19, 5);
    expect(wakeEv.z).toBeCloseTo(13, 5);

    // Chain-pulling: waking pack pulls 0..2 nearby packs within 10.5 m (13.5 m with scout), never cascades to depth 2.
    let sawChainPull = false;
    for (let seed = 1; seed <= 25; seed++) {
      const s = createSim({ seed, scene: 'reference' });
      try {
        const internal = s as ReturnType<typeof refSim>;
        spawnEnemy(internal, 'runner', 10, 12, { pack: 1, elite: false, level: 1 }); // scout -> 13.5 m / 0.58
        const p2 = spawnEnemy(internal, 'standin', 21, 12, { pack: 2, elite: false, level: 1 }); // 11 m from pack 1 (within 13.5 m)
        const p3 = spawnEnemy(internal, 'standin', 21, 13, { pack: 3, elite: false, level: 1 }); // 11 m from pack 1
        const p4 = spawnEnemy(internal, 'standin', 21, 14, { pack: 4, elite: false, level: 1 }); // 11.2 m from pack 1
        // Depth-2 pack: 5 m from p2/p3/p4, but 15+ m from pack 1 centroid (10, 12).
        const farChain = spawnEnemy(internal, 'standin', 21, 20, { pack: 5, elite: false, level: 1 });
        wakePack(internal, 1);

        const pulledCount = [p2, p3, p4].filter((e) => must(e.get(Enemy)).awake).length;
        expect(pulledCount).toBeLessThanOrEqual(2);
        // Never cascades past depth 1.
        expect(must(farChain.get(Enemy)).awake).toBe(false);
        if (pulledCount > 0) sawChainPull = true;
      } finally {
        destroySim(s);
      }
    }
    expect(sawChainPull).toBe(true);
  });

  test('player death calms awake enemies back to idle within one step', () => {
    const sim = refSim();
    clearArmor(sim);
    placePlayer(sim, 12, 12);
    const e1 = spawn(sim, 'standin', 17, 12, { awake: true });
    const e2 = spawn(sim, 'runner', 18, 12, { awake: true });
    run(sim, actions(), 5);
    expect(must(e1.get(Enemy)).state).toBe('chase');
    expect(must(e2.get(Enemy)).state).toBe('chase');

    hurtPlayer(sim, 999, 14, 12, 0, null); // no attacker: one hit of an enemy cannot kill from full health
    step(sim, actions());
    expect(must(e1.get(Enemy)).state).toBe('idle');
    expect(must(e2.get(Enemy)).state).toBe('idle');
  });
});
