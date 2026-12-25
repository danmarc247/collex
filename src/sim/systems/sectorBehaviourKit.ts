/**
 * Building blocks shared by the sector behaviour modules. The rosters' maths uses (x, y) and
 * angles from +x; the world uses (x, z) and angles from +z.
 */
import type { Entity } from 'koota';
import { hexToWorld, terrainRadius } from '../core';
import type { EnemyKind } from '../level';
import { ENEMY_STATS } from '../tuning';
import { cellAt, isLineClear, lineOfSight } from '../world/nav';
import { Body, Enemy, Facing, Position, PrevPosition, Projectile, Velocity } from '../world/traits';
import { circleFree } from './collide';
import { enemyFightLevel, hurtPlayer, spawnEnemy } from './combat';
import type { SectorIdentity } from './combatHooks';
import type { DamageSource } from './damageCause';
import { emit, must, type SimInternal } from './internal';
import { gapLevelOf } from './levelGap';

export const toMath = (worldAngle: number) => Math.PI / 2 - worldAngle;
export const toWorld = (mathAngle: number) => Math.PI / 2 - mathAngle;

export interface HostileBolt {
  readonly x: number;
  readonly z: number;
  /** World angle. */
  readonly angle: number;
  readonly speed: number;
  readonly damage: number;
  readonly radius: number;
  readonly ttl: number;
  /** Level of a source that may be gone already. */
  readonly level?: number;
}

export function spawnHostileBolt(sim: SimInternal, source: Entity, b: HostileBolt): Entity {
  const p = sim.world.spawn(
    Projectile({ kind: 'zap', fromPlayer: false, damage: b.damage, ttl: b.ttl, radius: b.radius }),
    Position({ x: b.x, z: b.z }),
    PrevPosition({ x: b.x, z: b.z }),
    Velocity({ x: Math.sin(b.angle) * b.speed, z: Math.cos(b.angle) * b.speed }),
    Facing({ angle: b.angle, prev: b.angle }),
  );
  sim.projExtra.set(p, {
    pierce: 0,
    hits: [],
    knockback: 0.3,
    stagger: 0,
    sx: b.x,
    sz: b.z,
    tx: b.x,
    tz: b.z,
    total: b.ttl,
    source: source as number,
    level: b.level ?? enemyFightLevel(sim, source),
    gapLevel: gapLevelOf(sim, source) ?? b.level,
  });
  return p;
}

/**
 * Gives every new hostile bolt of an enemy that `splits` a sibling on either side. `seen` holds the
 * bolts already looked at.
 */
export function splitFreshBolts(
  sim: SimInternal,
  seen: Set<Entity>,
  spreadRad: number,
  splits: (source: Entity) => boolean,
): void {
  for (const p of seen) if (!sim.world.has(p)) seen.delete(p);
  for (const p of [...sim.world.query(Projectile, Position, Velocity)]) {
    const pr = must(p.get(Projectile));
    if (pr.fromPlayer || pr.kind !== 'zap' || seen.has(p)) continue;
    seen.add(p);
    const source = sim.projExtra.get(p)?.source as Entity | undefined;
    if (source === undefined || !splits(source)) continue;
    const pos = must(p.get(Position));
    const vel = must(p.get(Velocity));
    for (const side of [-1, 1]) {
      seen.add(
        spawnHostileBolt(sim, source, {
          x: pos.x,
          z: pos.z,
          angle: Math.atan2(vel.x, vel.z) + side * spreadRad,
          speed: Math.hypot(vel.x, vel.z),
          damage: pr.damage,
          radius: pr.radius,
          ttl: pr.ttl,
          level: sim.projExtra.get(p)?.level,
        }),
      );
    }
  }
}

/** Spawns helpers in rings around a boss, so a wall on one side cannot swallow one. */
export function summonAround(
  sim: SimInternal,
  boss: Entity,
  at: { readonly x: number; readonly z: number; readonly level: number },
  kind: EnemyKind,
  count: number,
  levelDelta: number,
): void {
  const home = cellAt(sim.nav, at.x, at.z);
  if (home < 0) return;
  const pack = must(boss.get(Enemy)).pack;
  const spot = { x: 0, z: 0 };
  const bodyR = terrainRadius(ENEMY_STATS[kind].radius);
  let left = count;
  const col = home % sim.nav.w;
  const row = Math.floor(home / sim.nav.w);
  const spawnAt = (x: number, z: number) => {
    const helper = spawnEnemy(sim, kind, x, z, {
      pack,
      elite: false,
      level: Math.max(1, at.level - levelDelta),
      awake: true,
      angle: Math.atan2(at.x - x, at.z - z) + Math.PI,
    });
    must(sim.enemyExtra.get(helper)).bossAdd = true;
    left--;
  };
  for (let ring = 3; ring <= 8 && left > 0; ring++) {
    for (let i = 0; i < 6 && left > 0; i++) {
      const a = (i * Math.PI) / 3 + ring;
      const c = col + Math.round(Math.cos(a) * ring);
      const r = row + Math.round(Math.sin(a) * ring);
      if (c < 0 || r < 0 || c >= sim.nav.w || r >= sim.nav.h) continue;
      if (sim.nav.walk[r * sim.nav.w + c] !== 1) continue;
      hexToWorld(c, r, spot);
      if (!circleFree(sim.nav, spot.x, spot.z, bodyR)) continue;
      if (!isLineClear(sim.nav, at.x, at.z, spot.x, spot.z)) continue;
      spawnAt(spot.x, spot.z);
    }
  }
  // Fallback for tight arenas: only allow walkable + wall-LOS spots so adds never spawn behind walls.
  if (left === count) {
    for (let ring = 1; ring <= 8 && left > 0; ring++) {
      for (let i = 0; i < 6 && left > 0; i++) {
        const a = (i * Math.PI) / 3 + ring;
        const c = col + Math.round(Math.cos(a) * ring);
        const r = row + Math.round(Math.sin(a) * ring);
        if (c < 0 || r < 0 || c >= sim.nav.w || r >= sim.nav.h) continue;
        if (sim.nav.walk[r * sim.nav.w + c] !== 1) continue;
        hexToWorld(c, r, spot);
        if (!lineOfSight(sim.nav, sim.level, at.x, at.z, spot.x, spot.z)) continue;
        spawnAt(spot.x, spot.z);
      }
    }
  }
}

/** A circle on the floor that hurts the player when its warning time is over. */
export interface Blast {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly damage: number;
  /** Level of the enemy that caused it. */
  readonly level: number;
  readonly warnSteps: number;
  /** Who caused it, for the death recap. */
  readonly source: DamageSource;
  steps: number;
}

/** A dead elite, described by what its sector still knows. */
export const deadElite = (st: SectorIdentity & { readonly kind: EnemyKind }): DamageSource => ({
  id: st.archetype ?? st.kind,
  rank: 'elite',
  affixes: st.affix ? [st.affix.id] : [],
});

export function warnBlast(
  sim: SimInternal,
  blasts: Blast[],
  source: { readonly entity: Entity; readonly kind: EnemyKind },
  b: Omit<Blast, 'steps'>,
): void {
  blasts.push({ ...b, steps: b.warnSteps });
  emit(sim, {
    type: 'telegraph',
    entity: source.entity as number,
    kind: source.kind,
    x: b.x,
    z: b.z,
    angle: 0,
    arc: Math.PI * 2,
    range: b.radius,
    steps: b.warnSteps,
  });
}

/** Counts the blasts down and returns those still waiting. */
export function stepBlasts(sim: SimInternal, blasts: Blast[]): Blast[] {
  if (blasts.length === 0) return blasts;
  return blasts.filter((b) => {
    if (--b.steps > 0) return true;
    emit(sim, { type: 'explosion', x: b.x, z: b.z, radius: b.radius });
    const pp = sim.player?.get(Position);
    const r = sim.player?.get(Body)?.radius ?? 0.4;
    if (pp && Math.hypot(pp.x - b.x, pp.z - b.z) <= b.radius + r)
      hurtPlayer(sim, b.damage, b.x, b.z, 0.5, null, {
        attackerLevel: b.level,
        warnSteps: b.warnSteps,
        cause: { kind: 'explosion', source: b.source },
      });
    return false;
  });
}

/**
 * Limits how often a whole zone may use an ability. Swarms hold up to 24 enemies of a kind; without
 * a limit their abilities would arrive in the same moment.
 */
export interface AbilityBudget {
  readonly max: number;
  readonly windowSteps: number;
  readonly used: number[];
}

export const createBudget = (max: number, windowSteps: number): AbilityBudget => ({
  max,
  windowSteps,
  used: [],
});

/** Whether `spend` would succeed. */
export const canSpend = (budget: AbilityBudget, tick: number): boolean =>
  budget.used.filter((at) => tick - at < budget.windowSteps).length < budget.max;

export function spend(budget: AbilityBudget, tick: number): boolean {
  while (budget.used.length > 0 && tick - (budget.used[0] ?? 0) >= budget.windowSteps) budget.used.shift();
  if (budget.used.length >= budget.max) return false;
  budget.used.push(tick);
  return true;
}
