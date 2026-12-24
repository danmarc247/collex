/** Spec skill-kinds: skills that act later or for a while. */
import type { Entity } from 'koota';
import { expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { generateItem } from '../../../src/sim/items';
import { Tile } from '../../../src/sim/level';
import { refreshStats } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import {
  assignSkill,
  getLastingEffects,
  getSkillLoadout,
  SKILL_DEFS,
  type SkillId,
} from '../../../src/sim/systems/skills';
import { weaponDamage } from '../../../src/sim/systems/weaponDamage';
import type { Actions } from '../../../src/sim/world/actions';
import { cellAt } from '../../../src/sim/world/nav';
import {
  Facing,
  Health,
  Player,
  Position,
  PrevPosition,
  Projectile,
  Velocity,
} from '../../../src/sim/world/traits';
import {
  actions,
  hpOf,
  inv,
  invulnerable,
  type Logged,
  must,
  ofType,
  placePlayer,
  player,
  playerRec,
  refSim,
  run,
  spawn,
} from './helpers';

const AIM = { aimX: 18, aimZ: 12 };
const IDLE = actions(AIM);

/** Hero at (12, 12) with the skills on 1 to 4, no crits, no harm. */
function hero(...skills: SkillId[]): SimInternal {
  const sim = refSim();
  placePlayer(sim, 12, 12);
  refreshStats(sim);
  sim.p.stats.critPct = -1000;
  const loadout = getSkillLoadout(sim);
  skills.forEach((id, i) => {
    assignSkill(loadout, i as 0 | 1 | 2 | 3, id);
  });
  return sim;
}

/** Casts key 1 and stops in the step in which the effect began. */
function begin(sim: SimInternal, a: Partial<Actions> = {}, key: 'skill1' | 'skill2' = 'skill1'): Logged[] {
  const before = getLastingEffects(sim).length;
  const log = run(sim, actions({ ...AIM, ...a, [key]: true }), 1);
  for (let i = 0; i < 30 && getLastingEffects(sim).length === before; i++)
    log.push(...run(sim, actions({ ...AIM, ...a }), 1));
  expect(getLastingEffects(sim).length).toBe(before + 1);
  return log;
}

const still = (e: Entity, x: number, z: number) => () => {
  e.set(Position, { x, z });
  e.set(Health, { hp: 1e6, max: 1e6 });
};
const hitsOn = (log: Logged[], e: Entity) => ofType(log, 'hit').filter((h) => h.ev.target === (e as number));

function shootAtHero(sim: SimInternal, from: Entity, kind: 'zap' | 'canister' = 'zap'): Entity {
  const shot = sim.world.spawn(
    Projectile({ kind, fromPlayer: false, damage: 10, ttl: 120, radius: 0.2, crit: false }),
    Position({ x: 16, z: 12 }),
    PrevPosition({ x: 16, z: 12 }),
    Velocity({ x: -14, z: 0 }),
    Facing({ angle: -Math.PI / 2, prev: -Math.PI / 2 }),
  );
  sim.projExtra.set(shot, {
    pierce: 0,
    hits: [],
    knockback: 0,
    stagger: 0,
    sx: 16,
    sz: 12,
    tx: 12,
    tz: 12,
    total: 120,
    source: from as number,
  });
  return shot;
}

test('Rail-Lock hits once, 45 steps after the mark', () => {
  const sim = hero('rail_lock');
  invulnerable(sim);
  const e = spawn(sim, 'standin', 18, 12, { awake: true });
  const keep = still(e, 18, 12);
  begin(sim);
  expect(hitsOn(run(sim, IDLE, 44, keep), e)).toHaveLength(0);
  expect(hitsOn(run(sim, IDLE, 1, keep), e)).toHaveLength(1);
  expect(getLastingEffects(sim)).toHaveLength(0);
  expect(hitsOn(run(sim, IDLE, 60, keep), e)).toHaveLength(0);
});

test('Rail-Lock spares an enemy that has left the circle', () => {
  const sim = hero('rail_lock');
  invulnerable(sim);
  const e = spawn(sim, 'standin', 18, 12, { awake: true });
  begin(sim);
  expect(hitsOn(run(sim, IDLE, 50, still(e, 18, 17)), e)).toHaveLength(0);
});

test('Rail-Lock stays in front of a wall, and walls shield from the strike', () => {
  const sim = hero('rail_lock');
  invulnerable(sim);
  for (let z = 8; z <= 16; z += 0.25) {
    const c = cellAt(sim.nav, 16, z);
    sim.level.tiles[c] = Tile.WALL;
  }
  const e = spawn(sim, 'standin', 17.6, 12, { awake: true });
  begin(sim);
  expect(must(getLastingEffects(sim)[0]).x).toBeLessThan(16);
  expect(hitsOn(run(sim, IDLE, 50, still(e, 17.6, 12)), e)).toHaveLength(0);
});

test('Return Policy sends a shot back to its shooter', () => {
  const sim = hero('return_policy');
  // Asleep, so that the one shot below is the only one.
  const e = spawn(sim, 'standin', 17.5, 12);
  const hp = hpOf(player(sim));
  const damage = weaponDamage(sim) * SKILL_DEFS.return_policy.damageMult;
  begin(sim);
  const shot = shootAtHero(sim, e);
  const log = run(sim, IDLE, 50, still(e, 17.5, 12));
  expect(log.some((l) => l.ev.type === 'heroEffect' && l.ev.effect === 'return')).toBe(true);
  const hits = hitsOn(log, e);
  expect(hits).toHaveLength(1);
  expect(must(hits[0]).ev.amount).toBeCloseTo(damage, 0);
  expect(sim.world.has(shot)).toBe(false);
  expect(hpOf(player(sim))).toBeGreaterThanOrEqual(hp);
});

test('after 60 steps a shot hits the player again', () => {
  const sim = hero('return_policy');
  const e = spawn(sim, 'standin', 22, 22, { awake: false });
  begin(sim);
  run(sim, IDLE, 60);
  expect(getLastingEffects(sim)).toHaveLength(0);
  const hp = hpOf(player(sim));
  shootAtHero(sim, e);
  run(sim, IDLE, 40);
  expect(hpOf(player(sim))).toBeLessThan(hp);
});

test('Return Policy lets canisters pass', () => {
  const sim = hero('return_policy');
  invulnerable(sim);
  const e = spawn(sim, 'standin', 22, 22);
  begin(sim);
  const shot = shootAtHero(sim, e, 'canister');
  shot.set(Position, { x: 12, z: 12 });
  must(sim.projExtra.get(shot)).sx = 12;
  run(sim, IDLE, 20);
  expect(must(shot.get(Projectile)).fromPlayer).toBe(false);
});

test('Slurry Trench hits 8 times, 30 steps apart', () => {
  const sim = hero('slurry_trench');
  invulnerable(sim);
  const e = spawn(sim, 'enforcer', 17, 12, { awake: true });
  begin(sim, { aimX: 17 });
  const ticks = hitsOn(run(sim, IDLE, 300, still(e, 17, 12)), e)
    .filter((h) => h.ev.amount > 0)
    .map((h) => h.tick);
  const pulses = ticks.filter((t) => (t - must(ticks[0])) % 30 === 0);
  expect(pulses).toHaveLength(8);
  expect(must(pulses[7]) - must(pulses[0])).toBe(210);
});

test('another skill goes on while the zone lasts, and both hit', () => {
  const sim = hero('slurry_trench', 'sodium_flare');
  invulnerable(sim);
  const e = spawn(sim, 'enforcer', 16, 12, { awake: true });
  const keep = still(e, 16, 12);
  begin(sim, { aimX: 16 });
  run(sim, IDLE, 15, keep);
  const log = [...run(sim, actions({ ...AIM, skill2: true }), 1, keep), ...run(sim, IDLE, 45, keep)];
  const by = log.flatMap((l) => {
    const ev = l.ev as unknown as { type: string; skillId?: string };
    return ev.type === 'skillHit' ? [ev.skillId] : [];
  });
  expect(new Set(by)).toEqual(new Set(['slurry_trench', 'sodium_flare']));
});

test('Capacitor Overdrive raises both speeds for 300 steps; a second cast renews and does not add', () => {
  const sim = hero('capacitor_overdrive');
  invulnerable(sim);
  const speeds = () => [sim.p.stats.attackSpeedPct ?? 0, sim.p.stats.moveSpeedPct ?? 0];
  const [attack = 0, move = 0] = speeds();
  begin(sim);
  expect(speeds()).toEqual([attack + 20, move + 10]);
  run(sim, IDLE, 100);
  const slot = getSkillLoadout(sim).slots[0];
  slot.charges = 1;
  run(sim, actions({ ...AIM, skill1: true }), 1);
  run(sim, IDLE, 5);
  expect(getLastingEffects(sim)).toHaveLength(1);
  expect(must(getLastingEffects(sim)[0]).age).toBeLessThan(6);
  expect(speeds()).toEqual([attack + 20, move + 10]);
  run(sim, IDLE, 290);
  expect(speeds()).toEqual([attack + 20, move + 10]);
  run(sim, IDLE, 10);
  expect(speeds()).toEqual([attack, move]);
});

test('new gear during the buff keeps the bonus once and loses it at the end', () => {
  const sim = hero('capacitor_overdrive');
  invulnerable(sim);
  begin(sim);
  must(inv(sim).equipped.weapon).stats.attackSpeedPct = 7;
  refreshStats(sim);
  run(sim, IDLE, 2);
  const during = sim.p.stats.attackSpeedPct ?? 0;
  run(sim, IDLE, 300);
  expect(during - (sim.p.stats.attackSpeedPct ?? 0)).toBe(20);
});

test('death ends all four at once', () => {
  const sim = hero('rail_lock', 'return_policy', 'slurry_trench', 'capacitor_overdrive');
  const attack = sim.p.stats.attackSpeedPct ?? 0;
  const pe = player(sim);
  for (const key of ['skill3', 'skill4', 'skill2', 'skill1'] as const) {
    pe.set(Player, { ...playerRec(sim), energy: 100, iframes: 100 });
    run(sim, actions({ ...AIM, [key]: true }), 1);
    run(sim, IDLE, 14);
  }
  expect(getLastingEffects(sim)).toHaveLength(4);
  pe.set(Player, { ...playerRec(sim), state: 'dead' });
  run(sim, IDLE, 1);
  expect(getLastingEffects(sim)).toHaveLength(0);
  expect(sim.p.stats.attackSpeedPct ?? 0).toBe(attack);
});

test('the same seed and input give the same fight', () => {
  const play = () => {
    const sim = hero('rail_lock', 'return_policy', 'slurry_trench', 'capacitor_overdrive');
    invulnerable(sim);
    const all = [0, 1, 2, 3].map((i) =>
      spawn(sim, i % 2 ? 'drone' : 'standin', 16 + i, 11 + i, { awake: true }),
    );
    run(sim, actions({ ...AIM, attack: true, skill1: true, skill2: true, skill3: true, skill4: true }), 400);
    return {
      hp: all.map((e) => (sim.world.has(e) ? e.get(Health)?.hp : null)),
      left: getLastingEffects(sim).map((e) => ({ ...e })),
    };
  };
  expect(play()).toEqual(play());
});

test('tier 5 gear grants each of the four, tier 1 and 2 gear none', () => {
  const sim = refSim();
  const rng = createRng(3);
  const NEW = ['rail_lock', 'return_policy', 'slurry_trench', 'capacitor_overdrive'];
  const seen = (tier: 1 | 2 | 5) => {
    const ids = new Set<string>();
    for (let i = 0; i < 400; i++)
      for (const id of generateItem(rng, inv(sim), { tier, level: 20 }).grantedSkills ?? []) ids.add(id);
    return NEW.filter((id) => ids.has(id));
  };
  expect(seen(5)).toEqual(NEW);
  expect([...seen(1), ...seen(2)]).toEqual([]);
});
