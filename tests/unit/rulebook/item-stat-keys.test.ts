/** Spec item-stats: what each stat key does, how affixes roll and what an item is worth. */
import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import type { SimInternal } from '../../../src/sim/create';
import { applyEconomyCommand, type EconomyCtx, previewWorkshop, scrapValue } from '../../../src/sim/economy';
import {
  affixPool,
  calibratedStats,
  computeValue,
  describeItem,
  generateItem,
  paradoxSpec,
  rerollAffix,
  starterInventory,
} from '../../../src/sim/items';
import { AFFIX_BY_ID } from '../../../src/sim/items/affixes';
import { TIER_COLORS } from '../../../src/sim/items/tuning';
import { type Item, STAT_KEYS, type Tier } from '../../../src/sim/items/types';
import { step } from '../../../src/sim/step';
import { damageEnemy, hurtPlayer, killEnemy } from '../../../src/sim/systems/combat';
import { refreshStats } from '../../../src/sim/systems/flow';
import { currencyReach } from '../../../src/sim/systems/loot';
import { sheetCritChance, sheetCritMult, sheetWeaponDamage } from '../../../src/sim/systems/sheetNumbers';
import { DODGE, PLAYER } from '../../../src/sim/tuning';
import { Drop, Enemy, Health, Player, Velocity } from '../../../src/sim/world/traits';
import { actions, inv, must, placePlayer, player, playerPos, playerRec, refSim, spawn } from '../sim/helpers';

const blank = (p: Partial<Item>): Item => ({
  id: 900,
  base: 'test',
  name: 'Test',
  kind: 'chest',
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
});

const toughFoe = (sim: SimInternal) => {
  const e = spawn(sim, 'standin', 6, 6);
  e.set(Health, { hp: 1e6, max: 1e6 });
  return e;
};

const hit = (sim: SimInternal, raw: number, over: { crit?: boolean; stagger?: number; leech?: boolean }) => {
  const foe = toughFoe(sim);
  const dealt = damageEnemy(sim, foe, raw, {
    crit: over.crit ?? false,
    dirX: 1,
    dirZ: 0,
    knockback: 0,
    stagger: over.stagger ?? 0,
    leech: over.leech,
  });
  return { dealt, stagger: must(foe.get(Enemy)).stagger };
};

describe('Offence keys', () => {
  test('Offence keys: damage, crit chance and crit damage form the hit numbers', () => {
    expect(sheetWeaponDamage({ damage: 30, damagePct: 50 }, 1, 'halberd', true)).toBeCloseTo(45, 9);
    expect(sheetCritChance({})).toBeCloseTo(0.12, 9);
    expect(sheetCritChance({ critPct: 8 })).toBeCloseTo(0.2, 9);
    expect(sheetCritMult({})).toBeCloseTo(1.75, 9);
    expect(sheetCritMult({ critDamagePct: 25 })).toBeCloseTo(2, 9);
  });

  test('Offence keys: still crit damage counts for a rifle from 240 still steps', () => {
    const critAt = (stillSteps: number) => {
      const sim = refSim();
      inv(sim).equipped.weapon = blank({ kind: 'weapon', weaponClass: 'rifle', stats: { stillCritPct: 40 } });
      refreshStats(sim);
      const P = playerRec(sim);
      player(sim).set(Player, { ...P, weaponClass: 'rifle', stillSteps });
      sim.p.stats.critPct = 100;
      sim.p.stats.critDamagePct = 0;
      return hit(sim, 20, { crit: true }).dealt;
    };
    expect(critAt(239)).toBeCloseTo(35, 6);
    expect(critAt(240)).toBeCloseTo(43, 6);
  });

  test('Offence keys: attack speed, stagger, leech and splatter reach the systems', () => {
    const windup = (attackSpeedPct: number) => {
      const sim = refSim();
      sim.p.stats.attackSpeedPct = attackSpeedPct;
      step(sim, actions({ attack: true }));
      return sim.p.windup;
    };
    expect(windup(100)).toBeLessThan(windup(0));

    const sim = refSim();
    sim.p.stats.staggerPct = 0;
    const plain = hit(sim, 1, { stagger: 20 }).stagger;
    sim.p.stats.staggerPct = 25;
    expect(hit(sim, 1, { stagger: 20 }).stagger).toBeCloseTo(plain * 1.25, 6);

    sim.p.stats.leechPct = 10;
    player(sim).set(Health, { hp: 50, max: 100 });
    hit(sim, 100, { leech: true });
    expect(must(player(sim).get(Health)).hp).toBeCloseTo(60, 6);

    const radius = (splatterPct: number) => {
      const s = refSim();
      s.p.stats.splatterPct = splatterPct;
      const e = spawn(s, 'standin', 12, 12);
      s.events.length = 0;
      killEnemy(s, e, false);
      const splat = s.events.find((ev) => ev.type === 'splat');
      return splat?.type === 'splat' ? splat.radius : Number.NaN;
    };
    expect(radius(50)).toBeCloseTo(radius(0) * 1.5, 6);
  });
});

describe('Defence and movement keys', () => {
  test('Defence and movement keys: armor divides damage, retention and caffeine raise the maxima', () => {
    const taken = (armor: number) => {
      const sim = refSim();
      sim.p.stats.armor = armor;
      player(sim).set(Health, { hp: 100, max: 100 });
      player(sim).set(Player, { ...playerRec(sim), iframes: 0 });
      hurtPlayer(sim, 20, 0, 0, 0, null, { tick: true });
      return 100 - must(player(sim).get(Health)).hp;
    };
    expect(taken(100)).toBeCloseTo(taken(0) / 2, 0);
    expect(taken(100)).toBeLessThan(taken(0));

    const sim = refSim();
    for (const slot of Object.keys(inv(sim).equipped) as (keyof ReturnType<typeof inv>['equipped'])[])
      inv(sim).equipped[slot] = null;
    inv(sim).equipped.chest = blank({ stats: { retention: 40, caffeine: 15 } });
    refreshStats(sim);
    expect(must(player(sim).get(Health)).max).toBe(140);
    expect(playerRec(sim).energyMax).toBe(PLAYER.baseEnergy + 15);
    expect(PLAYER.baseEnergy).toBe(100);
  });

  test('Defence and movement keys: move speed, dodge distance and dodge cooldown', () => {
    const run = (moveSpeedPct: number) => {
      const sim = refSim();
      placePlayer(sim, 4, 12);
      sim.p.stats.moveSpeedPct = moveSpeedPct;
      for (let i = 0; i < 60; i++) step(sim, actions({ moveX: 1 }));
      const v = must(player(sim).get(Velocity));
      return Math.hypot(v.x, v.z);
    };
    expect(PLAYER.speed).toBe(7.8);
    expect(run(0)).toBeCloseTo(7.8, 6);
    expect(run(10)).toBeCloseTo(8.58, 6);

    const dodge = (stats: { dodgeDistancePct?: number; cooldownPct?: number }) => {
      const sim = refSim();
      placePlayer(sim, 4, 12);
      Object.assign(sim.p.stats, stats);
      step(sim, actions({ moveX: 1, dodge: true }));
      const cooldown = playerRec(sim).dodgeCooldownTotal - DODGE.steps;
      for (let i = 1; i < DODGE.steps; i++) step(sim, actions());
      return { cooldown, distance: playerPos(sim).x - 4 };
    };
    expect(dodge({ dodgeDistancePct: 10 }).distance).toBeCloseTo(dodge({}).distance * 1.1, 6);
    expect(DODGE.cooldown).toBe(28);
    expect(dodge({}).cooldown).toBe(28);
    expect(dodge({ cooldownPct: 50 }).cooldown).toBe(14);
    expect(dodge({ cooldownPct: 200 }).cooldown).toBe(Math.round(28 * 0.2));
  });
});

describe('Economy keys', () => {
  test('Economy keys: scrip find raises the scrip of a kill, detection widens the magnet', () => {
    const scrip = (scripPct: number) => {
      const sim = refSim(3);
      sim.p.stats.scripPct = scripPct;
      for (let i = 0; i < 40; i++) killEnemy(sim, spawn(sim, 'enforcer', 12, 6), false);
      let total = 0;
      for (const e of sim.world.query(Drop)) {
        const d = must(e.get(Drop));
        if (d.what === 'scrip') total += d.amount;
      }
      return total;
    };
    expect(scrip(100)).toBeGreaterThan(scrip(0) * 1.8);

    const sim = refSim();
    const bare = currencyReach(sim);
    sim.p.stats.detection = 3;
    expect(currencyReach(sim)).toBeCloseTo(bare + 0.3, 9);
  });
});

describe('Flat and percentage keys', () => {
  test('Flat and percentage keys: the tooltip writes five keys flat and every other as percent', () => {
    const flat = new Set(['damage', 'armor', 'retention', 'caffeine', 'detection']);
    for (const key of STAT_KEYS) {
      const line = describeItem(blank({ stats: { [key]: 7 } })).lines[0] ?? '';
      expect(line, key).toContain('7');
      // UI Clarity adds the reach in metres behind its flat number; no percent either way.
      expect(/^\+?7%/.test(line), key).toBe(!flat.has(key));
    }
  });
});

describe('affix rolls', () => {
  test('Slot restriction: gloves roll only affixes made for gloves', () => {
    const seen = new Set<string>();
    const rng = createRng(3);
    const bag = starterInventory(createRng(1));
    for (let i = 0; i < 300; i++) {
      const tier = ((i % 6) + 1) as Tier;
      for (const a of generateItem(rng, bag, { tier, level: 20, kind: 'gloves' }).affixes) seen.add(a.id);
    }
    expect(seen.size).toBeGreaterThan(5);
    for (const id of seen) expect((AFFIX_BY_ID.get(id) ?? paradoxSpec(id))?.kinds, id).toContain('gloves');
    expect(seen).not.toContain('flat_damage');
    expect(seen).not.toContain('retention');
  });

  test('Values scale with level: a level 11 retention roll lies between 20 and 50', () => {
    const rng = createRng(5);
    const bag = starterInventory(createRng(1));
    const values: number[] = [];
    for (let i = 0; i < 400; i++) {
      const it = generateItem(rng, bag, { tier: 3, level: 11, kind: 'chest' });
      for (const a of it.affixes) if (a.id === 'retention') values.push(a.value);
    }
    expect(values.length).toBeGreaterThan(30);
    for (const v of values) expect(Number.isInteger(v)).toBe(true);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(20);
    expect(Math.max(...values)).toBeLessThanOrEqual(50);
    expect(Math.min(...values)).toBeLessThan(25);
    expect(Math.max(...values)).toBeGreaterThan(45);
  });

  test('Reroll keeps the group: a new id, paradox stays paradox, value recomputed, else it fails', () => {
    const bag = starterInventory(createRng(1));
    const it = generateItem(createRng(2), bag, { tier: 6, level: 20, kind: 'weapon' });
    const at = it.affixes.findIndex((a) => a.paradox);
    const before = it.affixes[at]?.id;
    expect(rerollAffix(createRng(9), it, at)).toBe(false);
    expect(it.affixes[at]?.id).toBe(before);
    expect(it.affixes[at]?.paradox).toBe(true);
    expect(it.value).toBe(computeValue(it));

    const full = blank({ kind: 'gloves', tier: 6, level: 20 });
    full.affixes = affixPool('gloves', null, 6, ['paradox']).map((d) => ({
      id: d.id,
      stat: d.stat,
      value: 1,
      paradox: true,
    }));
    expect(rerollAffix(createRng(9), full, 0)).toBe(false);
  });
});

describe('base stats, equipment and worth', () => {
  const ctx = (sim: SimInternal, near: 'proptable' | 'dubbing') =>
    ({
      inv: inv(sim),
      rng: sim.rng.loot,
      near,
      events: sim.events,
      characterLevel: 1,
      friction: 0,
    }) as EconomyCtx;

  test('Scaled and fixed stats: a level 10 tier 3 Scoped Rifle', () => {
    const rifle = generateItem(createRng(1), starterInventory(createRng(1)), {
      tier: 3,
      level: 10,
      kind: 'weapon',
      base: 'telephoto_rifle',
    });
    expect(rifle.stats).toMatchObject({ damage: 111, attackSpeedPct: -35, stillCritPct: 40 });
  });

  test('Calibration factor: 6 percent of damage, armour and retention per level', () => {
    for (const [calibration, factor] of [
      [0, 1],
      [5, 1.3],
      [15, 1.9],
    ] as const) {
      const s = calibratedStats(
        blank({ calibration, stats: { damage: 10, armor: 20, retention: 30, critPct: 4 } }),
      );
      expect(s.damage).toBeCloseTo(10 * factor, 9);
      expect(s.armor).toBeCloseTo(20 * factor, 9);
      expect(s.retention).toBeCloseTo(30 * factor, 9);
      expect(s.critPct).toBe(4);
    }
  });

  test('Unknown item: an absent id, a gem and the prop brick are not equipped', () => {
    const sim = refSim();
    const bag = inv(sim);
    bag.items.push(blank({ id: 901, kind: 'lens' }), blank({ id: 902, kind: 'prop' }));
    const before = structuredClone({ items: bag.items, equipped: bag.equipped });
    for (const itemId of [12345, 901, 902])
      expect(applyEconomyCommand({ type: 'equip', itemId }, ctx(sim, 'proptable'))).toBe(false);
    expect({ items: bag.items, equipped: bag.equipped }).toEqual(before);
  });

  test('Tier yields: level 1 items of tiers 1 to 6 salvage for 4, 7, 14, 26, 49 and 88', () => {
    expect([1, 2, 3, 4, 5, 6].map((t) => scrapValue(blank({ tier: t as Tier })))).toEqual([
      4, 7, 14, 26, 49, 88,
    ]);
  });

  test('Level and calibration add: a level 10 tier 3 item at calibration 4 yields 72', () => {
    expect(scrapValue(blank({ tier: 3, level: 10, calibration: 4 }))).toBe(72);
  });

  test('Value recomputed after changes: calibrate, overclock and socket', () => {
    const sim = refSim();
    const bag = inv(sim);
    bag.currencies.tape = 1e6;
    bag.currencies.scrip = 1e6;
    const frame = generateItem(createRng(4), bag, { tier: 5, level: 10, kind: 'chest' });
    bag.items.push(frame, blank({ id: 903, kind: 'lens' }));
    const rare = generateItem(createRng(7), bag, { tier: 3, level: 10, kind: 'chest' });
    bag.items.push(rare);
    const order = { op: 'overclock', itemId: rare.id } as const;
    bag.currencies.redactions = 1;
    const forced = () => ({ type: 'workshop', order, token: previewWorkshop(bag, order).token }) as const;
    const commands = [
      [{ type: 'calibrate', itemId: frame.id }, 'proptable'],
      [forced, 'dubbing'],
      [{ type: 'socket', frameId: frame.id, gemId: 903 }, 'proptable'],
    ] as const;
    for (const [given, near] of commands) {
      const cmd = typeof given === 'function' ? given() : given;
      expect(applyEconomyCommand(cmd, ctx(sim, near)), cmd.type).toBe(true);
      expect(frame.value, cmd.type).toBe(computeValue(frame));
      expect(rare.value).toBe(computeValue(rare));
    }
  });

  test('Colour of each tier: the six tier colours', () => {
    expect(TIER_COLORS).toEqual({
      1: 0xe8e8e8,
      2: 0x36d96a,
      3: 0x3b8cff,
      4: 0xb455ff,
      5: 0xff8a1f,
      6: 0xff2442,
    });
  });
});
