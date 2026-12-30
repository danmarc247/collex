/**
 * Building blocks shared by the sector behaviour modules. The rosters' maths uses (x, y) and
 * angles from +x; the world uses (x, z) and angles from +z.
 */
import { type Entity, getStore } from 'koota';
import { hexToWorld, terrainRadius } from '../core';
import type { EnemyKind } from '../level';
import { ENEMY_STATS } from '../tuning';
import { cellAt, isLineClear, lineOfSight } from '../world/nav';
import { Q_PROJ_POS_VEL } from '../world/queries';
import { Body, Enemy, Facing, Position, PrevPosition, Projectile, Velocity } from '../world/traits';
import { type AilmentId, applyAilmentBuildup } from './ailments';
import { circleFree } from './collide';
import { enemyDamage, enemyFightLevel, hurtPlayer, spawnEnemy } from './combat';
import type { SectorIdentity } from './combatHooks';
import type { DamageSource } from './damageCause';
import { emit, must, type SimInternal } from './internal';
import { gapLevelOf } from './levelGap';
import { type Spot, strikeReaches, strikeThreat } from './preciseDodge';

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
 * bolts already looked at. Pass `hasSplitter = false` when no tracked enemy can split to skip querying.
 */
export function splitFreshBolts(
  sim: SimInternal,
  seen: Set<Entity>,
  spreadRad: number,
  splits: (source: Entity) => boolean,
  hasSplitter = true,
): void {
  if (seen.size > 0) for (const p of seen) if (!sim.world.has(p)) seen.delete(p);
  if (!hasSplitter) return;
  const list = sim.world.query(Q_PROJ_POS_VEL);
  if (list.length === 0) return;
  const projStore = getStore(sim.world, Projectile);
  const posStore = getStore(sim.world, Position);
  const velStore = getStore(sim.world, Velocity);
  for (let i = 0; i < list.length; i++) {
    const p = list[i] as Entity;
    const row = (p as number) & 0xfffff;
    if (projStore.fromPlayer[row] || projStore.kind[row] !== 'zap' || seen.has(p)) continue;
    seen.add(p);
    const ex = sim.projExtra.get(p);
    const source = ex?.source as Entity | undefined;
    if (source === undefined || !splits(source)) continue;
    const px = posStore.x[row] as number;
    const pz = posStore.z[row] as number;
    const vx = velStore.x[row] as number;
    const vz = velStore.z[row] as number;
    const angle = Math.atan2(vx, vz);
    const speed = Math.hypot(vx, vz);
    const damage = projStore.damage[row] as number;
    const radius = projStore.radius[row] as number;
    const ttl = projStore.ttl[row] as number;
    for (const side of [-1, 1]) {
      seen.add(
        spawnHostileBolt(sim, source, {
          x: px,
          z: pz,
          angle: angle + side * spreadRad,
          speed,
          damage,
          radius,
          ttl,
          level: ex?.level,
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

export const SECTOR_PLAYER_AILMENT = {
  thermal_burn: 'burn',
  arc_shock: 'shock',
  corrosive_acid: 'poison',
} as const;

export function applyAffixAilment(
  sim: SimInternal,
  affix: {
    readonly id: string;
    readonly ailment?: {
      readonly kind: keyof typeof SECTOR_PLAYER_AILMENT;
      readonly hitBuildup: number;
    } | null;
  } | null,
  source: Entity | null,
): void {
  const ailment = affix?.ailment;
  if (ailment)
    applyAilmentBuildup(
      sim,
      SECTOR_PLAYER_AILMENT[ailment.kind],
      ailment.hitBuildup,
      affix.id,
      source ?? undefined,
    );
}

export function reflectPlayerAilments(
  sim: SimInternal,
  ailments: Partial<Record<string, number>> | undefined,
  ratio: number,
  sourceId: string,
  entity: Entity,
): void {
  if (!ailments || ratio <= 0) return;
  for (const [id, amount] of Object.entries(ailments)) {
    // The player has no cryo ailment.
    if (id === 'cryo' || !amount) continue;
    applyAilmentBuildup(sim, id as AilmentId, amount * ratio, sourceId, entity);
  }
}

export function warnDeadEliteBlast(
  sim: SimInternal,
  blasts: Blast[],
  e: Entity,
  st: SectorIdentity & {
    readonly kind: EnemyKind;
    readonly floorDamage: number;
    readonly x: number;
    readonly z: number;
    readonly level: number;
  },
  affix: { readonly deathExplosionRadius: number; readonly deathExplosionDamageMult: number } | null,
  warnSteps: number,
): void {
  if (!affix || affix.deathExplosionRadius <= 0) return;
  warnBlast(
    sim,
    blasts,
    { entity: e, kind: st.kind },
    {
      x: st.x,
      z: st.z,
      radius: affix.deathExplosionRadius,
      damage: enemyDamage(st.kind, st.level, true) * st.floorDamage * affix.deathExplosionDamageMult,
      level: st.level,
      warnSteps,
      source: deadElite(st),
    },
  );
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
export function canSpend(budget: AbilityBudget, tick: number): boolean {
  const used = budget.used;
  const win = budget.windowSteps;
  let active = 0;
  for (let i = 0; i < used.length; i++) {
    if (tick - (used[i] as number) < win) active++;
  }
  return active < budget.max;
}

export function spend(budget: AbilityBudget, tick: number): boolean {
  while (budget.used.length > 0 && tick - (budget.used[0] ?? 0) >= budget.windowSteps) budget.used.shift();
  if (budget.used.length >= budget.max) return false;
  budget.used.push(tick);
  return true;
}

/** One blow of `e` that lands in this step on everything within `reach` of `at`. */
export function blowAround(
  sim: SimInternal,
  e: Entity,
  at: Spot,
  reach: number,
  damage: number,
  knockback: number,
  player: Spot,
): void {
  const threat = strikeThreat(sim, e);
  if (strikeReaches(sim, threat, player, (p) => Math.hypot(p.x - at.x, p.z - at.z) <= reach))
    hurtPlayer(sim, damage, at.x, at.z, knockback, e, { threat });
}
