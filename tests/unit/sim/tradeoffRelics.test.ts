/** Spec signature-tradeoffs: Returning Shot Visor, Contagious Decoy Coat, Undertow Hammer and Second Blast Badge in play. */
import type { Entity } from 'koota';
import { describe, expect, test } from 'vitest';
import type { EffectId } from '../../../src/sim/items/types';
import { Tile } from '../../../src/sim/level';
import type { EnemyKind } from '../../../src/sim/level/schema';
import { getEnemyAilmentState } from '../../../src/sim/systems/ailmentCombos';
import { COMBO_DETONATION_DEFS } from '../../../src/sim/systems/ailmentCombos/definitions.data';
import { applyAilmentBuildup, getAilmentState } from '../../../src/sim/systems/ailments';
import { applyCombatAilmentToEnemy } from '../../../src/sim/systems/combat';
import { loadLevel } from '../../../src/sim/systems/flow';
import { TRADEOFF_RULES as RULES } from '../../../src/sim/systems/relics/tradeoffs/tuning.data';
import { setSupportRole } from '../../../src/sim/systems/supportRoles';
import { cellAt } from '../../../src/sim/world/nav';
import { Decoy, Enemy, Health, Player, Position, Projectile, Run } from '../../../src/sim/world/traits';
import {
  actions,
  equipWeapon,
  invulnerable,
  type Logged,
  must,
  placePlayer,
  player,
  playerPos,
  playerRec,
  refSim,
  run,
  runState,
  spawn,
  tick,
} from './helpers';

type Sim = ReturnType<typeof refSim>;
type Weapon = Parameters<typeof equipWeapon>[1];
const HOME = { x: 12, z: 12 };

function arena(effects: readonly EffectId[], weapon: Weapon = 'halberd'): Sim {
  const sim = refSim();
  equipWeapon(sim, weapon);
  placePlayer(sim, HOME.x, HOME.z);
  // Level 3 opens the combos in every Zone.
  sim.world.set(Run, { ...runState(sim), level: 3 });
  for (const effect of effects) sim.p.effects.add(effect);
  sim.p.stats.critPct = -1000;
  return sim;
}

/** Too tough to die; it does not attack. */
function dummy(sim: Sim, x: number, z: number, elite = false, kind: EnemyKind = 'standin'): Entity {
  const e = spawn(sim, kind, x, z, { pack: 100 + Math.round(x * 50 + z), awake: true, elite });
  e.set(Health, { hp: 1e6, max: 1e6 });
  e.set(Enemy, { ...must(e.get(Enemy)), attackCooldown: 1e6 });
  return e;
}
const at = (e: Entity) => ({ ...must(e.get(Position)) });
const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const acts = (log: Logged[], effect: EffectId) =>
  log.filter(({ ev }) => ev.type === 'relic' && ev.effect === effect);
const hits = (log: Logged[], e: Entity) =>
  log.flatMap(({ ev, tick: t }) =>
    ev.type === 'hit' && ev.target === (e as number) ? [{ t, amount: ev.amount }] : [],
  );
const aimed = (to: { x: number; z: number }, a: Parameters<typeof actions>[0] = {}) =>
  actions({ aimX: to.x, aimZ: to.z, ...a });
const attack = (sim: Sim, to: { x: number; z: number }, rest: number, each?: (i: number) => void) => [
  ...run(sim, aimed(to, { attack: true }), 1),
  ...run(sim, aimed(to), rest, each),
];

describe('Returning Shot Visor', () => {
  const NORTH = { x: HOME.x, z: HOME.z + 9 };

  // Scenario: Returning Shot Visor
  test('each pass deals 70 % damage: once on the way out, once on the way back', () => {
    const shots = (effects: EffectId[]) => {
      const sim = arena(effects, 'rifle');
      invulnerable(sim);
      // An elite is not pushed far, so both passes meet it.
      const target = dummy(sim, HOME.x, HOME.z + 4, true);
      return hits(attack(sim, NORTH, 150), target);
    };
    const [plain, ...more] = shots([]);
    expect(more).toEqual([]);
    const passes = shots(['dead_channel']);
    expect(passes).toHaveLength(2);
    // Armour takes the same fixed amount off every hit, so compare within its reach.
    for (const pass of passes) {
      expect(pass.amount / must(plain).amount).toBeGreaterThan(0.6);
      expect(pass.amount / must(plain).amount).toBeLessThan(0.75);
    }
    expect(must(passes[1]).t).toBeGreaterThan(must(passes[0]).t);
  });

  test('a shot comes back once and ends at the player', () => {
    const sim = arena(['dead_channel'], 'shotgun');
    let back = 0;
    const log = attack(sim, NORTH, 120, () => {
      for (const e of sim.world.query(Projectile, Position)) if (gap(at(e), playerPos(sim)) < 1.2) back++;
    });
    expect(back).toBeGreaterThan(0);
    expect(acts(log, 'dead_channel').length).toBeGreaterThan(0);
    expect(sim.world.query(Projectile).length).toBe(0);
    expect(sim.projExtra.size).toBe(0);
  });

  test('the way back does not strike the enemy the shot was spent on', () => {
    const sim = arena(['dead_channel'], 'shotgun');
    invulnerable(sim);
    const target = dummy(sim, HOME.x, HOME.z + 3, true);
    const log = attack(sim, NORTH, 90);
    const first = must(hits(log, target)[0]).t;
    // Nine pellets land within a few steps; none of them lands again on the return.
    expect(hits(log, target).length).toBeLessThanOrEqual(9);
    expect(hits(log, target).every(({ t }) => t - first < 6)).toBe(true);
  });

  // Scenario: One return
  test('a returning shot is no weapon hit: no other relic, no second return', () => {
    const others: EffectId[] = ['opposite_poles', 'uv_reserve', 'load_bearing_line', 'static_debt'];
    const sim = arena(['dead_channel', 'return_angle', ...others], 'rifle');
    invulnerable(sim);
    const log = run(sim, aimed(NORTH, { attack: true }), 1);
    const turn = () => acts(log, 'dead_channel')[0]?.ev;
    for (let i = 0; i < 120 && !turn(); i++) log.push(...run(sim, aimed(NORTH), 1));
    const from = must(turn());
    if (from.type !== 'relic') throw Error('Missing turn');
    expect(acts(log, 'return_angle').length).toBeGreaterThan(0);
    const before = playerRec(sim).staticDebt;
    // On the way back: the shot never met it before.
    const target = dummy(sim, (from.x + HOME.x) / 2, (from.z + HOME.z) / 2);
    const rest = run(sim, aimed(NORTH), 120);
    expect(hits(rest, target)).toHaveLength(1);
    for (const effect of others) expect(acts(rest, effect), effect).toEqual([]);
    expect(acts(rest, 'dead_channel')).toEqual([]);
    expect(playerRec(sim).staticDebt).toBe(before);
  });

  test('melee swings are unchanged, and standing still pulls nobody', () => {
    const sim = arena(['dead_channel']);
    invulnerable(sim);
    run(sim, actions(), 70);
    const e = dummy(sim, HOME.x + 4, HOME.z);
    const from = at(e);
    const log = run(sim, actions({ skill1: true }), 1);
    expect(acts(log, 'dead_channel')).toEqual([]);
    expect(gap(at(e), from)).toBeLessThan(0.3);
  });
});

describe('Contagious Decoy Coat', () => {
  const ail = (sim: Sim, id: 'burn' | 'poison' | 'shock', remaining: number, stacks = 1) =>
    Object.assign(getAilmentState(sim)[id], {
      active: true,
      stacks,
      remainingSteps: remaining,
      tickTimer: remaining + 1,
    });
  const dodge = (sim: Sim) => run(sim, actions({ dodge: true, moveZ: 1 }), 1);
  const decoys = (sim: Sim) => [...sim.world.query(Decoy)].map((e) => ({ ...must(e.get(Decoy)) }));

  test('the decoy carries the active ailments and stands as long as the longest of them', () => {
    const sim = arena(['borrowed_skin']);
    ail(sim, 'poison', 150);
    ail(sim, 'shock', 60);
    run(sim, actions(), 1);
    dodge(sim);
    expect(decoys(sim)).toHaveLength(1);
    expect(must(decoys(sim)[0]).ailments).toBe(2 + 4);
    run(sim, actions(), 70);
    expect(must(decoys(sim)[0]).ailments).toBe(2);
    run(sim, actions(), 85);
    expect(decoys(sim)).toEqual([]);
  });

  // Scenario: Sick decoy
  test('an enemy at the decoy catches them for the time that is left; the player keeps them', () => {
    const sim = arena(['borrowed_skin']);
    invulnerable(sim);
    const foe = dummy(sim, HOME.x + 1.2, HOME.z);
    const far = dummy(sim, HOME.x - 7, HOME.z);
    ail(sim, 'poison', 150);
    run(sim, actions(), 1);
    const log = [...dodge(sim), ...run(sim, actions(), 10)];
    const slot = getEnemyAilmentState(sim, foe).slots.poison;
    expect(slot.active).toBe(true);
    expect(slot.remainingSteps).toBeLessThanOrEqual(150);
    expect(slot.remainingSteps).toBeGreaterThan(130);
    expect(getEnemyAilmentState(sim, far).slots.poison.active).toBe(false);
    expect(getAilmentState(sim).poison.active).toBe(true);
    expect(log.some(({ ev }) => ev.type === 'ailmentCombo')).toBe(false);
  });

  // Scenario: Nothing to carry
  test('no ailment, no decoy; a new dodge replaces the old one', () => {
    const sim = arena(['borrowed_skin']);
    expect(acts(dodge(sim), 'borrowed_skin')).toEqual([]);
    expect(decoys(sim)).toEqual([]);
    run(sim, actions(), 60);
    ail(sim, 'poison', 280);
    dodge(sim);
    run(sim, actions(), 60);
    dodge(sim);
    expect(decoys(sim)).toHaveLength(1);
  });

  test('a burn that the dodge itself puts out still goes on the decoy', () => {
    const sim = arena(['borrowed_skin']);
    ail(sim, 'burn', 100);
    run(sim, actions(), 1);
    dodge(sim);
    expect(getAilmentState(sim).burn.active).toBe(false);
    expect(must(decoys(sim)[0]).ailments).toBe(1);
  });

  test('catching a second ailment from the decoy sets off no combo', () => {
    const sim = arena(['borrowed_skin']);
    invulnerable(sim);
    const foe = dummy(sim, HOME.x + 1.2, HOME.z);
    applyCombatAilmentToEnemy(sim, foe, 'shock', 100, { secondary: true });
    applyAilmentBuildup(sim, 'burn', 1000);
    run(sim, actions(), 1);
    const log = [...dodge(sim), ...run(sim, actions(), 20)];
    const { slots } = getEnemyAilmentState(sim, foe);
    expect([slots.burn.active, slots.shock.active]).toEqual([true, true]);
    expect(log.some(({ ev }) => ev.type === 'ailmentCombo')).toBe(false);
  });
});

describe('Undertow Hammer', () => {
  const swings = (sim: Sim, n: number, each?: (i: number) => void) => {
    const log: Logged[] = [];
    for (let i = 0; i < 400 && log.filter(({ ev }) => ev.type === 'swing').length < n; i++) {
      each?.(i);
      log.push(...run(sim, aimed({ x: HOME.x, z: HOME.z + 3 }, { attack: true }), 1));
    }
    return log;
  };

  // Scenario: Third strike
  test('only the third strike pulls normal enemies within 5 m by 2 m; elites and turrets stay', () => {
    const sim = arena(['negative_space']);
    invulnerable(sim);
    const near = dummy(sim, HOME.x + 4.4, HOME.z);
    const far = dummy(sim, HOME.x - 7, HOME.z);
    const elite = dummy(sim, HOME.x, HOME.z - 4.4, true);
    const turret = dummy(sim, HOME.x - 4.4, HOME.z, false, 'drone');
    setSupportRole(sim, turret, 'turret');
    const all = [near, far, elite, turret];
    const spots = all.map(at);
    const back = () => {
      all.forEach((e, i) => {
        e.set(Position, { ...must(spots[i]) });
      });
    };
    expect(acts(swings(sim, 2, back), 'negative_space')).toEqual([]);
    const log = swings(sim, 1, back);
    expect(acts(log, 'negative_space')).toHaveLength(1);
    const moved = all.map((e, i) => gap(at(e), must(spots[i])));
    expect(must(moved[0])).toBeGreaterThan(1.7);
    expect(must(moved[0])).toBeLessThan(2.3);
    for (const d of moved.slice(1)) expect(d).toBeLessThan(0.3);
  });

  // Scenario: Out of energy
  test('each strike costs energy; a strike that cannot pay still lands but does not count', () => {
    const energy = (effects: EffectId[], full: number) => {
      const sim = arena(effects);
      invulnerable(sim);
      const target = dummy(sim, HOME.x, HOME.z + 1.5, true);
      const log = swings(sim, 3, () => {
        player(sim).set(Player, { ...playerRec(sim), energy: full });
      });
      return { left: playerRec(sim).energy, log, target };
    };
    const plain = energy([], 50);
    const relic = energy(['negative_space'], 50);
    expect(plain.left - relic.left).toBeCloseTo(RULES.space.energy);
    expect(acts(relic.log, 'negative_space')).toHaveLength(1);
    const empty = energy(['negative_space'], 0);
    expect(hits(empty.log, empty.target).length).toBe(3);
    expect(acts(empty.log, 'negative_space')).toEqual([]);
    expect(empty.left).toBeGreaterThanOrEqual(0);
  });

  test('the echo of Mirror Strike Hammer is no strike: it costs nothing and does not count', () => {
    const sim = arena(['negative_space', 'mirror_clause']);
    invulnerable(sim);
    dummy(sim, HOME.x, HOME.z + 1.5, true);
    const log = swings(sim, 7);
    const pulls = acts(log, 'negative_space');
    const own = log.filter(({ ev }) => ev.type === 'swing');
    const echoes = new Set(acts(log, 'mirror_clause').map((l) => l.tick));
    expect(echoes.size).toBeGreaterThan(0);
    const strikes = own.filter((l) => !echoes.has(l.tick));
    expect(pulls.map((l) => l.tick)).toEqual(strikes.filter((_, i) => i % 3 === 2).map((l) => l.tick));
  });
});

describe('Second Blast Badge', () => {
  /** A burning enemy takes shock: Overload goes off in the next moment. */
  function detonate(sim: Sim): { host: Entity; other: Entity; log: Logged[] } {
    const host = dummy(sim, HOME.x + 5, HOME.z);
    const other = dummy(sim, HOME.x + 6.5, HOME.z);
    applyCombatAilmentToEnemy(sim, host, 'burn', 100, { secondary: true });
    applyCombatAilmentToEnemy(sim, host, 'shock', 100);
    expect(getEnemyAilmentState(sim, host).comboCooldowns.overload).toBeGreaterThan(0);
    return { host, other, log: [] };
  }

  // Scenario: Signature effects in play
  test('one half-strength echo occurs 42 ticks later and no echo follows it', () => {
    const sim = arena(['fault_memory']);
    const start = tick(sim);
    const { host, other } = detonate(sim);
    const log = run(sim, actions(), 300);
    const echo = acts(log, 'fault_memory');
    expect(echo.map((l) => l.tick)).toEqual([start + 42]);
    expect(log.some(({ ev }) => ev.type === 'ailmentCombo')).toBe(false);
    const half = COMBO_DETONATION_DEFS.overload.baseDamage / 2;
    for (const e of [host, other]) expect(hits(log, e)).toEqual([{ t: start + 42, amount: half }]);
  });

  test('without the relic nothing repeats', () => {
    const sim = arena([]);
    const { host } = detonate(sim);
    const log = run(sim, actions(), 120);
    expect(acts(log, 'fault_memory')).toEqual([]);
    expect(hits(log, host)).toEqual([]);
  });

  test('the echo stays at the place of the detonation, also when its enemy is gone', () => {
    const sim = arena(['fault_memory']);
    const { host, other } = detonate(sim);
    host.destroy();
    const log = run(sim, actions(), 60);
    expect(acts(log, 'fault_memory')).toHaveLength(1);
    expect(hits(log, other)).toHaveLength(1);
  });
});

describe('leaving a Zone', () => {
  // Scenario: Leaving a Zone
  test('nothing pending survives: no echo, no decoy, no returning shot, no counted strike', () => {
    const sim = arena(['fault_memory', 'borrowed_skin', 'dead_channel', 'negative_space'], 'rifle');
    const host = dummy(sim, HOME.x + 5, HOME.z);
    applyCombatAilmentToEnemy(sim, host, 'burn', 100, { secondary: true });
    applyCombatAilmentToEnemy(sim, host, 'shock', 100);
    applyAilmentBuildup(sim, 'poison', 1000);
    run(sim, actions(), 1);
    run(sim, actions({ dodge: true, moveZ: 1 }), 1);
    expect(sim.world.query(Decoy).length).toBe(1);
    loadLevel(sim, 'reference', 0);
    expect(sim.world.query(Decoy).length).toBe(0);
    const log = run(sim, actions(), 60);
    for (const effect of ['fault_memory', 'borrowed_skin', 'dead_channel', 'negative_space'] as const)
      expect(acts(log, effect), effect).toEqual([]);
  });
});

test('all four together: one action sets off each at most once and none sets off another', () => {
  const sim = arena(['dead_channel', 'borrowed_skin', 'negative_space', 'fault_memory'], 'rifle');
  invulnerable(sim);
  for (let i = 0; i < 8; i++) dummy(sim, HOME.x - 1.4 + i * 0.4, HOME.z + 4, i % 2 === 0);
  applyAilmentBuildup(sim, 'poison', 1000);
  const log = attack(sim, { x: HOME.x, z: HOME.z + 9 }, 240);
  expect(acts(log, 'dead_channel').length).toBeLessThanOrEqual(1);
  for (const effect of ['borrowed_skin', 'negative_space', 'fault_memory'] as const)
    expect(acts(log, effect), effect).toEqual([]);
  expect(sim.level.tiles[cellAt(sim.nav, playerPos(sim).x, playerPos(sim).z)]).not.toBe(Tile.WALL);
});
