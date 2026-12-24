/** Spec boss-signature-relics, requirements "Behaviour, not only numbers" and "Relics of Sector I". */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Entity } from 'koota';
import { describe, expect, test } from 'vitest';
import { EFFECT_TEXT } from '../../../src/sim/items/flavor';
import { SIGNATURE_RELICS } from '../../../src/sim/items/signatureRelics.data';
import type { EffectId } from '../../../src/sim/items/types';
import type { EnemyKind } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import { killEnemy } from '../../../src/sim/systems/combat';
import { splatBlob } from '../../../src/sim/systems/paint';
import { lineStep } from '../../../src/sim/systems/relics/loadBearingLine';
import { RELIC_RULES } from '../../../src/sim/systems/relics/tuning';
import { getSkillLoadout } from '../../../src/sim/systems/skills';
import { Paint } from '../../../src/sim/world/events';
import {
  Decoy,
  Enemy,
  Health,
  Player,
  Position,
  PrevPosition,
  Projectile,
  Velocity,
} from '../../../src/sim/world/traits';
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
  spawn,
} from './helpers';

type Sim = ReturnType<typeof refSim>;

const HOME = { x: 12, z: 12 };

/** Reference arena with one effect active (or none), as if the item were worn. */
function arena(effect: EffectId | null, weapon: Parameters<typeof equipWeapon>[1] = 'halberd'): Sim {
  const sim = refSim();
  equipWeapon(sim, weapon);
  placePlayer(sim, HOME.x, HOME.z);
  if (effect) sim.p.effects.add(effect);
  return sim;
}

/** An enemy that neither dies nor walks far. */
function dummy(
  sim: Sim,
  x: number,
  z: number,
  o: Parameters<typeof spawn>[4] = {},
  kind: EnemyKind = 'enforcer',
): Entity {
  const e = spawn(sim, kind, x, z, { pack: 100 + Math.round(x * 50 + z), awake: true, ...o });
  e.set(Health, { hp: 1e6, max: 1e6 });
  return e;
}

const relicEvents = (log: Logged[], effect: EffectId) =>
  log.filter(({ ev }) => ev.type === 'relic' && ev.effect === effect);
const hitsOn = (log: Logged[], e: Entity) =>
  log.flatMap(({ ev }) => (ev.type === 'hit' && ev.target === (e as number) ? [ev] : []));
const stateOf = (e: Entity) => must(e.get(Enemy)).state;
const setPlayer = (sim: Sim, o: Partial<ReturnType<typeof playerRec>>) =>
  player(sim).set(Player, { ...playerRec(sim), ...o });

/** Swings until the third hit of the combo and its echo are over. */
const fullCombo = (sim: Sim) => run(sim, actions({ attack: true, aimX: HOME.x, aimZ: HOME.z + 3 }), 115);

/** The dodge goes in +z. */
const dodge = (sim: Sim) => [
  ...run(sim, actions({ dodge: true, moveZ: 1 }), 1),
  ...run(sim, actions({ moveZ: 1 }), 20),
];

function castAt(sim: Sim, enemies: number): Logged[] {
  const pos = playerPos(sim);
  for (let i = 0; i < enemies; i++) dummy(sim, pos.x - 0.6 + i * 0.4, pos.z + 1.5);
  setPlayer(sim, { energy: 100 });
  const slot = getSkillLoadout(sim).slots[0];
  slot.charges = slot.maxCharges = 1;
  slot.rechargeSteps = slot.cooldownSteps = 0;
  const aim = { aimX: pos.x, aimZ: pos.z + 2 };
  return [...run(sim, actions({ skill1: true, ...aim }), 1), ...run(sim, actions(aim), 60)];
}

function fireAt(sim: Sim, target: Entity, vx = 0, vz = 30): Logged[] {
  const { x, z } = must(target.get(Position));
  sim.p.stats.critPct = 100;
  const e = sim.world.spawn(
    Projectile({ kind: 'round', fromPlayer: true, damage: 1, ttl: 30, radius: 0.2, crit: false }),
    Position({ x: x - vx / 60, z: z - vz / 60 }),
    Velocity({ x: vx, z: vz }),
  );
  const log = run(sim, actions(), 1);
  expect(sim.world.has(e)).toBe(false);
  return log;
}

/** An enemy shot that reaches the player in the next step. Returns true when it did damage. */
function shotLands(sim: Sim): boolean {
  const { x, z } = playerPos(sim);
  sim.world.spawn(
    Projectile({ kind: 'zap', fromPlayer: false, damage: 5, ttl: 30, radius: 0.2, crit: false }),
    Position({ x, z: z - 0.5 }),
    Velocity({ x: 0, z: 30 }),
  );
  return hitsOn(run(sim, actions(), 1), player(sim)).length > 0;
}

const lose = (sim: Sim, share: number) => {
  const h = must(player(sim).get(Health));
  player(sim).set(Health, { max: h.max, hp: h.hp - h.max * share });
  return run(sim, actions(), 1);
};
const refill = (sim: Sim) => {
  const { max } = must(player(sim).get(Health));
  player(sim).set(Health, { hp: max, max });
};

/** What makes each effect act. Returns the log of the trigger. */
const TRIGGER: Partial<Record<EffectId, (sim: Sim) => Logged[]>> = {
  mirror_clause: fullCombo,
  blot_treads: (sim) => {
    splatBlob(sim, HOME.x, HOME.z + 1, 1, Paint.CRIMSON);
    dummy(sim, HOME.x + 0.8, HOME.z + 3);
    return dodge(sim);
  },
  feedback_loop: (sim) => castAt(sim, 4),
  dead_channel: (sim) => {
    run(sim, actions(), 61);
    return castAt(sim, 1);
  },
  load_bearing_line: (sim) => fireAt(sim, dummy(sim, HOME.x, HOME.z + 5)),
  blueprint_harness: (sim) => {
    run(sim, actions(), 1);
    return lose(sim, 0.35);
  },
  second_take: (sim) => {
    const log: Logged[] = [];
    const e = spawn(sim, 'standin', HOME.x + 6, HOME.z);
    // Killed inside the step, by a barrel or a hit: here by a shot.
    e.set(Health, { hp: 1, max: 22 });
    log.push(...fireAt(sim, e));
    return log;
  },
  sodium_overdrive: (sim) => fireAt(sim, dummy(sim, HOME.x, HOME.z + 5)),
};

describe('Every relic acts', () => {
  test.each(Object.entries(TRIGGER) as [EffectId, (sim: Sim) => Logged[]][])(
    '%s: its event appears with it and not without it',
    (effect, trigger) => {
      const weapon = effect === 'load_bearing_line' ? 'rifle' : 'halberd';
      expect(relicEvents(trigger(arena(null, weapon)), effect)).toEqual([]);
      expect(relicEvents(trigger(arena(effect, weapon)), effect).length).toBeGreaterThan(0);
    },
  );

  // Those of Sectors II to IV: sectorRelics.test.ts.
  test('the table covers all signature relics of Sector I', () => {
    for (const r of SIGNATURE_RELICS.slice(0, 6)) expect(TRIGGER[r.effect], r.id).toBeDefined();
  });
});

test('No empty promise: combat, skills or relic code reads every effect id', () => {
  const root = join(process.cwd(), 'src/sim/systems');
  const source = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.ts'))
    .map((f) => readFileSync(join(root, f), 'utf8'))
    .join('\n');
  const unread = Object.keys(EFFECT_TEXT).filter((id) => !source.includes(`.has('${id}')`));
  expect(unread).toEqual([]);
});

test('Mirror Clause: the third hit strikes in front and behind, the repeat for half damage', () => {
  const sim = arena('mirror_clause');
  invulnerable(sim);
  sim.p.stats.critPct = -1000;
  // Stand-ins have no armour, which would take a fixed amount off both hits.
  const front = dummy(sim, HOME.x, HOME.z + 1.6, {}, 'standin');
  const back = dummy(sim, HOME.x, HOME.z - 1.6, {}, 'standin');
  const log = fullCombo(sim);
  const echoAt = must(relicEvents(log, 'mirror_clause')[0]).tick;
  const swings = log.flatMap(({ tick: t, ev }) => (ev.type === 'swing' ? [{ t, angle: ev.angle }] : []));
  const third = must(swings.find((s) => s.t === echoAt - RELIC_RULES.mirror.delaySteps));
  const echo = must(swings.find((s) => s.t === echoAt));
  expect(Math.cos(echo.angle - third.angle)).toBeCloseTo(-1);
  for (const e of [front, back]) {
    const at = (t: number) =>
      hitsOn(
        log.filter((l) => l.tick === t),
        e,
      ).map((h) => h.amount);
    const [full] = at(third.t);
    const [half] = at(echo.t);
    expect(must(half) / must(full)).toBeCloseTo(0.5, 2);
  }
});

describe('Blot Treads', () => {
  const setup = (paint: boolean) => {
    const sim = arena('blot_treads');
    if (paint) splatBlob(sim, HOME.x, HOME.z + 1, 1, Paint.CRIMSON);
    const near = dummy(sim, HOME.x + 1.2, HOME.z + 3);
    const far = dummy(sim, HOME.x + 3, HOME.z + 3);
    const elite = dummy(sim, HOME.x - 1.2, HOME.z + 3, { elite: true });
    const staggered = new Set<Entity>();
    run(sim, actions({ dodge: true, moveZ: 1 }), 1);
    run(sim, actions({ moveZ: 1 }), 20, () => {
      for (const e of [near, far, elite]) if (stateOf(e) === 'stagger') staggered.add(e);
    });
    return { near, staggered };
  };

  test('staggers only the normal enemy within reach of the path', () => {
    const { near, staggered } = setup(true);
    expect([...staggered]).toEqual([near]);
  });

  test('does nothing on a clean floor', () => {
    expect(setup(false).staggered.size).toBe(0);
  });
});

test('Feedback Loop: only a cast that hits 4 enemies halves the remaining cooldown', () => {
  const remaining = (effect: EffectId | null, enemies: number) => {
    const sim = arena(effect);
    invulnerable(sim);
    castAt(sim, enemies);
    return getSkillLoadout(sim).slots[0].rechargeSteps;
  };
  expect(remaining('feedback_loop', 3)).toBe(remaining(null, 3));
  expect(remaining('feedback_loop', 4)).toBeLessThan(remaining(null, 4) * 0.7);
});

test('Dead Channel: pulls normal enemies within 5 m by 2 m, only after 60 still steps', () => {
  const moved = (stillFor: number) => {
    const sim = arena('dead_channel');
    invulnerable(sim);
    run(sim, actions(), stillFor);
    const spots = [dummy(sim, HOME.x + 4, HOME.z), dummy(sim, HOME.x - 7, HOME.z)];
    const elite = dummy(sim, HOME.x, HOME.z - 4, { elite: true });
    const all = [...spots, elite];
    const before = all.map((e) => must(e.get(Position)));
    step(sim, actions({ skill1: true }));
    return all.map((e, i) => {
      const a = must(e.get(Position));
      const b = must(before[i]);
      return Math.hypot(a.x - b.x, a.z - b.z);
    });
  };
  const [near, far, elite] = moved(61);
  expect(near).toBeGreaterThan(1.8);
  expect(near).toBeLessThan(2.2);
  expect(far).toBeLessThan(0.2);
  expect(elite).toBeLessThan(0.2);
  expect(Math.max(...moved(20))).toBeLessThan(0.2);
});

test('Load-Bearing Line: staggers each normal enemy that crosses it once, for 120 steps', () => {
  const sim = arena('load_bearing_line', 'rifle');
  invulnerable(sim);
  fireAt(sim, dummy(sim, HOME.x, HOME.z + 8, { elite: true }));
  /** The player stands east or west of the line, so the walkers have to cross it. */
  const chase = (dx: number, steps: number) => {
    placePlayer(sim, HOME.x + dx, HOME.z + 4);
    const log = relicEvents(run(sim, actions(), steps), 'load_bearing_line');
    return log.filter(({ ev }) => ev.type === 'relic' && !ev.line).length;
  };
  const walker = dummy(sim, HOME.x - 0.3, HOME.z + 4);
  expect(chase(5, 40)).toBe(1);
  expect(stateOf(walker)).toBe('stagger');
  const elite = dummy(sim, HOME.x + 0.1, HOME.z + 2.5, { elite: true });
  elite.set(PrevPosition, { x: HOME.x - 0.1, z: HOME.z + 2.5 });
  lineStep(sim);
  expect(stateOf(elite)).not.toBe('stagger');
  elite.destroy();
  walker.set(Enemy, { ...must(walker.get(Enemy)), state: 'chase', stateSteps: 0 });
  walker.set(Position, { x: HOME.x + 0.3, z: HOME.z + 4 });
  expect(chase(-5, 40)).toBe(0);
  expect(must(walker.get(Position)).x).toBeLessThan(HOME.x);
  run(sim, actions(), 40);
  const late = dummy(sim, HOME.x + 0.3, HOME.z + 4);
  expect(chase(-5, 40)).toBe(0);
  expect(must(late.get(Position)).x).toBeLessThan(HOME.x);
});

describe('Blueprint Harness', () => {
  test('blocks shots for 90 steps after the first heavy loss, not after one 300 steps later', () => {
    const sim = arena('blueprint_harness');
    run(sim, actions(), 1);
    expect(shotLands(sim)).toBe(true);
    refill(sim);
    run(sim, actions(), 61);
    lose(sim, 0.15);
    run(sim, actions(), 30);
    expect(relicEvents(lose(sim, 0.16), 'blueprint_harness')).toHaveLength(1);
    refill(sim);
    expect(shotLands(sim)).toBe(false);
    run(sim, actions(), 88);
    expect(shotLands(sim)).toBe(false);
    expect(shotLands(sim)).toBe(true);
    run(sim, actions(), 210);
    refill(sim);
    run(sim, actions(), 1);
    expect(relicEvents(lose(sim, 0.35), 'blueprint_harness')).toEqual([]);
    expect(shotLands(sim)).toBe(true);
  });

  test('losses spread over more than 60 steps do not count together', () => {
    const sim = arena('blueprint_harness');
    run(sim, actions(), 1);
    lose(sim, 0.2);
    run(sim, actions(), 61);
    expect(relicEvents(lose(sim, 0.2), 'blueprint_harness')).toEqual([]);
  });
});

describe('Effects that were only promised', () => {
  test('Static Debt charges any weapon and speeds up a baton', () => {
    const debt = (effect: EffectId | null, weapon: 'halberd' | 'baton') => {
      const sim = arena(effect, weapon);
      invulnerable(sim);
      dummy(sim, HOME.x, HOME.z + 1.4);
      run(sim, actions({ attack: true, aimX: HOME.x, aimZ: HOME.z + 3 }), 18);
      return playerRec(sim).staticDebt;
    };
    const { perHit } = RELIC_RULES.staticDebt;
    expect(debt(null, 'halberd')).toBe(0);
    expect(debt('static_debt', 'halberd')).toBe(perHit);
    // Two baton hits land in the same time.
    expect(debt('static_debt', 'baton')).toBe(debt(null, 'baton') + 2 * perHit);
  });

  test('Relic with a shotgun: several pellets on one enemy in one step charge 8 once', () => {
    const sim = arena('static_debt', 'shotgun');
    invulnerable(sim);
    const target = dummy(sim, HOME.x, HOME.z + 1.2);
    const log: Logged[] = [];
    for (let i = 0; i < 40 && hitsOn(log, target).length === 0; i++)
      log.push(...run(sim, actions({ attack: true, aimX: HOME.x, aimZ: HOME.z + 3 }), 1));
    expect(hitsOn(log, target).length).toBeGreaterThan(1);
    expect(playerRec(sim).staticDebt).toBe(8);
  });

  test('Static Debt: a shot that fills the charge detonates it', () => {
    const sim = arena('static_debt', 'rifle');
    invulnerable(sim);
    setPlayer(sim, { staticDebt: 95 });
    const log = fireAt(sim, dummy(sim, HOME.x, HOME.z + 3));
    expect(log.filter((l) => l.ev.type === 'static')).toHaveLength(1);
    expect(playerRec(sim).staticDebt).toBe(0);
  });

  test('Afterimage: slain trash leaves one decoy that bursts into paint', () => {
    const sim = arena('second_take');
    invulnerable(sim);
    const log = must(TRIGGER.second_take)(sim);
    expect(relicEvents(log, 'second_take')).toHaveLength(1);
    expect(sim.world.query(Decoy).length).toBe(1);
    const second = spawn(sim, 'standin', HOME.x - 6, HOME.z);
    second.set(Health, { hp: 1, max: 22 });
    fireAt(sim, second);
    expect(sim.world.query(Decoy).length).toBe(1);
    const later = run(sim, actions(), RELIC_RULES.secondTake.decoySteps);
    expect(sim.world.query(Decoy).length).toBe(0);
    const burst = must(relicEvents(later, 'second_take')[0]).tick;
    const { burstRadius } = RELIC_RULES.secondTake;
    expect(later.some((l) => l.tick === burst && l.ev.type === 'splat' && l.ev.radius === burstRadius)).toBe(
      true,
    );
  });

  test('Afterimage: elites do not come back', () => {
    const sim = arena('second_take');
    killEnemy(sim, spawn(sim, 'enforcer', HOME.x + 6, HOME.z, { elite: true }), false);
    run(sim, actions(), 1);
    expect(sim.world.query(Decoy).length).toBe(0);
  });

  test('Sodium Overdrive: a crit leaves amber and holds back the next attack, once in 180 steps', () => {
    const cooldown = (effect: EffectId | null) => {
      const sim = arena(effect);
      invulnerable(sim);
      const e = dummy(sim, HOME.x, HOME.z + 5);
      const log = fireAt(sim, e);
      return {
        amber: log.some((l) => l.ev.type === 'splat' && l.ev.paint === Paint.AMBER),
        cd: must(e.get(Enemy)).attackCooldown,
      };
    };
    expect(cooldown(null)).toEqual({ amber: false, cd: 0 });
    expect(cooldown('sodium_overdrive')).toEqual({ amber: true, cd: RELIC_RULES.sodium.steps });
  });
});

test('Mirror Clause answers a third hit once, not its own echo', () => {
  const sim = arena('mirror_clause');
  dummy(sim, HOME.x, HOME.z + 1.5);
  const log = [...fullCombo(sim), ...run(sim, actions(), 120)];
  expect(relicEvents(log, 'mirror_clause')).toHaveLength(1);
});

test('Mirror Clause echoes the weapon of the swing after a swap in the wind-up', () => {
  const sim = arena('mirror_clause');
  invulnerable(sim);
  const aim = { aimX: HOME.x, aimZ: HOME.z + 3 };
  let steps = 0;
  while (playerRec(sim).combo !== 2 && steps++ < 200) run(sim, actions({ attack: true, ...aim }), 1);
  equipWeapon(sim, 'rifle');
  const log = run(sim, actions(aim), 60);
  const swings = log.flatMap(({ ev }) => (ev.type === 'swing' ? [ev.weapon] : []));
  expect(swings).toEqual(['halberd', 'halberd']);
});
