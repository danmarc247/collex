import { describe, expect, test } from 'vitest';
import {
  applyEconomyCommand,
  type EconomyCtx,
  paintedCells,
  resocketCost,
  stripPaintCost,
} from '../../../src/sim/economy';
import { Paint } from '../../../src/sim/events';
import { conditionalSheet, generateItem, makeGem, sheet } from '../../../src/sim/items';
import type { Affix, EffectId, Item } from '../../../src/sim/items/types';
import { step } from '../../../src/sim/step';
import { damageEnemy, hurtPlayer, killEnemy } from '../../../src/sim/systems/combat';
import { refreshStats } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { paintGrid } from '../../../src/sim/systems/paint';
import { Corpse, Enemy, Health, Position, Run } from '../../../src/sim/traits';
import { ENEMY, PLAYER, SECOND_TAKE } from '../../../src/sim/tuning';
import {
  actions,
  hpOf,
  inv,
  invulnerable,
  must,
  ofType,
  placePlayer,
  player,
  playerPos,
  refSim,
  run,
  spawn,
} from './helpers';

const hit = { crit: false, dirX: 1, dirZ: 0, knockback: 0, stagger: 0 } as const;

function affix(id: string, stat: Affix['stat'], value: number): Affix {
  return { id, stat, value, paradox: false };
}

/** Equips a clean tier-1 weapon plus the given affixes in the weapon slot. */
function equipWith(sim: SimInternal, slot: 'weapon' | 'chest', affixes: Affix[]): Item {
  const i = inv(sim);
  const it = generateItem(sim.rng.loot, i, { tier: 1, level: 1, kind: slot });
  it.affixes = affixes;
  it.stats = {};
  i.equipped[slot] = it;
  refreshStats(sim);
  return it;
}

function tank(e: ReturnType<typeof spawn>): void {
  e.set(Health, { hp: 1e9, max: 1e9 });
}

describe('Conditional affixes', () => {
  test('Elite bonus only on elites', () => {
    const sim = refSim();
    equipWith(sim, 'weapon', [affix('dmg_vs_elites', 'damagePct', 12)]);
    expect(sim.p.stats.damagePct ?? 0).toBe(0);
    expect(sim.p.cond.dmg_vs_elites).toBe(12);
    const normal = spawn(sim, 'standin', 5, 5);
    const elite = spawn(sim, 'standin', 8, 8, { elite: true });
    tank(normal);
    tank(elite);
    expect(damageEnemy(sim, normal, 24, hit)).toBe(24);
    expect(damageEnemy(sim, elite, 24, hit)).toBe(26.9);
  });

  test('Elite bonus does not touch explosions', () => {
    const sim = refSim();
    equipWith(sim, 'weapon', [affix('dmg_vs_elites', 'damagePct', 12)]);
    const elite = spawn(sim, 'standin', 8, 8, { elite: true });
    tank(elite);
    expect(damageEnemy(sim, elite, 24, { dirX: 1, dirZ: 0, knockback: 0, stagger: 0 })).toBe(24);
  });

  test('Staggered target', () => {
    const sim = refSim();
    // 95 plus the base 5 percent makes every hit on a staggered target a crit.
    equipWith(sim, 'weapon', [affix('crit_vs_staggered', 'critPct', 95)]);
    expect(sim.p.stats.critPct ?? 0).toBe(0);
    const t = spawn(sim, 'standin', 5, 5);
    tank(t);
    let staggeredCrits = 0;
    let normalCrits = 0;
    for (let n = 0; n < 40; n++) {
      const E = must(t.get(Enemy));
      E.state = 'stagger';
      E.stagger = 0;
      t.set(Enemy, E);
      const before = sim.events.length;
      damageEnemy(sim, t, 10, { ...hit, crit: true });
      if (
        ofType(
          sim.events.slice(before).map((ev) => ({ tick: 0, ev })),
          'hit',
        )[0]?.ev.crit
      )
        staggeredCrits++;
      E.state = 'chase';
      t.set(Enemy, E);
      const b2 = sim.events.length;
      damageEnemy(sim, t, 10, { ...hit, crit: true });
      if (
        ofType(
          sim.events.slice(b2).map((ev) => ({ tick: 0, ev })),
          'hit',
        )[0]?.ev.crit
      )
        normalCrits++;
    }
    expect(staggeredCrits).toBe(40);
    expect(normalCrits).toBeLessThan(15);
  });

  test('Paint armour', () => {
    const sim = refSim();
    equipWith(sim, 'chest', [affix('armor_in_paint', 'armor', 100)]);
    expect(sim.p.stats.armor ?? 0).toBe(0);
    placePlayer(sim, 12.5, 12.5);
    const pe = player(sim);
    const dmg = () => {
      const h0 = hpOf(pe);
      hurtPlayer(sim, 20, 0, 0, 0, null);
      const d = h0 - hpOf(pe);
      pe.set(Health, { hp: h0, max: 100 });
      return d;
    };
    expect(dmg()).toBe(20);
    paintGrid(sim).cells[12 * sim.level.w + 12] = Paint.CRIMSON;
    expect(dmg()).toBe(10);
  });

  test('Dodge window', () => {
    const sim = refSim();
    equipWith(sim, 'chest', [affix('speed_after_dodge', 'moveSpeedPct', 50)]);
    expect(sim.p.stats.moveSpeedPct ?? 0).toBe(0);
    placePlayer(sim, 3, 12);
    run(sim, actions({ dodge: true }), 1);
    expect(sim.p.sinceDodge).toBe(0);
    run(sim, actions(), 118);
    expect(sim.p.sinceDodge).toBe(118);
    const inWindow = sim.p.sinceDodge < 120;
    run(sim, actions(), 3);
    expect(inWindow).toBe(true);
    expect(sim.p.sinceDodge).toBe(121);
    // After the window the top speed is the plain one.
    placePlayer(sim, 3, 12);
    run(sim, actions({ moveX: 1 }), 20);
    const x0 = playerPos(sim).x;
    run(sim, actions({ moveX: 1 }), 10);
    expect((playerPos(sim).x - x0) / (10 / 60)).toBeLessThanOrEqual(PLAYER.speed + 1e-6);
  });

  test('conditional sheet sums only gated affixes and leaves the HUD sheet whole', () => {
    const sim = refSim();
    const it = equipWith(sim, 'weapon', [
      affix('dmg_vs_elites', 'damagePct', 12),
      affix('pct_damage', 'damagePct', 5),
    ]);
    expect(conditionalSheet(inv(sim).equipped).dmg_vs_elites).toBe(12);
    expect(sheet({ ...inv(sim).equipped, weapon: it }).damagePct).toBe(17);
    expect(sim.p.stats.damagePct).toBe(5);
  });
});

describe('Prop Table services', () => {
  function ctxOf(sim: SimInternal): EconomyCtx {
    return {
      inv: inv(sim),
      stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 0, stimPrice: 0 },
      rng: sim.rng.loot,
      near: 'proptable',
      events: [],
      level: 1,
      friction: 0,
      paint: paintGrid(sim).cells,
    };
  }

  test('Strip Paint clears the floor for tape and keeps voids', () => {
    const sim = refSim();
    const g = paintGrid(sim).cells;
    for (let i = 0; i < 85; i++) g[300 + i] = Paint.CRIMSON;
    g[500] = Paint.VOID;
    const ctx = ctxOf(sim);
    expect(paintedCells(g)).toBe(85);
    expect(stripPaintCost(85)).toBe(6);
    ctx.inv.currencies.tape = 5;
    expect(applyEconomyCommand({ type: 'stripPaint' }, ctx)).toBe(false);
    expect(paintedCells(g)).toBe(85);
    ctx.inv.currencies.tape = 10;
    expect(applyEconomyCommand({ type: 'stripPaint' }, ctx)).toBe(true);
    expect(ctx.inv.currencies.tape).toBe(4);
    expect(paintedCells(g)).toBe(0);
    expect(g[500]).toBe(Paint.VOID);
    expect(ctx.events.some((e) => e.type === 'paintStripped' && e.cells === 85)).toBe(true);
    // Nothing left to strip: denied, tape kept.
    expect(applyEconomyCommand({ type: 'stripPaint' }, ctx)).toBe(false);
    expect(ctx.inv.currencies.tape).toBe(4);
  });

  test('Strip Paint needs the Prop Table', () => {
    const sim = refSim();
    const ctx = ctxOf(sim);
    ctx.near = 'merchant';
    paintGrid(sim).cells[300] = Paint.CRIMSON;
    ctx.inv.currencies.tape = 99;
    expect(applyEconomyCommand({ type: 'stripPaint' }, ctx)).toBe(false);
    expect(ctx.inv.currencies.tape).toBe(99);
  });

  test('Re-Socket rerolls the gems and spends tape', () => {
    const sim = refSim();
    const ctx = ctxOf(sim);
    const frame = generateItem(ctx.rng, ctx.inv, { tier: 5, level: 4, kind: 'weapon' });
    frame.sockets = {
      lens: makeGem(ctx.rng, ctx.inv, 'lens', 4, 3),
      cue: makeGem(ctx.rng, ctx.inv, 'cue', 4, 3),
    };
    ctx.inv.items.push(frame);
    const cost = resocketCost(frame);
    ctx.inv.currencies.tape = cost - 1;
    expect(applyEconomyCommand({ type: 'resocket', frameId: frame.id }, ctx)).toBe(false);
    const oldLens = frame.sockets.lens;
    ctx.inv.currencies.tape = cost + 2;
    expect(applyEconomyCommand({ type: 'resocket', frameId: frame.id }, ctx)).toBe(true);
    expect(ctx.inv.currencies.tape).toBe(2);
    expect(frame.sockets.lens).not.toBe(oldLens);
    expect(frame.sockets.lens?.kind).toBe('lens');
    expect(frame.sockets.cue?.kind).toBe('cue');
    expect(frame.sockets.lens?.level).toBe(4);
  });

  test('Re-Socket denies an empty frame', () => {
    const sim = refSim();
    const ctx = ctxOf(sim);
    const frame = generateItem(ctx.rng, ctx.inv, { tier: 5, level: 4, kind: 'weapon' });
    frame.sockets = { lens: null, cue: null };
    ctx.inv.items.push(frame);
    ctx.inv.currencies.tape = 99;
    expect(applyEconomyCommand({ type: 'resocket', frameId: frame.id }, ctx)).toBe(false);
    expect(ctx.inv.currencies.tape).toBe(99);
  });
});

describe('Second Take cue core', () => {
  function withSecondTake(sim: SimInternal, on = true): void {
    const i = inv(sim);
    const gem = makeGem(sim.rng.loot, i, 'cue', 1, 3, 'cue_second_take');
    const frame = generateItem(sim.rng.loot, i, { tier: 5, level: 1, kind: 'weapon' });
    frame.sockets = { lens: null, cue: on ? gem : null };
    i.equipped.weapon = frame;
    refreshStats(sim);
    expect(sim.p.effects.has('second_take' as EffectId)).toBe(on);
  }

  function killAndDissolve(sim: SimInternal, e: ReturnType<typeof spawn>) {
    killEnemy(sim, e, false);
    expect(e.has(Corpse)).toBe(true);
    return run(sim, actions(), ENEMY.corpseSteps + 1);
  }

  test('Slain trash returns as a stand-in', () => {
    const sim = refSim();
    withSecondTake(sim);
    placePlayer(sim, 2, 2);
    invulnerable(sim);
    const e = spawn(sim, 'runner', 18, 18);
    const log = killAndDissolve(sim, e);
    const back = ofType(log, 'standInSpawn');
    expect(back).toHaveLength(1);
    const s = sim.world.query(Enemy, Position).filter((x) => must(x.get(Enemy)).standIn);
    expect(s).toHaveLength(1);
    // It does nothing for a long time: no movement, no damage.
    const p0 = { ...must(s[0]?.get(Position)) };
    const hp = hpOf(player(sim));
    run(sim, actions(), 120);
    expect(must(s[0]?.get(Position))).toEqual(p0);
    expect(hpOf(player(sim))).toBe(hp);
  });

  test('Stand-in bursts into paint when touched', () => {
    const sim = refSim();
    withSecondTake(sim);
    placePlayer(sim, 2, 2);
    const e = spawn(sim, 'standin', 18.5, 18.5);
    killAndDissolve(sim, e);
    const kills = must(sim.world.query(Enemy).length) as number;
    expect(kills).toBe(1);
    const cells = () => paintGrid(sim).cells.reduce((n, c) => n + (c === Paint.CRIMSON ? 1 : 0), 0);
    const before = cells();
    placePlayer(sim, 18.5, 18.5 - (PLAYER.radius + 0.2));
    const log = run(sim, actions(), 1);
    expect(ofType(log, 'standInBurst')).toHaveLength(1);
    expect(cells()).toBeGreaterThan(before);
    expect(sim.world.query(Enemy)).toHaveLength(0);
    expect(SECOND_TAKE.burstRadius).toBeGreaterThan(0);
  });

  test('Stand-ins burst when hit and give no kill credit or loot', () => {
    const sim = refSim();
    withSecondTake(sim);
    placePlayer(sim, 2, 2);
    const e = spawn(sim, 'drone', 18, 18);
    killAndDissolve(sim, e);
    const killsBefore = must(sim.world.get(Run)).kills;
    const s = sim.world.query(Enemy).filter((x) => must(x.get(Enemy)).standIn)[0];
    if (!s) throw new Error('no stand-in');
    expect(damageEnemy(sim, s, 50, hit)).toBe(0);
    expect(must(sim.world.get(Run)).kills).toBe(killsBefore);
    expect(sim.world.query(Enemy)).toHaveLength(0);
  });

  test('Stand-ins return once', () => {
    const sim = refSim();
    withSecondTake(sim);
    placePlayer(sim, 2, 2);
    killAndDissolve(sim, spawn(sim, 'standin', 18, 18));
    const s = sim.world.query(Enemy)[0];
    if (!s) throw new Error('no stand-in');
    damageEnemy(sim, s, 50, hit);
    expect(sim.world.query(Corpse)).toHaveLength(0);
    run(sim, actions(), ENEMY.corpseSteps + 1);
    expect(sim.world.query(Enemy)).toHaveLength(0);
  });

  test('Elites and heavy enemies do not return', () => {
    const sim = refSim();
    withSecondTake(sim);
    placePlayer(sim, 2, 2);
    killAndDissolve(sim, spawn(sim, 'standin', 18, 18, { elite: true }));
    killAndDissolve(sim, spawn(sim, 'enforcer', 16, 18));
    expect(sim.world.query(Enemy)).toHaveLength(0);
  });

  test('Without the cue nothing returns', () => {
    const sim = refSim();
    withSecondTake(sim, false);
    placePlayer(sim, 2, 2);
    killAndDissolve(sim, spawn(sim, 'standin', 18, 18));
    expect(sim.world.query(Enemy)).toHaveLength(0);
    step(sim, actions());
  });
});
