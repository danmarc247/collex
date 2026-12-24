/**
 * Sector III enemy and boss behaviours in the running game: every test deploys a real zone and
 * only calls step(), so it fails when the behaviour is not wired into the simulation.
 */
import type { Entity } from 'koota';
import { afterEach, describe, expect, test } from 'vitest';
import { type AudioRoutingEvent, resolveSound } from '../../../src/engine/audio/sounds';
import { createSim } from '../../../src/sim/create';
import type { EnemyKind } from '../../../src/sim/level';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { onBossDamaged, registerLiveBoss } from '../../../src/sim/systems/bossChoreography';
import { damageEnemy, hurtPlayer, spawnEnemy } from '../../../src/sim/systems/combat';
import { authorizeSector3Outpost3, deploySector3Zone } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import {
  forceSector3Affix,
  readSector3Behaviours,
  SECTOR3_BEHAVIOUR,
} from '../../../src/sim/systems/sector3Behaviours';
import { noActions } from '../../../src/sim/world/actions';
import { cellAt } from '../../../src/sim/world/nav';
import type { Sim } from '../../../src/sim/world/sim';
import {
  Body,
  Enemy,
  Facing,
  Health,
  Player,
  Position,
  PrevPosition,
  Projectile,
  Velocity,
} from '../../../src/sim/world/traits';

const sims: Sim[] = [];
afterEach(() => {
  for (const s of sims.splice(0)) s.world.destroy();
});

type Zone = 'bloom_gallery' | 'triptych_monolith' | 'polarized_prism';

/** A deployed zone with its own enemies removed and the player in the open. */
function arena(zone: Zone = 'bloom_gallery', keepEnemies = false): SimInternal {
  const sim = createSim({ seed: 7, scene: 'hub' }) as SimInternal;
  sims.push(sim);
  authorizeSector3Outpost3(sim);
  expect(deploySector3Zone(sim, zone, { ignoreZoneLocks: true }).ok).toBe(true);
  if (!keepEnemies) for (const e of [...sim.world.query(Enemy)]) e.destroy();
  if (!keepEnemies) openSpot(sim);
  return sim;
}

/** Moves the player to a cell with the most walkable cells within 5 m. */
function openSpot(sim: SimInternal): void {
  let best = { n: -1, x: 0, z: 0 };
  const { start } = sim.level;
  for (let dx = -40; dx <= 40; dx += 2) {
    for (let dz = -40; dz <= 40; dz += 2) {
      const x = start.x + dx;
      const z = start.z + dz;
      let n = 0;
      for (let a = -6; a <= 6; a++) {
        for (let b = -6; b <= 6; b++) {
          const c = cellAt(sim.nav, x + a, z + b);
          if (c >= 0 && sim.nav.walk[c] === 1) n++;
        }
      }
      if (n > best.n) best = { n, x, z };
    }
  }
  sim.player?.set(Position, { x: best.x, z: best.z });
  sim.player?.set(PrevPosition, { x: best.x, z: best.z });
}

const playerPos = (sim: SimInternal) => sim.player?.get(Position) as { x: number; z: number };
const hpOf = (e: Entity) => e.get(Health)?.hp ?? 0;

/** An enemy `dist` metres along +x from the player, facing the player. */
function foe(sim: SimInternal, kind: EnemyKind, dist: number, elite = false): Entity {
  const p = playerPos(sim);
  return spawnEnemy(sim, kind, p.x + dist, p.z, {
    pack: 500,
    elite,
    level: 15,
    awake: true,
    angle: -Math.PI / 2,
  });
}

function face(e: Entity, angle: number): void {
  e.set(Facing, { angle, prev: angle });
  const E = e.get(Enemy);
  // Frozen, so it neither turns nor moves while the shot is in the air.
  if (E) e.set(Enemy, { ...E, state: 'frozen', stateSteps: 0 });
}

/** A player bolt that starts next to the enemy, flying in +x. */
function bolt(sim: SimInternal, target: Entity, damage = 40): Entity {
  const t = target.get(Position) as { x: number; z: number };
  const r = target.get(Body)?.radius ?? 0.5;
  const x = t.x - r - 0.5;
  const e = sim.world.spawn(
    Projectile({ kind: 'zap', fromPlayer: true, damage, ttl: 60, radius: 0.2, crit: false }),
    Position({ x, z: t.z }),
    PrevPosition({ x, z: t.z }),
    Velocity({ x: 18, z: 0 }),
    Facing({ angle: Math.PI / 2, prev: Math.PI / 2 }),
  );
  sim.projExtra.set(e, {
    pierce: 0,
    hits: [],
    knockback: 0,
    stagger: 0,
    sx: 0,
    sz: 0,
    tx: 0,
    tz: 0,
    total: 60,
    source: 0,
  });
  return e;
}

const run = (sim: SimInternal, n: number) => {
  for (let i = 0; i < n; i++) step(sim, noActions());
};
function abilitySounds(sim: SimInternal, steps = 0) {
  const sounds: string[] = [];
  for (let i = 0; i < Math.max(steps, 1); i++) {
    if (steps) step(sim, noActions());
    for (const event of sim.events) {
      if (event.type === 'enemy_ability') sounds.push(resolveSound(event as AudioRoutingEvent) ?? '');
    }
  }
  return sounds;
}

const hit = { dirX: 1, dirZ: 0, knockback: 0, stagger: 0 };

describe('Refractive Sentinel', () => {
  test('deflects a bolt that strikes the front shield and takes no damage', () => {
    const sim = arena();
    const e = foe(sim, 'heretic', 5);
    run(sim, 1);
    face(e, -Math.PI / 2);
    const hp = hpOf(e);
    const b = bolt(sim, e);
    expect(abilitySounds(sim, 6)).toEqual(['attack_refractive_suppressor']);
    expect(hpOf(e)).toBe(hp);
    expect(sim.world.has(b)).toBe(true);
    expect(b.get(Velocity)?.x).toBeLessThan(0);
  });

  test('is damaged by a bolt from behind', () => {
    const sim = arena();
    const e = foe(sim, 'heretic', 5);
    run(sim, 1);
    face(e, Math.PI / 2);
    const hp = hpOf(e);
    const b = bolt(sim, e);
    expect(abilitySounds(sim, 6)).toEqual([]);
    expect(hpOf(e)).toBeLessThan(hp);
    expect(sim.world.has(b)).toBe(false);
  });
});

describe('Prism Caster', () => {
  test('fractures a bolt into 3 weaker hostile projectiles, then needs its cooldown', () => {
    const sim = arena();
    const e = foe(sim, 'drone', 5);
    run(sim, 1);
    face(e, -Math.PI / 2);
    e.set(Health, { hp: 9000, max: 9000 });
    bolt(sim, e, 40);
    expect(abilitySounds(sim, 2)).toEqual(['attack_prism_optic_projector']);
    const hostile = () => [...sim.world.query(Projectile)].flatMap((p) => p.get(Projectile) ?? []);
    expect(hostile()).toHaveLength(3);
    for (const pr of hostile()) {
      expect(pr.fromPlayer).toBe(false);
      expect(pr.damage).toBeLessThan(40);
    }
    bolt(sim, e, 1);
    expect(abilitySounds(sim, 2)).toEqual([]);
    expect(hostile()).toHaveLength(3);
  });
});

describe('Optic Stalker', () => {
  test('an ambush from the cloak drops it, hits harder and leaves the player vulnerable', () => {
    const sim = arena();
    const e = foe(sim, 'runner', 1.5);
    run(sim, 1);
    expect(readSector3Behaviours(sim)?.enemies.get(e)?.cloaked).toBe(true);
    const p = playerPos(sim);
    const max = 100_000;
    const loss = (source: Entity | null) => {
      sim.player?.set(Health, { hp: max, max });
      const P = sim.player?.get(Player);
      if (P) sim.player?.set(Player, { ...P, iframes: 0 });
      hurtPlayer(sim, 200, p.x + 1, p.z, 0, source);
      return max - hpOf(sim.player as Entity);
    };
    const plain = loss(null);
    const ambush = loss(e);
    expect(abilitySounds(sim)).toEqual(['attack_optic_flanker']);
    expect(ambush).toBeGreaterThan(plain * 1.5);
    expect(readSector3Behaviours(sim)?.enemies.get(e)?.cloaked).toBe(false);
    expect(readSector3Behaviours(sim)?.vulnerabilitySteps).toBe(180);
    const vulnerable = loss(null);
    expect(vulnerable).toBeGreaterThan(plain);
    expect(vulnerable).toBeLessThan(ambush);
  });
});

describe('Monolith Warden', () => {
  test('below half health it raises a barrier that blocks cells, and the cells come back', () => {
    const sim = arena();
    const e = foe(sim, 'enforcer', 6);
    run(sim, 1);
    const walkBefore = Uint8Array.from(sim.nav.walk);
    expect(readSector3Behaviours(sim)?.barriers).toHaveLength(0);
    const h = e.get(Health) as { hp: number; max: number };
    e.set(Health, { hp: h.max * 0.4, max: h.max });
    face(e, -Math.PI / 2);
    run(sim, 1);
    expect(abilitySounds(sim)).toEqual(['attack_monolith_melee_warden']);
    const barrier = readSector3Behaviours(sim)?.barriers[0];
    if (!barrier) throw new Error('no barrier');
    expect(barrier.cells.length).toBeGreaterThan(0);
    for (const c of barrier.cells) expect(sim.nav.walk[c]).toBe(0);
    const own = playerPos(sim);
    expect(barrier.cells).not.toContain(cellAt(sim.nav, own.x, own.z));
    e.destroy();
    run(sim, 241);
    expect(readSector3Behaviours(sim)?.barriers).toHaveLength(0);
    expect(sim.nav.walk).toEqual(walkBefore);
  });
});

describe('Elite affixes', () => {
  test('every elite of a zone carries exactly one Sector III affix', () => {
    const sim = arena('triptych_monolith', true);
    foe(sim, 'enforcer', 8, true);
    run(sim, 1);
    const elites = [...sim.world.query(Enemy)].filter((e) => e.get(Enemy)?.elite);
    expect(elites.length).toBeGreaterThan(0);
    for (const e of elites) expect(readSector3Behaviours(sim)?.enemies.get(e)?.affix).toBeTruthy();
  });

  test('Prism-Shielded: immune during the pulse and status buildup goes back to the player', () => {
    const sim = arena();
    const e = foe(sim, 'enforcer', 8, true);
    run(sim, 1);
    forceSector3Affix(sim, e, 'prism_shielded');
    const seen = { immune: 0, hurt: 0, reflected: 0 };
    for (let i = 0; i < 210; i++) {
      step(sim, noActions());
      const h = e.get(Health) as { hp: number; max: number };
      e.set(Health, { hp: h.max, max: h.max });
      sim.player?.set(Health, { hp: 9000, max: 9000 });
      damageEnemy(sim, e, 50, { ...hit, ailments: { shock: 4 } });
      if (hpOf(e) === h.max) {
        seen.immune++;
        if (sim.events.some((ev) => (ev.type as string) === 'ailmentBuildup')) seen.reflected++;
      } else seen.hurt++;
    }
    expect(seen.immune).toBe(45);
    expect(seen.hurt).toBe(165);
    expect(seen.reflected).toBeGreaterThan(0);
  });
});

describe('Zone bosses', () => {
  test.each(['bloom_gallery', 'triptych_monolith', 'polarized_prism'] as const)(
    '%s: each threshold gives immunity and summons sentinels once',
    (zone) => {
      const sim = arena(zone);
      const boss = foe(sim, 'understudy', 8);
      run(sim, 1);
      const max = boss.get(Health)?.max ?? 0;
      let summoned = 0;
      for (const share of [0.74, 0.49, 0.24]) {
        boss.set(Health, { hp: max * share, max });
        run(sim, 1);
        const state = readSector3Behaviours(sim)?.enemies.get(boss);
        expect(state?.immuneSteps).toBeGreaterThan(0);
        const hp = hpOf(boss);
        damageEnemy(sim, boss, 500, hit);
        expect(hpOf(boss)).toBe(hp);
        const sentinels = [...sim.world.query(Enemy)].filter((e) => e !== boss).length;
        expect(sentinels).toBeGreaterThan(summoned);
        summoned = sentinels;
        for (let i = 0; i < 80; i++) {
          sim.player?.set(Health, { hp: 9000, max: 9000 });
          boss.set(Health, { hp, max });
          step(sim, noActions());
        }
        expect(readSector3Behaviours(sim)?.enemies.get(boss)?.immuneSteps).toBe(0);
      }
    },
  );

  test('beam split: 90 steps of warning, then 3 beams that converge on the aimed spot', () => {
    const sim = arena('polarized_prism');
    const boss = foe(sim, 'understudy', 9);
    let start = -1;
    let fired = -1;
    for (let i = 0; i < 400 && fired < 0; i++) {
      sim.player?.set(Health, { hp: 9000, max: 9000 });
      step(sim, noActions());
      const b = readSector3Behaviours(sim)?.enemies.get(boss)?.beam;
      if (start < 0 && b?.stage === 'telegraph') {
        start = i;
        const warnings = sim.events.filter(
          (ev) =>
            ev.type === 'telegraph' &&
            ev.entity === Number(boss) &&
            ev.steps === SECTOR3_BEHAVIOUR.beamTelegraphSteps,
        );
        expect(warnings).toHaveLength(3);
        for (const warning of warnings)
          expect(resolveSound(warning as AudioRoutingEvent)).toBe('telegraph_chrome_dreadnought');
      }
      if (b?.stage === 'firing') {
        fired = i;
        const attack = sim.events.filter(
          (ev) => ev.type === 'boss' && ev.kind === 'ruby_chevron_prime' && ev.action === 'attack',
        );
        expect(attack).toHaveLength(1);
        expect(resolveSound(attack[0] as AudioRoutingEvent)).toBe('attack_chrome_dreadnought');
        expect(b.beams).toHaveLength(3);
      }
    }
    expect(start).toBeGreaterThanOrEqual(0);
    expect(fired - start).toBe(SECTOR3_BEHAVIOUR.beamTelegraphSteps);
  });
});

describe('Isolation and determinism', () => {
  test('outside the gallery zones there is no behaviour state', () => {
    const sim = createSim({ seed: 7, scene: 'tenement' }) as SimInternal;
    sims.push(sim);
    run(sim, 3);
    expect(readSector3Behaviours(sim)).toBeUndefined();
  });

  test('two runs with seed 42 match after 1000 steps', () => {
    const play = () => {
      const sim = createSim({ seed: 42, scene: 'hub' }) as SimInternal;
      sims.push(sim);
      authorizeSector3Outpost3(sim);
      deploySector3Zone(sim, 'polarized_prism', { ignoreZoneLocks: true });
      foe(sim, 'understudy', 9);
      foe(sim, 'enforcer', 6, true);
      foe(sim, 'runner', 6);
      const a = noActions();
      for (let i = 0; i < 1000; i++) {
        a.attack = i % 3 !== 0;
        a.moveX = [1, 0, -1, 0][(i >> 5) & 3] as number;
        sim.player?.set(Health, { hp: 9000, max: 9000 });
        step(sim, a);
      }
      const rows = [...sim.world.query(Enemy, Position, Health)].map((e) => [
        e.get(Position)?.x,
        e.get(Position)?.z,
        hpOf(e),
        readSector3Behaviours(sim)?.enemies.get(e)?.beam?.elapsedSteps ?? null,
      ]);
      return { rows, summary: summarize(sim) };
    };
    const first = play();
    expect(first.rows.length).toBeGreaterThan(0);
    expect(play()).toEqual(first);
  });
});

test('Sector 3 skips extra shared phase shifts at 66 and 33 percent', () => {
  const sim = arena('bloom_gallery');
  const boss = foe(sim, 'understudy', 8);
  const live = registerLiveBoss(sim, boss, { zoneId: 'bloom_gallery' });
  expect(live.sector).toBe(3);
  for (const hp of [65, 32]) {
    boss.set(Health, { hp: hp + 2, max: 100 });
    run(sim, 100);
    const shifts = live.phaseShiftHistory.length;
    expect(onBossDamaged(sim, boss, hp, 100)).toBeNull();
    expect(live.invulnTicks).toBe(0);

    boss.set(Health, { hp, max: 100 });
    run(sim, 2);
    expect(live.phaseShiftHistory).toHaveLength(shifts);
    expect(live.phase).toBe(hp === 65 ? 1 : 2);
    expect(live.sequencer.phase).toBe(live.phase);
    expect(live.invulnTicks).toBe(readSector3Behaviours(sim)?.enemies.get(boss)?.immuneSteps);
    run(sim, 100);
  }
});
