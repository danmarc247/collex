/** Spec sector-signature-relics: the nine relics of the bosses of Sectors II to IV. */
import type { Entity } from 'koota';
import { describe, expect, test } from 'vitest';
import { SECTOR_CATALOG } from '../../../src/shared/sectorCatalog';
import { SIGNATURE_RELICS } from '../../../src/sim/items/signatureRelics.data';
import type { EffectId } from '../../../src/sim/items/types';
import { Tile } from '../../../src/sim/level';
import type { EnemyKind } from '../../../src/sim/level/schema';
import { getEnemyAilmentState } from '../../../src/sim/systems/ailmentCombos';
import { hurtPlayer, killEnemy } from '../../../src/sim/systems/combat';
import { SECTOR_RELIC_RULES as RULES } from '../../../src/sim/systems/relics/sector/tuning.data';
import { setSupportRole } from '../../../src/sim/systems/supportRoles';
import { cellAt } from '../../../src/sim/world/nav';
import { Body, Enemy, Health, Player, Position, Projectile, Velocity } from '../../../src/sim/world/traits';
import {
  actions,
  equipWeapon,
  hpOf,
  inv,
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
type Weapon = Parameters<typeof equipWeapon>[1];

const HOME = { x: 12, z: 12 };
const NINE = [
  'clean_acquittal',
  'opposite_poles',
  'overflow_valve',
  'uv_reserve',
  'three_party_accord',
  'return_angle',
  'blank_allowance',
  'plotted_course',
  'frost_escrow',
] as const satisfies readonly EffectId[];

function arena(effects: readonly EffectId[], weapon: Weapon = 'baton'): Sim {
  const sim = refSim();
  equipWeapon(sim, weapon);
  placePlayer(sim, HOME.x, HOME.z);
  for (const effect of effects) sim.p.effects.add(effect);
  sim.p.stats.critPct = -1000;
  return sim;
}

/** Awake, too tough to die, and held in place by a long stagger-free pause between attacks. */
function dummy(sim: Sim, x: number, z: number, elite = false, kind: EnemyKind = 'standin'): Entity {
  const e = spawn(sim, kind, x, z, { pack: 100 + Math.round(x * 50 + z), awake: true, elite });
  e.set(Health, { hp: 1e6, max: 1e6 });
  e.set(Enemy, { ...must(e.get(Enemy)), attackCooldown: 1e6 });
  return e;
}

const acts = (log: Logged[], effect: EffectId) =>
  log.filter(({ ev }) => ev.type === 'relic' && ev.effect === effect);
const hits = (log: Logged[], e: Entity) =>
  log.flatMap(({ ev }) => (ev.type === 'hit' && ev.target === (e as number) ? [ev.amount] : []));
const at = (e: Entity) => ({ ...must(e.get(Position)) });
const state = (e: Entity) => must(e.get(Enemy)).state;
const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** One attack with the weapon in hand toward `to`, then nothing until it is over. */
function attack(sim: Sim, to: { x: number; z: number }, rest = 30): Logged[] {
  const aim = { aimX: to.x, aimZ: to.z };
  return [...run(sim, actions({ attack: true, ...aim }), 1), ...run(sim, actions(aim), rest)];
}

/** A shot that reaches `to` from the south in the next step. */
function shot(sim: Sim, to: { x: number; z: number }, fromPlayer: boolean, damage = 1): Entity {
  return sim.world.spawn(
    Projectile({
      kind: fromPlayer ? 'round' : 'zap',
      fromPlayer,
      damage,
      ttl: 60,
      radius: 0.15,
      crit: false,
    }),
    Position({ x: to.x, z: to.z - 0.4 }),
    Velocity({ x: 0, z: 24 }),
  );
}

const useStim = (sim: Sim) => {
  const h = must(player(sim).get(Health));
  player(sim).set(Health, { hp: h.max / 2, max: h.max });
  inv(sim).stims = 3;
  return run(sim, actions({ commands: [{ type: 'useStim' }] }), 1);
};

function burn(sim: Sim, e: Entity): void {
  const slot = getEnemyAilmentState(sim, e).slots.burn;
  slot.active = true;
  slot.stacks = 1;
  slot.remainingSteps = 600;
  slot.tickTimer = 600;
}

/** Slays `e` inside a step, with a shot. */
function slay(sim: Sim, e: Entity): Logged[] {
  e.set(Health, { hp: 0.5, max: 22 });
  shot(sim, at(e), true, 50);
  return run(sim, actions(), 1);
}

function evade(sim: Sim): Logged[] {
  const log = run(sim, actions({ dodge: true, moveZ: 1 }), 2);
  const attacker = dummy(sim, HOME.x + 6, HOME.z);
  expect(hurtPlayer(sim, 5, HOME.x, HOME.z, 0, attacker)).toBe(false);
  return [...log, ...run(sim, actions(), 1)];
}

const runEast = (sim: Sim, steps: number) => run(sim, actions({ moveX: 1 }), steps);

/** What sets off each effect, with its weapon. */
const TRIGGER: Record<(typeof NINE)[number], { weapon?: Weapon; act: (sim: Sim) => Logged[] }> = {
  clean_acquittal: { act: evade },
  opposite_poles: {
    act: (sim) => {
      dummy(sim, HOME.x, HOME.z + 1.2);
      dummy(sim, HOME.x, HOME.z + 4);
      return attack(sim, { x: HOME.x, z: HOME.z + 2 });
    },
  },
  overflow_valve: {
    act: (sim) => {
      const e = dummy(sim, HOME.x + 5, HOME.z);
      dummy(sim, HOME.x + 7, HOME.z);
      burn(sim, e);
      return slay(sim, e);
    },
  },
  uv_reserve: {
    act: (sim) => {
      run(sim, actions(), RULES.reserve.restSteps + 1);
      dummy(sim, HOME.x, HOME.z + 1.2);
      dummy(sim, HOME.x, HOME.z + 4);
      return attack(sim, { x: HOME.x, z: HOME.z + 2 });
    },
  },
  three_party_accord: {
    act: (sim) =>
      [0, 2, 4].flatMap((k) => {
        const a = (k * Math.PI) / 3;
        const e = dummy(sim, HOME.x + Math.sin(a) * 1.3, HOME.z + Math.cos(a) * 1.3);
        return attack(sim, at(e));
      }),
  },
  return_angle: {
    weapon: 'shotgun',
    act: (sim) => {
      placePlayer(sim, 12, 3);
      return attack(sim, { x: 12, z: 0 }, 60);
    },
  },
  blank_allowance: {
    act: (sim) => {
      dummy(sim, HOME.x + 2, HOME.z);
      return useStim(sim);
    },
  },
  plotted_course: {
    act: (sim) => {
      placePlayer(sim, 4, HOME.z);
      const log = runEast(sim, 150);
      const pos = playerPos(sim);
      dummy(sim, pos.x + 1.3, pos.z);
      return [...log, ...attack(sim, { x: pos.x + 2, z: pos.z })];
    },
  },
  frost_escrow: {
    weapon: 'rifle',
    act: (sim) => slay(sim, dummy(sim, HOME.x + 5, HOME.z)),
  },
};

describe('Every relic acts', () => {
  test.each(NINE)('%s: its event appears with it and not without it', (effect) => {
    const { weapon, act } = TRIGGER[effect];
    expect(acts(act(arena([], weapon)), effect)).toEqual([]);
    expect(acts(act(arena([effect], weapon)), effect).length).toBeGreaterThan(0);
  });

  test('the nine are the relics of the Zones of Sectors II to IV', () => {
    const zones: readonly string[] = ([2, 3, 4] as const).flatMap((id) => SECTOR_CATALOG[id].zoneTilesets);
    const later = SIGNATURE_RELICS.filter((r) => zones.includes(r.zone));
    expect(later.map((r) => r.effect)).toEqual(NINE);
  });
});

test('Double Dodge Goggles: the evaded attack readies the dodge, a second one 60 steps later does not', () => {
  const sim = arena(['clean_acquittal']);
  evade(sim);
  expect(playerRec(sim).dodgeCooldown).toBe(0);
  run(sim, actions(), 58);
  expect(acts(evade(sim), 'clean_acquittal')).toEqual([]);
  expect(playerRec(sim).dodgeCooldown).toBeGreaterThan(0);
  const plain = arena(['clean_acquittal']);
  run(plain, actions({ dodge: true, moveZ: 1 }), 3);
  expect(playerRec(plain).dodgeCooldown).toBeGreaterThan(0);
});

test('Magnet Gloves: the second enemy lands beside the first and both stagger; elites do not move', () => {
  const play = (elite: boolean) => {
    const sim = arena(['opposite_poles']);
    const first = dummy(sim, HOME.x, HOME.z + 1.2);
    const other = dummy(sim, HOME.x + 3, HOME.z + 1.2, elite);
    const staggered = new Set<Entity>();
    run(sim, actions({ attack: true, aimX: HOME.x, aimZ: HOME.z + 2 }), 1);
    run(sim, actions(), 20, () => {
      for (const e of [first, other]) if (state(e) === 'stagger') staggered.add(e);
    });
    return { dist: gap(at(first), at(other)), staggered: staggered.size };
  };
  const near = play(false);
  expect(near.dist).toBeLessThan(1.6);
  expect(near.staggered).toBe(2);
  expect(play(true).dist).toBeGreaterThan(2);
});

describe('Contagion Badge', () => {
  const setup = (dist: number) => {
    const sim = arena(['overflow_valve']);
    const first = dummy(sim, HOME.x + 4, HOME.z);
    const next = dummy(sim, HOME.x + 4 + dist, HOME.z);
    burn(sim, first);
    return { sim, first, next };
  };
  const burns = (sim: Sim, e: Entity) => getEnemyAilmentState(sim, e).slots.burn.active;

  test('the nearest enemy within 4 m takes the burn, one farther away does not, and no combo goes off', () => {
    const near = setup(3);
    getEnemyAilmentState(near.sim, near.next).slots.poison.active = true;
    getEnemyAilmentState(near.sim, near.next).slots.poison.remainingSteps = 600;
    const log = slay(near.sim, near.first);
    expect(burns(near.sim, near.next)).toBe(true);
    expect(log.some(({ ev }) => ev.type === 'ailmentCombo')).toBe(false);
    const far = setup(5);
    slay(far.sim, far.first);
    expect(burns(far.sim, far.next)).toBe(false);
  });

  test('an ailment that was passed on is not passed on again', () => {
    const { sim, first, next } = setup(3);
    const third = dummy(sim, HOME.x + 7, HOME.z + 3);
    slay(sim, first);
    expect(burns(sim, next)).toBe(true);
    run(sim, actions(), RULES.valve.againSteps + 1);
    expect(acts(slay(sim, next), 'overflow_valve')).toEqual([]);
    expect(burns(sim, third)).toBe(false);
  });
});

test('Charged Strike Baton: the hit after a pause reaches two enemies behind the target, the next one none', () => {
  const sim = arena(['uv_reserve']);
  invulnerable(sim);
  run(sim, actions(), RULES.reserve.restSteps + 1);
  const target = dummy(sim, HOME.x, HOME.z + 1.2, true);
  const behind = [dummy(sim, HOME.x, HOME.z + 4, true), dummy(sim, HOME.x, HOME.z + 6, true)];
  const aside = dummy(sim, HOME.x + 3, HOME.z + 4, true);
  const log = attack(sim, { x: HOME.x, z: HOME.z + 2 });
  const [full] = hits(log, target);
  for (const e of behind) {
    expect(hits(log, e)).toHaveLength(1);
    expect(must(hits(log, e)[0])).toBeLessThan(must(full));
  }
  expect(hits(log, aside)).toEqual([]);
  const second = attack(sim, { x: HOME.x, z: HOME.z + 2 });
  expect(hits(second, target).length).toBeGreaterThan(0);
  expect(behind.flatMap((e) => hits(second, e))).toEqual([]);
});

test('Triple Target Vest: three targets stagger together, one target hit three times does not', () => {
  const play = (targets: number) => {
    const sim = arena(['three_party_accord']);
    invulnerable(sim);
    const all = [0, 2, 4].map((k) => {
      const a = (k * Math.PI) / 3;
      return dummy(sim, HOME.x + Math.sin(a) * 1.3, HOME.z + Math.cos(a) * 1.3);
    });
    const log = [0, 1, 2].flatMap((i) => attack(sim, at(must(all[i % targets]))));
    return acts(log, 'three_party_accord').length;
  };
  expect(play(3)).toBe(1);
  expect(play(1)).toBe(0);
  expect(play(2)).toBe(0);
});

test('Ricochet Shotgun: a shot turns back from a wall once and ends at the next', () => {
  const sim = arena(['return_angle'], 'shotgun');
  const wall = (x: number, z: number) => sim.level.tiles[cellAt(sim.nav, x, z)] === Tile.WALL;
  let z = HOME.z;
  while (!wall(HOME.x, z)) z -= 0.25;
  placePlayer(sim, HOME.x, z + 2);
  run(sim, actions({ attack: true, aimX: HOME.x, aimZ: z }), 1);
  let seen = 0;
  let back = 0;
  const log = run(sim, actions({ aimX: HOME.x, aimZ: z }), 200, () => {
    for (const e of sim.world.query(Projectile, Velocity)) {
      seen++;
      if (must(e.get(Velocity)).z > 0) back++;
    }
  });
  expect(seen).toBeGreaterThan(0);
  expect(back).toBeGreaterThan(0);
  expect(sim.world.query(Projectile).length).toBe(0);
  // One event per volley, however many pellets turn.
  expect(acts(log, 'return_angle').length).toBeLessThanOrEqual(8);
});

test('Stim Blast Gloves: a stim erases enemy shots within 6 m and pushes normal enemies away', () => {
  const sim = arena(['blank_allowance']);
  const near = shot(sim, { x: HOME.x + 3, z: HOME.z }, false);
  const far = shot(sim, { x: HOME.x + 9, z: HOME.z }, false);
  const own = shot(sim, { x: HOME.x - 3, z: HOME.z }, true);
  const normal = dummy(sim, HOME.x, HOME.z - 2);
  const elite = dummy(sim, HOME.x - 2, HOME.z, true);
  useStim(sim);
  expect([near, far, own].map((e) => sim.world.has(e))).toEqual([false, true, true]);
  expect(gap(at(normal), HOME)).toBeGreaterThan(4.5);
  expect(gap(at(elite), HOME)).toBeLessThan(2.5);
});

test('Running Charge Boots: only a run of 8 m throws the enemy, and those it passes stagger', () => {
  const play = (steps: number) => {
    const sim = arena(['plotted_course']);
    invulnerable(sim);
    placePlayer(sim, 4, HOME.z);
    runEast(sim, steps);
    const pos = playerPos(sim);
    const target = dummy(sim, pos.x + 1.3, pos.z);
    const passed = dummy(sim, pos.x + 3.4, pos.z + 0.5);
    const from = at(target);
    const staggered = new Set<Entity>();
    run(sim, actions({ attack: true, aimX: pos.x + 2, aimZ: pos.z }), 1);
    let farthest = 0;
    run(sim, actions(), 12, () => {
      farthest = Math.max(farthest, gap(at(target), from));
      if (state(passed) === 'stagger') staggered.add(passed);
    });
    return { farthest, staggered: staggered.size };
  };
  const long = play(110);
  expect(long.farthest).toBeGreaterThan(3);
  expect(long.staggered).toBe(1);
  const short = play(40);
  expect(short.farthest).toBeLessThan(1.5);
  expect(short.staggered).toBe(0);
});

test('Ice Pillar Rifle: the column stops enemy shots for 180 steps and lets the player shoot through', () => {
  const sim = arena(['frost_escrow'], 'rifle');
  const spot = { x: HOME.x + 5, z: HOME.z };
  const e = dummy(sim, spot.x, spot.z);
  slay(sim, e);
  const passes = (fromPlayer: boolean) => {
    const s = shot(sim, { x: spot.x, z: spot.z - 1 }, fromPlayer);
    run(sim, actions(), 6);
    const alive = sim.world.has(s);
    if (alive) s.destroy();
    return alive;
  };
  expect(passes(false)).toBe(false);
  expect(passes(true)).toBe(true);
  run(sim, actions(), RULES.escrow.steps);
  expect(passes(false)).toBe(true);
});

describe('No endless effects', () => {
  test.each(NINE)('%s sets itself off once', (effect) => {
    const { weapon, act } = TRIGGER[effect];
    const sim = arena([effect], weapon);
    invulnerable(sim);
    if (effect === 'clean_acquittal') player(sim).set(Player, { ...playerRec(sim), iframes: 0 });
    const log = [...act(sim), ...run(sim, actions(), 120)];
    // A column is shown again while it stands, pellets turn one by one.
    const done =
      effect === 'frost_escrow'
        ? new Set(acts(log, effect).map(({ ev }) => (ev.type === 'relic' ? `${ev.x}:${ev.z}` : '')))
        : new Set(acts(log, effect).map((l) => l.tick));
    expect(done.size).toBeGreaterThan(0);
    expect(done.size).toBeLessThanOrEqual(effect === 'return_angle' ? 4 : 1);
  });

  test('One action, one effect: all nine in a dense burning pack', () => {
    const sim = arena(NINE, 'halberd');
    invulnerable(sim);
    run(sim, actions(), RULES.reserve.restSteps + 1);
    const pack: Entity[] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 6;
      const r = i < 12 ? 1.4 : 2.6;
      const e = dummy(sim, HOME.x + Math.sin(a) * r, HOME.z + Math.cos(a) * r);
      burn(sim, e);
      if (i % 2) e.set(Health, { hp: 1, max: 22 });
      pack.push(e);
    }
    const log = attack(sim, { x: HOME.x, z: HOME.z + 2 }, 60);
    expect(log.some(({ ev }) => ev.type === 'death')).toBe(true);
    for (const effect of NINE) {
      if (effect === 'frost_escrow') continue;
      expect(acts(log, effect).length, effect).toBeLessThanOrEqual(1);
    }
    const columns = new Set(
      acts(log, 'frost_escrow').map(({ ev }) => (ev.type === 'relic' ? `${ev.x}:${ev.z}` : '')),
    );
    expect(columns.size).toBe(1);
    expect(pack.filter((e) => e.has(Body) && hpOf(e) > 0).length).toBeGreaterThan(0);
  });

  test('a kill outside a step does not leave anything behind for the next level', () => {
    const sim = arena(NINE);
    killEnemy(sim, dummy(sim, HOME.x + 5, HOME.z), false);
    expect(() => run(sim, actions(), 5)).not.toThrow();
  });
});

describe('A turret stays on its post', () => {
  /** How far a turret at this place was seen away from it at the end of any step. */
  const strayed = (sim: Sim, x: number, z: number, act: () => void): number => {
    const e = dummy(sim, x, z);
    setSupportRole(sim, e, 'turret');
    const post = at(e);
    act();
    let farthest = gap(at(e), post);
    run(sim, actions(), 20, () => {
      farthest = Math.max(farthest, gap(at(e), post));
    });
    return farthest;
  };

  test('Stim Blast Gloves does not push it', () => {
    const sim = arena(['blank_allowance']);
    expect(strayed(sim, HOME.x, HOME.z - 2, () => useStim(sim))).toBe(0);
  });

  test('Returning Shot Visor does not pull it', () => {
    const sim = arena(['dead_channel']);
    invulnerable(sim);
    run(sim, actions(), 61);
    expect(strayed(sim, HOME.x + 4, HOME.z, () => run(sim, actions({ skill1: true }), 1))).toBe(0);
  });

  test('Magnet Gloves pulls the next one that can move', () => {
    const sim = arena(['opposite_poles']);
    const first = dummy(sim, HOME.x, HOME.z + 1.2);
    const other = dummy(sim, HOME.x - 3.5, HOME.z + 1.2);
    const hit = () => run(sim, actions({ attack: true, aimX: HOME.x, aimZ: HOME.z + 2 }), 1);
    expect(strayed(sim, HOME.x + 3, HOME.z + 1.2, hit)).toBe(0);
    expect(gap(at(first), at(other))).toBeLessThan(1.6);
  });

  test('Running Charge Boots does not throw it', () => {
    const sim = arena(['plotted_course']);
    invulnerable(sim);
    placePlayer(sim, 4, HOME.z);
    runEast(sim, 110);
    const pos = playerPos(sim);
    const hit = () => run(sim, actions({ attack: true, aimX: pos.x + 2, aimZ: pos.z }), 1);
    expect(strayed(sim, pos.x + 1.3, pos.z, hit)).toBe(0);
  });
});
