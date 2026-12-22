import assert from 'node:assert/strict';
import { describe, expect, test } from 'vitest';
import { destroySim } from '../../../src/sim/create';
import {
  calibrateCost,
  gamblePrice,
  priceOf,
  redactionPriceFor,
  rerollCost,
  restock,
  restockPrice,
  type StockShape,
  scrapValue,
  stimPrice,
} from '../../../src/sim/economy';
import { generateItem, rollDrops, sheet, starterInventory } from '../../../src/sim/items';
import { INVENTORY_CAPACITY, type Item, MAX_STIMS } from '../../../src/sim/items/types';
import { cellAt } from '../../../src/sim/nav';
import { createRng } from '../../../src/sim/rng';
import { parseSave, SAVE_VERSION, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { damageEnemy, elitePromotionChance, hurtPlayer, wakePack } from '../../../src/sim/systems/combat';
import {
  hubSector,
  legacyOutpost,
  levelSeed,
  refreshStats,
  restockLevelFor,
  sceneLevel,
} from '../../../src/sim/systems/flow';
import { weaponDamage, weaponLevelMult } from '../../../src/sim/systems/player';
import { damageProp } from '../../../src/sim/systems/props';
import {
  addCompliance,
  addFriction,
  grantXp,
  killCompliance,
  killXp,
  maxHpFor,
  onKill,
  xpForLevel,
} from '../../../src/sim/systems/rating';
import { Drop, Enemy, Health, Player, PropEntity, Run, VendorStock } from '../../../src/sim/traits';
import { PLAYER, PROPS, RATING, XP } from '../../../src/sim/tuning';
import { addBagKit } from '../fixtures/bagKit';
import {
  actions,
  hpOf,
  inv,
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
} from './helpers';

/** Places the player within 2.2 m of the named hub station on a walkable cell. */
function standAt(sim: ReturnType<typeof makeSim>, kind: string): { x: number; z: number } {
  const st = must(sim.level.stations.find((s) => s.kind === kind));
  for (const [dx, dz] of [
    [0, 1.2],
    [0, -1.2],
    [1.2, 0],
    [-1.2, 0],
    [0.9, 0.9],
    [-0.9, 0.9],
  ] as const) {
    const x = st.x + dx;
    const z = st.z + dz;
    const c = cellAt(sim.nav, x, z);
    if (c >= 0 && sim.nav.walk[c] === 1) {
      placePlayer(sim, x, z);
      step(sim, actions());
      return st;
    }
  }
  placePlayer(sim, st.x, st.z);
  step(sim, actions());
  return st;
}

/** Synthesizes a minimal item with exact stats for deterministic tests. */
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

/* ========================================================================== */
/* Section 1: Progression — XP, Leveling, Formulas, Death & Respawn           */
/* ========================================================================== */

describe('progression — XP, character leveling & scaling formulas', () => {
  test('xpForLevel, maxHpFor, killXp, and weaponLevelMult follow deterministic curves', () => {
    expect(xpForLevel(1)).toBe(100);
    expect(xpForLevel(2)).toBe(122);
    expect(xpForLevel(3)).toBe(149);
    expect(xpForLevel(5)).toBe(222);

    expect(maxHpFor(1, 0)).toBe(100);
    expect(maxHpFor(1, 25)).toBe(125);
    expect(maxHpFor(4, 10)).toBe(146);
    expect(maxHpFor(1, -500)).toBe(1);

    expect(killXp(1, false, false)).toBe(26);
    expect(killXp(5, false, false)).toBe(58);
    expect(killXp(1, true, false)).toBe(65);
    expect(killXp(3, false, true)).toBe(336);

    expect(weaponLevelMult(1)).toBe(1);
    expect(weaponLevelMult(6)).toBeCloseTo(1.4, 6);
  });

  test('grantXp ignores non-positive XP, handles partial progress, and carries remainder across multi-levels', () => {
    const sim = refSim();
    expect(grantXp(sim, 0)).toBe(false);
    expect(grantXp(sim, -20)).toBe(false);
    expect(runState(sim).level).toBe(1);
    expect(runState(sim).xp).toBe(0);

    // Partial progress below xpNext (100)
    expect(grantXp(sim, 60)).toBe(false);
    expect(runState(sim).level).toBe(1);
    expect(runState(sim).xp).toBe(60);

    // Hurt player and drain energy, then grant enough XP to jump from level 1 -> level 3 (100 + 122 = 222 total; we have 60, + 180 = 240 -> lvl 3 with 18 xp)
    player(sim).set(Health, { hp: 20, max: 100 });
    player(sim).set(Player, { ...playerRec(sim), energy: 10 });
    expect(grantXp(sim, 180)).toBe(true);

    const r = runState(sim);
    expect(r.level).toBe(3);
    expect(r.xp).toBe(18);
    expect(r.xpNext).toBe(xpForLevel(3));
    const h = must(player(sim).get(Health));
    expect(h.max).toBe(maxHpFor(3, sim.p.stats.retention ?? 0));
    expect(h.hp).toBe(h.max);
    expect(playerRec(sim).energy).toBe(playerRec(sim).energyMax);
  });

  test('grantXp caps at XP.maxLevel (30) and weaponDamage scales with level while items stay at drop level', () => {
    const sim = refSim();
    const baseDmg = weaponDamage(sim);
    const itemLvBefore = must(inv(sim).equipped.weapon).level;
    grantXp(sim, 100);
    expect(runState(sim).level).toBe(2);
    expect(weaponDamage(sim)).toBeCloseTo(baseDmg * weaponLevelMult(2), 6);
    expect(must(inv(sim).equipped.weapon).level).toBe(itemLvBefore);

    // Cap at level 30
    const r = runState(sim);
    r.level = XP.maxLevel;
    r.xp = 0;
    r.xpNext = xpForLevel(XP.maxLevel);
    sim.world.set(Run, r);
    expect(grantXp(sim, 100_000)).toBe(false);
    expect(runState(sim).level).toBe(XP.maxLevel);
  });
});

describe('progression — scene levels, restock levels, counters, death & respawn', () => {
  test('sceneLevel, restockLevelFor, hubSector, and levelSeed match spec tables', () => {
    expect(sceneLevel('tenement', 0)).toBe(1);
    expect(sceneLevel('foundry', 0)).toBe(3);
    expect(sceneLevel('stacks', 1)).toBe(3);
    expect(sceneLevel('stacks', 2)).toBe(4);
    expect(sceneLevel('stacks', 4)).toBe(7);
    expect(sceneLevel('stacks', 6)).toBe(9);
    expect(sceneLevel('stacks', 8)).toBe(12);
    expect(sceneLevel('stacks', 10)).toBe(14);
    expect(sceneLevel('stacks', 11)).toBe(15);
    expect(sceneLevel('stacks', 20)).toBe(26);

    expect(restockLevelFor(0, 0)).toBe(1);
    expect(restockLevelFor(1, 0)).toBe(2);
    expect(restockLevelFor(2, 0)).toBe(3);
    expect(restockLevelFor(2, 3)).toBe(6);
    expect(restockLevelFor(2, 5)).toBe(9);
    expect(restockLevelFor(3, 8)).toBe(13);
    expect(restockLevelFor(5, 20)).toBe(29);

    expect([0, 3, 4, 9].map((outpost) => hubSector({ outpost }))).toEqual([0, 3, 4, 4]);
    expect(legacyOutpost({ sectorsCleared: 2, bestDepth: 3 })).toBe(3);
    expect(legacyOutpost({ sectorsCleared: 5, bestDepth: 20 })).toBe(4);

    // Level seed depends deterministically on master seed, scene, depth, and sectorsCleared
    expect(levelSeed(7, 'tenement', 0, 0)).toBe(levelSeed(7, 'tenement', 0, 0));
    expect(levelSeed(7, 'tenement', 0, 0)).not.toBe(levelSeed(7, 'tenement', 0, 1));
    expect(levelSeed(7, 'stacks', 3, 2)).not.toBe(levelSeed(7, 'stacks', 4, 2));
  });

  test('bestDepth tracks deepest Stacks floor reached and never regresses on shallower runs', () => {
    const sim = makeSim({ scene: 'stacks', depth: 5 });
    expect(runState(sim).bestDepth).toBe(5);
    step(sim, actions({ commands: [{ type: 'travel', to: 'hub' }] }));
    standAt(sim, 'gate');
    step(sim, actions({ commands: [{ type: 'travel', to: 'stacks', depth: 3 }] }));
    expect(runState(sim).depth).toBe(3);
    expect(runState(sim).bestDepth).toBe(5);
  });

  test('death halts active stim and blocks non-respawn commands and applies the level-gated Scrip penalty (0% < Lv 20, 10% >= Lv 20) & preserves gear/meters', () => {
    const penaltyCases: Array<[number, number, number]> = [
      [1, 100, 100],
      [19, 100, 100],
      [20, 0, 0],
      [20, 9, 9],
      [20, 40, 36],
      [20, 100, 90],
      [20, 1234, 1111],
    ];
    for (const [level, before, after] of penaltyCases) {
      const s = makeSim({ scene: 'tenement', seed: 11 });
      const rs = runState(s);
      rs.level = level;
      s.world.set(Run, rs);
      inv(s).currencies.scrip = before;
      hurtPlayer(s, 1e6, 0, 0, 0, null);
      expect(inv(s).currencies.scrip).toBe(after);
      expect(runState(s).deaths).toBe(1);
      step(s, actions({ commands: [{ type: 'respawn' }] }));
      expect(inv(s).currencies.scrip).toBe(after);
      expect(runState(s).deaths).toBe(1);
      destroySim(s);
    }

    const sim = makeSim({ scene: 'tenement', seed: 7 });
    player(sim).set(Health, { hp: 40, max: 100 });
    inv(sim).stims = 2;
    inv(sim).currencies = { scrip: 100, tape: 15, redactions: 4 };
    const r = runState(sim);
    r.compliance = 30;
    r.friction = 20;
    r.streak = 4;
    r.streakSteps = 120;
    sim.world.set(Run, r);

    // Start stim, then die: stim does not resurrect and non-respawn commands are ignored
    step(sim, actions({ commands: [{ type: 'useStim' }] }));
    expect(sim.p.stimSteps).toBe(59);
    hurtPlayer(sim, 1e6, 0, 0, 0, null);
    expect(runState(sim).flow).toBe('dead');
    expect(
      ofType([{ tick: 1, ev: must(sim.events.find((e) => e.type === 'playerDeath')) }], 'playerDeath'),
    ).toHaveLength(1);
    run(sim, actions({ commands: [{ type: 'travel', to: 'hub' }] }), 10);
    expect(hpOf(player(sim))).toBe(0);
    expect(runState(sim).scene).toBe('tenement');

    const bagIds = inv(sim).items.map((x) => x.id);
    const equippedWeaponId = inv(sim).equipped.weapon?.id;
    step(sim, actions({ commands: [{ type: 'respawn' }] }));
    expect(runState(sim).scene).toBe('hub');
    expect(runState(sim).flow).toBe('playing');
    expect(hpOf(player(sim))).toBe(must(player(sim).get(Health)).max);
    expect(playerRec(sim).energy).toBe(playerRec(sim).energyMax);
    expect(playerRec(sim).staticDebt).toBe(0);
    expect(inv(sim).currencies).toEqual({ scrip: 100, tape: 15, redactions: 4 });
    expect(inv(sim).items.map((x) => x.id)).toEqual(bagIds);
    expect(inv(sim).equipped.weapon?.id).toBe(equippedWeaponId);
    expect(runState(sim).compliance).toBe(30);
    expect(runState(sim).friction).toBe(20);
    expect(runState(sim).deaths).toBe(1);
    expect(runState(sim).streak).toBe(0);
  });
});

/* ========================================================================== */
/* Section 2: Rating (Compliance) & Entropy (Friction) Bounds and Triggers    */
/* ========================================================================== */

describe('rating & entropy — bounds, streak, decay, and triggers', () => {
  test('Compliance and Friction clamp to [0, 100] and emit events only on whole-unit / state change', () => {
    const sim = refSim();
    sim.events.length = 0;
    addCompliance(sim, 0.4, 'tiny');
    expect(runState(sim).compliance).toBeCloseTo(0.4, 6);
    expect(sim.events.filter((e) => e.type === 'compliance')).toHaveLength(0);

    addCompliance(sim, 150, 'cap');
    expect(runState(sim).compliance).toBe(100);
    expect(sim.events.at(-1)).toEqual({ type: 'compliance', delta: 100, reason: 'cap' });

    addCompliance(sim, -250, 'floor');
    expect(runState(sim).compliance).toBe(0);
    expect(sim.events.at(-1)).toEqual({ type: 'compliance', delta: -100, reason: 'floor' });

    sim.events.length = 0;
    addFriction(sim, 140, 'cap');
    expect(runState(sim).friction).toBe(100);
    expect(sim.events.at(-1)).toEqual({ type: 'friction', delta: 100, reason: 'cap' });

    addFriction(sim, -200, 'floor');
    expect(runState(sim).friction).toBe(0);
    expect(sim.events.at(-1)).toEqual({ type: 'friction', delta: -100, reason: 'floor' });

    // No-op when already at bound
    sim.events.length = 0;
    addFriction(sim, -10, 'noop');
    expect(sim.events).toHaveLength(0);
  });

  test('killCompliance scales with streak, monochrome_bleach multiplies gain, and streak lapses after 180 steps', () => {
    expect(killCompliance(0)).toBe(1);
    expect(killCompliance(3)).toBe(2);

    const sim = refSim();
    inv(sim).equipped.lanyard = customItem({
      id: 9501,
      kind: 'lanyard',
      base: 'bleach_lens',
      name: 'Bleach Lanyard',
      effects: ['monochrome_bleach'],
    });
    refreshStats(sim);

    onKill(sim, 1, false, false);
    expect(runState(sim).streak).toBe(1);
    expect(runState(sim).streakSteps).toBe(RATING.streakWindow);
    expect(runState(sim).compliance).toBeCloseTo(killCompliance(1) * RATING.bleachMult, 6);

    // Advance within streakWindow -> second kill extends streak to 2
    run(sim, actions(), RATING.streakWindow - 1);
    onKill(sim, 1, false, false);
    expect(runState(sim).streak).toBe(2);

    // Advance past streakWindow -> streak resets to 0
    run(sim, actions(), RATING.streakWindow + 1);
    expect(runState(sim).streak).toBe(0);
    expect(runState(sim).streakSteps).toBe(0);
  });

  test('Compliance decays by 1 every 300 steps without kills down to 0', () => {
    const sim = refSim();
    addCompliance(sim, 2, 'seed');
    const log = run(sim, actions(), RATING.decaySteps * 3);
    expect(runState(sim).compliance).toBe(0);
    const decays = ofType(log, 'compliance').filter((l) => l.ev.reason === 'decay');
    expect(decays).toHaveLength(2);
    expect(decays[0]?.ev.delta).toBe(-1);
  });

  test('budget_cut triggers fragileNext on 5 kills within 180 steps and marks next woken pack fragile', () => {
    const sim = refSim();
    inv(sim).equipped.lanyard = customItem({
      id: 9502,
      kind: 'lanyard',
      base: 'cut_lanyard',
      name: 'Budget Cut Lanyard',
      effects: ['budget_cut'],
    });
    refreshStats(sim);

    for (let i = 0; i < RATING.budgetCutKills; i++) {
      run(sim, actions(), 10);
      onKill(sim, 1, false, false);
    }
    expect(sim.fragileNext).toBe(true);

    const e1 = spawn(sim, 'enforcer', 20, 20, { pack: 42 });
    const e2 = spawn(sim, 'standin', 21, 20, { pack: 42 });
    wakePack(sim, 42);
    expect(sim.fragileNext).toBe(false);
    expect(must(e1.get(Enemy)).fragile).toBe(true);
    expect(must(e2.get(Enemy)).fragile).toBe(true);
  });

  test('Friction triggers: stillness near awake enemies (+6), camera post (+8 + redaction), unscripted exit (+15)', () => {
    // Stillness with awake enemy outside stillRange (12 m) adds 0 Friction; within stillRange adds +6
    const simStill = refSim();
    placePlayer(simStill, 4, 4);
    const farAwake = spawn(simStill, 'standin', 18, 18, { awake: true });
    run(simStill, actions(), RATING.stillSteps + 5);
    expect(runState(simStill).friction).toBe(0);
    farAwake.destroy();

    placePlayer(simStill, 12, 12);
    spawn(simStill, 'enforcer', 12 + RATING.stillRange - 1, 12, { awake: true });
    const stillLog = run(simStill, actions(), RATING.stillSteps + 5);
    expect(runState(simStill).friction).toBe(RATING.stillFriction);
    expect(ofType(stillLog, 'friction')[0]?.ev.reason).toBe('stillness');

    // Camera post break
    const cam = must(
      simStill.world.query(PropEntity).find((e) => must(e.get(PropEntity)).kind === 'camera_post'),
    );
    simStill.events.length = 0;
    damageProp(simStill, cam, 999);
    expect(runState(simStill).friction).toBe(RATING.stillFriction + PROPS.cameraFriction);
    expect(simStill.events.some((e) => e.type === 'friction' && e.reason === 'camera')).toBe(true);
    expect(simStill.world.query(Drop).some((d) => must(d.get(Drop)).what === 'redaction')).toBe(true);

    // Unscripted exit with 0 kills -> +15 Friction; exit after >= 1 kill -> +0 Friction
    const simZero = makeSim({ scene: 'tenement', seed: 7 });
    step(simZero, actions({ commands: [{ type: 'travel', to: 'hub' }] }));
    expect(runState(simZero).friction).toBe(RATING.emptySectorFriction);
    expect(runState(simZero).sectorsCleared).toBe(0);

    const simKill = makeSim({ scene: 'tenement', seed: 7 });
    const target = must(simKill.world.query(Enemy).find(() => true));
    damageEnemy(simKill, target, 1e6, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    step(simKill, actions({ commands: [{ type: 'travel', to: 'hub' }] }));
    expect(runState(simKill).friction).toBe(0);
  });

  test('Friction controls elite promotion, Tier 6 drops, and Redaction drops', () => {
    expect(elitePromotionChance(0)).toBe(0);
    expect(elitePromotionChance(100)).toBe(100 / RATING.eliteDiv);

    const rng = createRng(123);
    const invZero = starterInventory(rng);
    let redactionsAtZero = 0;
    let tier6AtZero = 0;
    for (let i = 0; i < 300; i++) {
      for (const d of rollDrops(rng, invZero, {
        enemyKind: 'enforcer',
        elite: true,
        level: 10,
        characterLevel: 10,
        friction: 0,
        compliance: 50,
        scripPct: 0,
      })) {
        if (d.what === 'redaction') redactionsAtZero += d.amount;
        if (d.tier === 6) tier6AtZero++;
      }
    }
    expect(redactionsAtZero).toBe(0);
    expect(tier6AtZero).toBe(0);

    // Under A3, Lv 1-24 cannot drop Tier 6 even at Friction 100
    let tier6AtLowLevel = 0;
    for (let i = 0; i < 300; i++) {
      for (const d of rollDrops(rng, invZero, {
        enemyKind: 'enforcer',
        elite: true,
        level: 10,
        characterLevel: 10,
        friction: 100,
        compliance: 50,
        scripPct: 0,
      })) {
        if (d.tier === 6) tier6AtLowLevel++;
      }
    }
    expect(tier6AtLowLevel).toBe(0);

    // Tier 6 unlocks at Lv 25+, and Friction 100 drops Redactions + Tier 6
    let redactionsAt100 = 0;
    let tier6At100 = 0;
    for (let i = 0; i < 300; i++) {
      for (const d of rollDrops(rng, invZero, {
        enemyKind: 'enforcer',
        elite: true,
        level: 35,
        characterLevel: 35,
        friction: 100,
        compliance: 50,
        scripPct: 0,
      })) {
        if (d.what === 'redaction') {
          // stepped(1, 1, 100, 40) = 1 + floor(100/40) = 3
          expect(d.amount).toBe(3);
          redactionsAt100 += d.amount;
        }
        if (d.tier === 6) tier6At100++;
      }
    }
    expect(redactionsAt100).toBeGreaterThan(0);
    expect(tier6At100).toBeGreaterThan(0);
  });
});

/* ========================================================================== */
/* Section 3: Economy Stations, Range Checks & Currencies                     */
/* ========================================================================== */

describe('economy stations — range checks & dead-flow guards', () => {
  test('station range checks: <= 3.5 m activates station, > 3.5 m clears and denies commands, nearest wins', () => {
    const sim = makeSim({ scene: 'hub', seed: 7 });
    addBagKit(sim.rng.loot, inv(sim));
    expect(PLAYER.stationRange).toBe(3.5);

    // Out of range (4.0 m east of merchant)
    const merchant = must(sim.level.stations.find((s) => s.kind === 'merchant'));
    placePlayer(sim, merchant.x + 4.0, merchant.z);
    step(sim, actions({ commands: [{ type: 'buy', station: 'merchant', index: 0 }] }));
    expect(runState(sim).nearStation).toBe('');
    expect(
      sim.events.some((e) => e.type === 'vendor' && e.station === 'merchant' && e.action === 'denied'),
    ).toBe(true);
    expect(inv(sim).currencies.scrip).toBe(40);

    // Within 2.0 m -> nearStation is merchant
    placePlayer(sim, merchant.x + 2.0, merchant.z);
    step(sim, actions());
    expect(runState(sim).nearStation).toBe('merchant');

    // Nearest wins when two stations are within 3.5 m
    const gaffer = must(sim.level.stations.find((s) => s.kind === 'gaffer'));
    const origX = gaffer.x;
    const origZ = gaffer.z;
    // Place two stations temporarily close in level.stations to test tie-breaking deterministically
    gaffer.x = merchant.x + 1.8;
    gaffer.z = merchant.z;
    placePlayer(sim, merchant.x + 1.2, merchant.z);
    step(sim, actions());
    expect(runState(sim).nearStation).toBe('gaffer');
    gaffer.x = origX;
    gaffer.z = origZ;
  });

  test('starting purse is 0 Scrip, 0 Tape & Bolts, 0 Redactions, 0 stims; crates drop 2..6 Scrip', () => {
    const sim = makeSim({ scene: 'hub', seed: 7 });
    expect(inv(sim).currencies).toEqual({ scrip: 0, tape: 0, redactions: 0 });
    expect(inv(sim).stims).toBe(0);

    const ref = refSim();
    const crate = must(ref.world.query(PropEntity).find((e) => must(e.get(PropEntity)).kind === 'crate'));
    damageProp(ref, crate, 999);
    const drop = must(ref.world.query(Drop).find((d) => must(d.get(Drop)).what === 'scrip'));
    expect(must(drop.get(Drop)).amount).toBeGreaterThanOrEqual(2);
    expect(must(drop.get(Drop)).amount).toBeLessThanOrEqual(6);
  });
});

describe('economy stations — Scrip, Alloy & Bolts, and Cipher Key transactions', () => {
  test('price helpers match formula tables for stims, gamble, redactions, calibration, and reroll', () => {
    expect(stimPrice(1)).toBe(25);
    expect(stimPrice(3)).toBe(30);
    expect(stimPrice(5)).toBe(35);
    expect(stimPrice(10)).toBe(48);
    expect(stimPrice(20)).toBe(73);

    expect(gamblePrice(1)).toBe(60);
    expect(gamblePrice(2)).toBe(69);
    expect(gamblePrice(3)).toBe(78);
    expect(gamblePrice(5)).toBe(96);
    expect(gamblePrice(10)).toBe(141);
    expect(gamblePrice(20)).toBe(231);

    expect([1, 2, 5, 10].map(restockPrice)).toEqual([120, 138, 192, 282]);

    expect(redactionPriceFor(1)).toBe(2);
    expect(redactionPriceFor(2)).toBe(2);
    expect(redactionPriceFor(3)).toBe(3);
    expect(redactionPriceFor(5)).toBe(3);
    expect(redactionPriceFor(6)).toBe(4);
    expect(redactionPriceFor(9)).toBe(5);
    expect(redactionPriceFor(15)).toBe(7);
    expect(redactionPriceFor(20)).toBe(8);

    const lv5 = customItem({
      id: 1,
      kind: 'weapon',
      base: 'rebar_halberd',
      name: 'Halberd',
      level: 5,
      tier: 3,
    });
    expect(calibrateCost(lv5)).toBe(7);
    lv5.calibration = 1;
    expect(calibrateCost(lv5)).toBe(9);
    lv5.calibration = 2;
    expect(calibrateCost(lv5)).toBe(12);

    expect(rerollCost(customItem({ id: 1, kind: 'weapon', base: 'a', name: 'a', tier: 1, level: 1 }))).toBe(
      16,
    );
    expect(rerollCost(customItem({ id: 1, kind: 'weapon', base: 'a', name: 'a', tier: 2, level: 3 }))).toBe(
      31,
    );
    expect(rerollCost(customItem({ id: 1, kind: 'weapon', base: 'a', name: 'a', tier: 3, level: 5 }))).toBe(
      58,
    );
    expect(rerollCost(customItem({ id: 1, kind: 'weapon', base: 'a', name: 'a', tier: 4, level: 8 }))).toBe(
      110,
    );
    expect(rerollCost(customItem({ id: 1, kind: 'weapon', base: 'a', name: 'a', tier: 5, level: 10 }))).toBe(
      182,
    );
    expect(rerollCost(customItem({ id: 1, kind: 'weapon', base: 'a', name: 'a', tier: 6, level: 15 }))).toBe(
      360,
    );
  });

  test('Merchant-09: buy item, buy stim (cap 5), sell bag item, refuse equipped, prop brick sells for 0', () => {
    const sim = makeSim({ scene: 'hub', seed: 7 });
    addBagKit(sim.rng.loot, inv(sim));
    standAt(sim, 'merchant');
    const stock = must(sim.world.get(VendorStock));
    expect(stock.merchant.length).toBeGreaterThanOrEqual(6);
    expect(stock.merchant.length).toBeLessThanOrEqual(8);
    expect(stock.merchant[0]?.item.kind).toBe('weapon');

    // Buy stock item
    const entry = must(stock.merchant[0]);
    expect(entry.price).toBe(priceOf(entry.item));
    inv(sim).currencies.scrip = entry.price + 100;
    const stockBefore = stock.merchant.length;
    step(sim, actions({ commands: [{ type: 'buy', station: 'merchant', index: 0 }] }));
    expect(inv(sim).currencies.scrip).toBe(100);
    expect(stock.merchant).toHaveLength(stockBefore - 1);
    expect(inv(sim).items.some((x) => x.id === entry.item.id)).toBe(true);
    expect(
      sim.events.some((e) => e.type === 'vendor' && e.station === 'merchant' && e.action === 'buy'),
    ).toBe(true);

    // Buy stims up to MAX_STIMS (5), then denied
    inv(sim).currencies.scrip = 500;
    inv(sim).stims = 4;
    step(sim, actions({ commands: [{ type: 'buy', station: 'merchant', index: -1 }] }));
    expect(inv(sim).stims).toBe(5);
    expect(inv(sim).currencies.scrip).toBe(500 - stock.stimPrice);
    step(sim, actions({ commands: [{ type: 'buy', station: 'merchant', index: -1 }] }));
    expect(inv(sim).stims).toBe(5);
    expect(inv(sim).currencies.scrip).toBe(500 - stock.stimPrice);
    expect(sim.events.some((e) => e.type === 'vendor' && e.action === 'denied')).toBe(true);

    // Sell bag item & prop brick (0 value); refuse equipped item
    const bagItem = must(inv(sim).items[0]);
    const scripBeforeSell = inv(sim).currencies.scrip;
    step(sim, actions({ commands: [{ type: 'sell', itemId: bagItem.id }] }));
    expect(inv(sim).currencies.scrip).toBe(scripBeforeSell + bagItem.value);
    expect(inv(sim).items.some((x) => x.id === bagItem.id)).toBe(false);

    const brick = customItem({
      id: inv(sim).nextId++,
      kind: 'prop',
      base: 'prop_brick',
      name: 'Prop Brick',
      value: 0,
    });
    inv(sim).items.push(brick);
    const scripBeforeBrick = inv(sim).currencies.scrip;
    step(sim, actions({ commands: [{ type: 'sell', itemId: brick.id }] }));
    expect(inv(sim).currencies.scrip).toBe(scripBeforeBrick);

    const equippedId = must(inv(sim).equipped.weapon).id;
    step(sim, actions({ commands: [{ type: 'sell', itemId: equippedId }] }));
    expect(inv(sim).equipped.weapon?.id).toBe(equippedId);
    expect(sim.events.some((e) => e.type === 'vendor' && e.action === 'denied')).toBe(true);
  });

  test('Gaffer & Script Supervisor: distinct tier 3 gems, Scrip vs Redactions, and lens not directly equippable', () => {
    const sim = makeSim({ scene: 'hub', seed: 9 });
    const stock = must(sim.world.get(VendorStock));
    // A new character finds both gem vendors empty: their gems are Rare, which unlocks at level 6.
    expect([stock.gaffer, stock.supervisor]).toEqual([[], []]);
    restock(sim.rng.loot, stock, inv(sim), { level: 1, characterLevel: 6, deaths: 0 });
    expect(stock.gaffer.length).toBeGreaterThanOrEqual(3);
    expect(stock.gaffer.length).toBeLessThanOrEqual(4);
    expect(new Set(stock.gaffer.map((e) => e.item.base)).size).toBe(stock.gaffer.length);
    expect(stock.gaffer.every((e) => e.item.tier === 3 && e.item.kind === 'lens')).toBe(true);

    expect(stock.supervisor.length).toBeGreaterThanOrEqual(3);
    expect(stock.supervisor.length).toBeLessThanOrEqual(4);
    expect(new Set(stock.supervisor.map((e) => e.item.base)).size).toBe(stock.supervisor.length);
    expect(
      stock.supervisor.every(
        (e) => e.item.tier === 3 && e.item.kind === 'cue' && e.currency === 'redactions',
      ),
    ).toBe(true);

    // Gaffer: buy lens with Scrip, then verify equip command refuses lens
    standAt(sim, 'gaffer');
    const lensEntry = must(stock.gaffer[0]);
    inv(sim).currencies.scrip = lensEntry.price + 50;
    step(sim, actions({ commands: [{ type: 'buy', station: 'gaffer', index: 0 }] }));
    expect(inv(sim).currencies.scrip).toBe(50);
    expect(inv(sim).items.some((x) => x.id === lensEntry.item.id)).toBe(true);

    const eqBefore = JSON.stringify(inv(sim).equipped);
    step(sim, actions({ commands: [{ type: 'equip', itemId: lensEntry.item.id }] }));
    expect(JSON.stringify(inv(sim).equipped)).toBe(eqBefore);

    // Script Supervisor: buy cue core with Redactions (Cipher Keys); denied without touching Scrip
    standAt(sim, 'supervisor');
    const cueEntry = must(stock.supervisor[0]);
    inv(sim).currencies.redactions = cueEntry.price - 1;
    step(sim, actions({ commands: [{ type: 'buy', station: 'supervisor', index: 0 }] }));
    expect(
      sim.events.some((e) => e.type === 'vendor' && e.station === 'supervisor' && e.action === 'denied'),
    ).toBe(true);
    expect(inv(sim).currencies.scrip).toBe(50);

    inv(sim).currencies.redactions = cueEntry.price + 3;
    step(sim, actions({ commands: [{ type: 'buy', station: 'supervisor', index: 0 }] }));
    expect(inv(sim).currencies.redactions).toBe(3);
    expect(inv(sim).items.some((x) => x.id === cueEntry.item.id)).toBe(true);
  });

  test('Vending Machine: gamble deterministically spends Scrip, rejects full bag, gives Common to a new character', () => {
    const runGamble = (seed: number, friction: number) => {
      const sim = makeSim({ scene: 'hub', seed });
      standAt(sim, 'vending');
      const r = runState(sim);
      r.friction = friction;
      sim.world.set(Run, r);
      inv(sim).currencies.scrip = 500;
      step(sim, actions({ commands: [{ type: 'gamble' }] }));
      return { item: must(inv(sim).items.at(-1)), scrip: inv(sim).currencies.scrip };
    };

    const a = runGamble(42, 0);
    const b = runGamble(42, 0);
    expect(a.item).toEqual(b.item);
    expect(a.scrip).toBe(500 - 60);
    expect(a.item.tier).toBe(1);

    // Full bag refuses gamble without spending Scrip
    const fullSim = makeSim({ scene: 'hub', seed: 7 });
    standAt(fullSim, 'vending');
    inv(fullSim).currencies.scrip = 500;
    while (inv(fullSim).items.length < INVENTORY_CAPACITY) {
      inv(fullSim).items.push(
        generateItem(fullSim.rng.loot, inv(fullSim), { level: 1, tier: 1, kind: 'head' }),
      );
    }
    step(fullSim, actions({ commands: [{ type: 'gamble' }] }));
    expect(inv(fullSim).currencies.scrip).toBe(500);
    expect(
      fullSim.events.some((e) => e.type === 'vendor' && e.station === 'vending' && e.action === 'denied'),
    ).toBe(true);
  });

  test('Prop Table: scrap yields Tape & Bolts (+calibration, brick=1), calibrate upgrades gear up to 15, socket swaps gems', () => {
    const sim = makeSim({ scene: 'hub', seed: 13 });
    standAt(sim, 'proptable');

    // Scrap item with calibration 0 vs calibration 5
    const a = generateItem(sim.rng.loot, inv(sim), { tier: 3, level: 5, kind: 'boots' });
    const b = structuredClone(a);
    b.id = inv(sim).nextId++;
    b.calibration = 5;
    inv(sim).items.push(a, b);
    expect(scrapValue(b) - scrapValue(a)).toBe(5);

    const scripBefore = inv(sim).currencies.scrip;
    step(sim, actions({ commands: [{ type: 'scrap', itemId: a.id }] }));
    expect(inv(sim).currencies.tape).toBe(scrapValue(a));
    expect(inv(sim).currencies.scrip).toBe(scripBefore);
    expect(inv(sim).items.some((x) => x.id === a.id)).toBe(false);

    // Prop brick scraps for 1 Tape & Bolts
    const brick = customItem({
      id: inv(sim).nextId++,
      kind: 'prop',
      base: 'prop_brick',
      name: 'Brick',
      value: 0,
    });
    inv(sim).items.push(brick);
    const tapeBeforeBrick = inv(sim).currencies.tape;
    step(sim, actions({ commands: [{ type: 'scrap', itemId: brick.id }] }));
    expect(inv(sim).currencies.tape).toBe(tapeBeforeBrick + 1);

    // Calibrate equipped weapon and verify stat sheet recomputation, cap at 15, and refusal of gems
    const weapon = must(inv(sim).equipped.weapon);
    const baseDamage = must(weapon.stats.damage);
    const dmgBefore = must(sim.p.stats.damage);
    const calCost = calibrateCost(weapon);
    inv(sim).currencies.tape = calCost;
    step(sim, actions({ commands: [{ type: 'calibrate', itemId: weapon.id }] }));
    expect(weapon.calibration).toBe(1);
    expect(inv(sim).currencies.tape).toBe(0);
    expect(sim.p.stats.damage).toBeCloseTo(dmgBefore + baseDamage * 0.06, 6);

    weapon.calibration = 15;
    inv(sim).currencies.tape = 999;
    step(sim, actions({ commands: [{ type: 'calibrate', itemId: weapon.id }] }));
    expect(weapon.calibration).toBe(15);
    expect(inv(sim).currencies.tape).toBe(999);
    expect(sim.events.some((e) => e.type === 'vendor' && e.action === 'denied')).toBe(true);

    const lens = generateItem(sim.rng.loot, inv(sim), { kind: 'lens', level: 3 });
    inv(sim).items.push(lens);
    step(sim, actions({ commands: [{ type: 'calibrate', itemId: lens.id }] }));
    expect(lens.calibration).toBe(0);

    // Socket lens and cue into a tier 5 Rig Frame; replacing returns previous gem to bag
    const frame = generateItem(sim.rng.loot, inv(sim), { tier: 5, level: 5, kind: 'chest' });
    const lens2 = generateItem(sim.rng.loot, inv(sim), { kind: 'lens', level: 3 });
    const cue = generateItem(sim.rng.loot, inv(sim), { kind: 'cue', level: 3 });
    inv(sim).items.push(frame, lens2, cue);

    step(
      sim,
      actions({
        commands: [
          { type: 'socket', frameId: frame.id, gemId: lens.id },
          { type: 'socket', frameId: frame.id, gemId: cue.id },
          { type: 'socket', frameId: frame.id, gemId: lens2.id },
        ],
      }),
    );
    expect(frame.sockets?.lens?.id).toBe(lens2.id);
    expect(frame.sockets?.cue?.id).toBe(cue.id);
    expect(inv(sim).items.some((x) => x.id === lens.id)).toBe(true);
    expect(inv(sim).items.some((x) => x.id === lens2.id)).toBe(false);
    expect(inv(sim).items.some((x) => x.id === cue.id)).toBe(false);

    // Non-frame refused
    step(sim, actions({ commands: [{ type: 'socket', frameId: b.id, gemId: lens.id }] }));
    expect(b.sockets).toBeNull();
    expect(inv(sim).items.some((x) => x.id === lens.id)).toBe(true);
  });

  test('Dubbing Booth: reroll changes affix id, preserves count & paradox status, refuses out-of-range', () => {
    const sim = makeSim({ scene: 'hub', seed: 19 });
    standAt(sim, 'dubbing');

    const gear = generateItem(sim.rng.loot, inv(sim), { tier: 6, level: 8, kind: 'weapon' });
    inv(sim).items.push(gear);
    const paradoxIdx = gear.affixes.findIndex((a) => a.paradox);
    expect(paradoxIdx).toBeGreaterThanOrEqual(0);

    const oldAffixId = must(gear.affixes[paradoxIdx]).id;
    const oldCount = gear.affixes.length;
    const cost = rerollCost(gear);
    inv(sim).currencies.scrip = cost - 1;
    step(sim, actions({ commands: [{ type: 'reroll', itemId: gear.id, affixIndex: paradoxIdx }] }));
    expect(must(gear.affixes[paradoxIdx]).id).toBe(oldAffixId);
    expect(inv(sim).currencies.scrip).toBe(cost - 1);

    inv(sim).currencies.scrip = cost + 25;
    step(sim, actions({ commands: [{ type: 'reroll', itemId: gear.id, affixIndex: paradoxIdx }] }));
    expect(inv(sim).currencies.scrip).toBe(25);
    expect(gear.affixes).toHaveLength(oldCount);
    expect(must(gear.affixes[paradoxIdx]).id).not.toBe(oldAffixId);
    expect(must(gear.affixes[paradoxIdx]).paradox).toBe(true);

    // Out-of-range affixIndex spends nothing
    step(sim, actions({ commands: [{ type: 'reroll', itemId: gear.id, affixIndex: 99 }] }));
    expect(inv(sim).currencies.scrip).toBe(25);
    expect(
      sim.events.some((e) => e.type === 'vendor' && e.station === 'dubbing' && e.action === 'denied'),
    ).toBe(true);
  });

  test('Restock leans toward armour calibrated to min(deaths, 5) after deaths and updates on hub return', () => {
    const rng = createRng(77);
    const i = starterInventory(rng);
    const stock: StockShape = { merchant: [], gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 };

    restock(rng, stock, i, { level: 4, characterLevel: 4, deaths: 3 });
    const afterFirst3 = stock.merchant.slice(1).filter((e) => e.item.kind !== 'weapon');
    expect(afterFirst3.every((e) => e.item.calibration === 3)).toBe(true);

    restock(rng, stock, i, { level: 4, characterLevel: 4, deaths: 9 });
    const afterFirst9 = stock.merchant.slice(1).filter((e) => e.item.kind !== 'weapon');
    expect(afterFirst9.every((e) => e.item.calibration === 5)).toBe(true);
  });

  test('Inventory commands (equip/unequip/useStim) work anywhere and second stim restarts the 60-step timer', () => {
    const sim = refSim();
    addBagKit(sim.rng.loot, inv(sim));
    // Equip swaps into same index; unequip fails when bag full
    const secondItem = must(inv(sim).items[1]);
    const prevWeapon = must(inv(sim).equipped.weapon);
    step(sim, actions({ commands: [{ type: 'equip', itemId: secondItem.id }] }));
    expect(inv(sim).equipped.weapon?.id).toBe(secondItem.id);
    expect(inv(sim).items[1]?.id).toBe(prevWeapon.id);

    while (inv(sim).items.length < INVENTORY_CAPACITY) {
      inv(sim).items.push(generateItem(sim.rng.loot, inv(sim), { level: 1, tier: 1, kind: 'head' }));
    }
    step(sim, actions({ commands: [{ type: 'unequip', slot: 'weapon' }] }));
    expect(inv(sim).equipped.weapon?.id).toBe(secondItem.id);

    // Stim timer restarts on second use
    player(sim).set(Health, { hp: 10, max: 100 });
    inv(sim).stims = 2;
    step(sim, actions({ commands: [{ type: 'useStim' }] }));
    run(sim, actions(), 19);
    expect(sim.p.stimSteps).toBe(40);
    step(sim, actions({ commands: [{ type: 'useStim' }] }));
    expect(inv(sim).stims).toBe(0);
    expect(sim.p.stimSteps).toBe(59);
  });
});

/* ========================================================================== */
/* Section 4: Save / Load Round-Trips, Migration & Schema Rejection           */
/* ========================================================================== */

describe('save & load — toSave(), parseSave(), migration, and world restoration', () => {
  test('toSave() -> JSON round-trip -> parseSave() -> createSim() preserves inventory, sockets, counters, level & XP', () => {
    const src = makeSim({ scene: 'foundry', seed: 99 });
    // Build rich inventory with equipped gear, socketed frame, currencies, stims, XP, and counters
    const frame = generateItem(src.rng.loot, inv(src), { tier: 5, level: 4, kind: 'chest' });
    const lens = generateItem(src.rng.loot, inv(src), { kind: 'lens', level: 4 });
    const cue = generateItem(src.rng.loot, inv(src), { kind: 'cue', level: 4 });
    frame.sockets = { lens, cue };
    inv(src).equipped.chest = frame;
    inv(src).stims = 4;
    inv(src).currencies = { scrip: 321, tape: 44, redactions: 7 };

    const r = runState(src);
    r.kills = 42;
    r.deaths = 2;
    r.sectorsCleared = 3;
    r.bestDepth = 6;
    r.outpost = 4;
    r.compliance = 64.5;
    r.friction = 28;
    r.fellFor = 1;
    src.world.set(Run, r);
    grantXp(src, 250);
    refreshStats(src);

    const saved = toSave(src);
    expect(saved.v).toBe(SAVE_VERSION);
    const jsonRoundTrip = JSON.parse(JSON.stringify(saved)) as unknown;
    const parsed = parseSave(jsonRoundTrip);
    assert(parsed !== null, 'valid save must parse');
    expect(parsed).toEqual(saved);

    // Loading a save made in the foundry starts in the hub with freshly stocked vendors
    const restored = makeSim({ seed: parsed.seed, scene: 'hub', save: parsed });
    expect(runState(restored).scene).toBe('hub');
    // The hub's depth is the furthest outpost reached (spec hub-maps).
    expect(runState(restored).depth).toBe(4);
    expect(runState(restored).kills).toBe(42);
    expect(runState(restored).deaths).toBe(2);
    expect(runState(restored).sectorsCleared).toBe(3);
    expect(runState(restored).bestDepth).toBe(6);
    expect(runState(restored).compliance).toBe(64.5);
    expect(runState(restored).friction).toBe(28);
    expect(runState(restored).fellFor).toBe(1);
    expect(runState(restored).level).toBe(saved.run.level);
    expect(runState(restored).xp).toBe(saved.run.xp);
    expect(runState(restored).xpNext).toBe(xpForLevel(saved.run.level));
    expect(inv(restored).items).toEqual(saved.inventory.items);
    expect(inv(restored).equipped).toEqual(saved.inventory.equipped);
    expect(inv(restored).currencies).toEqual(saved.inventory.currencies);
    expect(inv(restored).stims).toBe(saved.inventory.stims);
    expect(inv(restored).nextId).toBeGreaterThanOrEqual(saved.inventory.nextId);
    expect(must(restored.world.get(VendorStock)).merchant.length).toBeGreaterThanOrEqual(6);
    expect(must(player(restored).get(Health)).max).toBe(
      maxHpFor(saved.run.level, sheet(inv(restored).equipped).retention ?? 0),
    );
  });

  test('parseSave() migrates v1 saves to v2 with level 1 and xp 0', () => {
    const sim = refSim(7);
    const v2 = toSave(sim);
    const { level: _l, xp: _x, ...v1Run } = v2.run;
    const v1 = { v: 1, seed: v2.seed, inventory: v2.inventory, run: v1Run };

    const migrated = parseSave(v1);
    assert(migrated !== null, 'v1 save must migrate cleanly to v2');
    expect(migrated.v).toBe(2);
    expect(migrated.run.level).toBe(1);
    expect(migrated.run.xp).toBe(0);
    expect(migrated.inventory).toEqual(v2.inventory);
  });

  test('parseSave() rejects malformed, out-of-bounds, duplicate-id, and wrong-slot saves', () => {
    const sim = refSim(7);
    addBagKit(sim.rng.loot, inv(sim));
    const base = toSave(sim);

    expect(parseSave(null)).toBeNull();
    expect(parseSave('corrupt')).toBeNull();
    expect(parseSave({ ...base, v: 99 })).toBeNull();

    // Out-of-bounds compliance / friction / stims / calibration / tier
    expect(parseSave({ ...base, run: { ...base.run, friction: 140 } })).toBeNull();
    expect(parseSave({ ...base, run: { ...base.run, compliance: -1 } })).toBeNull();
    expect(parseSave({ ...base, inventory: { ...base.inventory, stims: MAX_STIMS + 1 } })).toBeNull();

    const overCal = structuredClone(base);
    must(overCal.inventory.items[0]).calibration = 16;
    expect(parseSave(overCal)).toBeNull();

    const badTier = structuredClone(base);
    (must(badTier.inventory.items[0]) as { tier: number }).tier = 7;
    expect(parseSave(badTier)).toBeNull();

    // Over bag capacity (> 40)
    const overBag = structuredClone(base);
    while (overBag.inventory.items.length <= INVENTORY_CAPACITY) {
      const clone = structuredClone(must(overBag.inventory.items[0]));
      clone.id = overBag.inventory.nextId++;
      overBag.inventory.items.push(clone);
    }
    expect(parseSave(overBag)).toBeNull();

    // Duplicate item IDs (bag vs equipped, and inside socketed gems)
    const dupId = structuredClone(base);
    must(dupId.inventory.items[0]).id = must(dupId.inventory.equipped.weapon).id;
    expect(parseSave(dupId)).toBeNull();

    const dupSocket = structuredClone(base);
    const frame = generateItem(sim.rng.loot, inv(sim), { tier: 5, level: 2, kind: 'chest' });
    const gem = generateItem(sim.rng.loot, inv(sim), { kind: 'lens', level: 2 });
    gem.id = must(dupSocket.inventory.equipped.weapon).id;
    frame.sockets = { lens: gem, cue: null };
    dupSocket.inventory.equipped.chest = frame;
    dupSocket.inventory.nextId = Math.max(dupSocket.inventory.nextId, frame.id + 1);
    expect(parseSave(dupSocket)).toBeNull();

    // Item id >= nextId
    const badNextId = structuredClone(base);
    badNextId.inventory.nextId = must(badNextId.inventory.items[0]).id;
    expect(parseSave(badNextId)).toBeNull();

    // Wrong slot (boots in weapon slot)
    const wrongSlot = structuredClone(base);
    wrongSlot.inventory.equipped.weapon = customItem({
      id: wrongSlot.inventory.nextId++,
      kind: 'boots',
      base: 'slurry_waders',
      name: 'Boots',
    });
    expect(parseSave(wrongSlot)).toBeNull();

    // Invalid level (<= 0) or XP >= xpForLevel(level) below level 30
    expect(parseSave({ ...base, run: { ...base.run, level: 0 } })).toBeNull();
    // Legacy saves from levels 31 through 99 gracefully clamp to the Campaign Unit Level 30 cap
    expect(parseSave({ ...base, run: { ...base.run, level: 99 } })?.run.level).toBe(30);
    expect(parseSave({ ...base, run: { ...base.run, level: 100 } })).toBeNull();
    expect(parseSave({ ...base, run: { ...base.run, level: 1, xp: xpForLevel(1) } })).toBeNull();
    // Level 30 cap accepts capped saves cleanly
    expect(parseSave({ ...base, run: { ...base.run, level: 30, xp: xpForLevel(30) + 500 } })).not.toBeNull();
  });
});
