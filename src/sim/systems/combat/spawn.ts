import { type Entity, getStore, type World } from 'koota';
import { entityIndex, linear } from '../../core';
import { TILESET_ECOLOGIES } from '../../enemies';
import type { EnemyKind } from '../../level';
import { ENEMY, ENEMY_STATS, RATING } from '../../tuning';
import { Q_ENEMY, Q_ENEMY_POS } from '../../world/queries';
import { Body, Enemy, Facing, Health, Position, PrevPosition, Tactic, Velocity } from '../../world/traits';
import {
  type BossSpawnAheadOptions,
  type BossSpawnPlacementResult,
  findBossSpawnAheadOfPlayer,
  registerLiveBoss,
  type Sector1ZoneBossId,
} from '../bossChoreography';
import { type EnemyExtra, emit, must, run, type SimInternal } from '../internal';
import { supportState } from '../supportRoles/state';
import { emitAudioEvent, eventName } from './combatModifiers';
import { getEnemyLiveState, getWorldBaseHpMultMap, setEnemyLiveState } from './enemyState';

export interface EnemiesInitState {
  dirty: boolean;
  skippedRefLv1: boolean;
  lastS2Meta: SimInternal['sector2EntityMeta'];
}

const initStateByWorld = new WeakMap<World, EnemiesInitState>();

/** Returns the per-world enemy initialization dirty-tracking state, if any. */
export function getEnemiesInitState(world: World): EnemiesInitState | undefined {
  return initStateByWorld.get(world);
}

/** Stores or updates the per-world enemy initialization dirty-tracking state. */
export function setEnemiesInitState(world: World, state: EnemiesInitState): void {
  initStateByWorld.set(world, state);
}

/** Marks a world as having uninitialized enemies so `initializeLiveEnemies` scans on the next call. */
export function markEnemiesInitDirty(world: World): void {
  const state = initStateByWorld.get(world);
  if (state) state.dirty = true;
  else initStateByWorld.set(world, { dirty: true, skippedRefLv1: false, lastS2Meta: undefined });
}

/** hp/damage multiplier of an enemy level. */
export const levelMult = (level: number) => linear(1, ENEMY.levelScale, level - 1);

/** Chance that a waking enemy is promoted to elite at the given Friction. */
export const elitePromotionChance = (friction: number) => linear(0, 1 / RATING.eliteDiv, friction);

export function enemyDamage(kind: EnemyKind, level: number, elite: boolean): number {
  return ENEMY_STATS[kind].damage * levelMult(level) * (elite ? ENEMY.eliteDamage : 1);
}

export function enemyMaxHp(kind: EnemyKind, level: number, elite: boolean): number {
  return Math.round(ENEMY_STATS[kind].hp * levelMult(level) * (elite ? ENEMY.eliteHp : 1));
}

export function spawnEnemy(
  sim: SimInternal,
  kind: EnemyKind,
  x: number,
  z: number,
  o: {
    pack: number;
    elite: boolean;
    level: number;
    awake?: boolean;
    guard?: boolean;
    angle?: number;
    /** Species health multiplier (ecology roster); 1 when absent. */
    hpMult?: number;
    /** Damage factor of the floor; 1 when absent. */
    damageMult?: number;
  },
): Entity {
  const S = ENEMY_STATS[kind];
  const hp = Math.max(1, Math.round(enemyMaxHp(kind, o.level, o.elite) * (o.hpMult ?? 1)));
  const angle = o.angle ?? 0;
  const e = sim.world.spawn(
    Enemy({
      kind,
      state: o.awake ? 'chase' : 'idle',
      pack: o.pack,
      elite: o.elite,
      level: o.level,
      awake: o.awake ?? false,
    }),
    Position({ x, z }),
    PrevPosition({ x, z }),
    Facing({ angle, prev: angle }),
    Velocity,
    Body({ radius: S.radius * (o.elite ? ENEMY.eliteRadius : 1) }),
    Health({ hp, max: hp }),
    Tactic,
  );
  const extra: EnemyExtra = {
    tx: x,
    tz: z,
    side: sim.rng.spawn.chance(0.5) ? 1 : -1,
    struck: false,
    summons: 0,
    summonPending: false,
    leashArmed: true,
    pause: 0,
    guard: o.guard ?? false,
    floorDamage: o.damageMult ?? 1,
  };
  const baseHpMult = o.hpMult ?? 1;
  if (baseHpMult !== 1) getWorldBaseHpMultMap(sim.world).set(e, baseHpMult);
  sim.enemyExtra.set(e, extra);
  if (extra.guard) sim.guards++;
  markEnemiesInitDirty(sim.world);
  return e;
}

export interface SpawnZoneBossAheadOptions extends BossSpawnAheadOptions {
  readonly level?: number;
  readonly pack?: number;
  readonly awake?: boolean;
  readonly guard?: boolean;
  readonly hpMult?: number;
  readonly seed?: number;
}

/**
 * Spawns a Sector 1 Zone Boss (`corroded_noir`, `subdeck_media`, or `cyanotype_vault`)
 * `6–8 m` ahead of K-04 on walkable floor and registers its 3-phase choreography state.
 */
export function spawnZoneBossAheadOfPlayer(
  sim: SimInternal,
  zoneId: Sector1ZoneBossId,
  opts: SpawnZoneBossAheadOptions = {},
): { readonly entity: Entity; readonly placement: BossSpawnPlacementResult } {
  const eco = TILESET_ECOLOGIES[zoneId];
  const bossSpec = eco?.boss;
  const kind: EnemyKind = bossSpec?.baseKind ?? 'understudy';
  const placement = findBossSpawnAheadOfPlayer(sim, {
    ...opts,
    bodyRadius: opts.bodyRadius ?? ENEMY_STATS[kind].radius,
  });
  const entity = spawnEnemy(sim, kind, placement.x, placement.z, {
    pack: opts.pack ?? 9999,
    elite: false,
    level: opts.level ?? Math.max(1, run(sim.world).level),
    awake: opts.awake ?? true,
    guard: opts.guard ?? false,
    angle: placement.facingToPlayer,
    hpMult: opts.hpMult ?? bossSpec?.hpMult ?? 1,
  });
  registerLiveBoss(sim, entity, { zoneId, seed: opts.seed });
  return { entity, placement };
}

/**
 * Wakes every sleeping member of a pack (elite promotion by Friction, Cardboard Pack Cue fragility)
 * and naturally communicates with nearby unalerted packs (bounded radius & seeded randomness
 * so adjacent packs can chain-pull organically without pulling the entire map).
 */
export function wakePack(sim: SimInternal, pack: number, chainDepth = 0): void {
  const friction = run(sim.world).friction;
  let count = 0;
  let sx = 0;
  let sz = 0;
  let hasScout = false;
  let leadKind: EnemyKind | null = null;
  let leadEntity: Entity | null = null;
  const fragile = sim.fragileNext;
  const enemies = sim.world.query(Q_ENEMY);
  if (!enemies.length) return;
  // A wake can chain to two more packs. Only copy records we actually change.
  const enemy = getStore(sim.world, Enemy);
  let position: ReturnType<typeof getStore<typeof Position>> | null = null;
  for (const e of enemies) {
    const row = entityIndex(e as number);
    if (enemy.pack[row] !== pack || enemy.awake[row]) continue;
    const E = must(e.get(Enemy));
    E.awake = true;
    E.state = 'chase';
    E.stateSteps = 0;
    if (leadKind === null || (leadKind === 'understudy' && E.kind !== 'understudy')) {
      leadKind = E.kind;
      leadEntity = e;
    }
    if (E.kind === 'runner' || E.kind === 'drone') hasScout = true;
    if (fragile) E.fragile = true;
    if (
      !E.elite &&
      E.kind !== 'understudy' &&
      !supportState(sim.world, e) &&
      friction > 0 &&
      sim.rng.spawn.chance(elitePromotionChance(friction))
    ) {
      E.elite = true;
      const h = must(e.get(Health));
      const max = Math.max(1, Math.round(h.max * ENEMY.eliteHp));
      const hp = h.hp > 0 ? Math.max(1, Math.round((h.hp / Math.max(1, h.max)) * max)) : 0;
      e.set(Health, { hp, max });
      e.set(Body, { radius: must(e.get(Body)).radius * ENEMY.eliteRadius });
      const live = getEnemyLiveState(sim.world, e);
      if (live) {
        setEnemyLiveState(sim.world, e, { ...live, role: 'elite', category: 'rare' });
      }
    }
    e.set(Enemy, E);
    if (!e.has(Position)) throw Error('missing Position');
    position ??= getStore(sim.world, Position);
    sx += position.x[row] as number;
    sz += position.z[row] as number;
    count++;
  }
  if (count === 0) return;
  if (fragile) sim.fragileNext = false;
  const cx = sx / count;
  const cz = sz / count;
  emit(sim, { type: 'wake', pack, x: cx, z: cz, count });
  if (leadKind && leadKind !== 'understudy') {
    emitAudioEvent(sim, {
      type: 'aggro',
      kind: leadKind,
      ...(leadEntity !== null ? eventName(sim, leadEntity) : {}),
      x: cx,
      z: cz,
    });
  }

  // Organic pack-to-pack communication: pull 0–2 nearby packs with seeded probability (never cascades past depth 1).
  if (chainDepth < 1) {
    const commRadius = hasScout ? 13.5 : 10.5;
    const commR2 = commRadius * commRadius;
    const nearbyPacks = new Set<number>();
    const posStore = position ?? getStore(sim.world, Position);
    for (const other of sim.world.query(Q_ENEMY_POS)) {
      const row = entityIndex(other as number);
      const otherPack = enemy.pack[row] as number;
      if (enemy.awake[row] || otherPack === pack) continue;
      const d2 = ((posStore.x[row] as number) - cx) ** 2 + ((posStore.z[row] as number) - cz) ** 2;
      if (d2 <= commR2) nearbyPacks.add(otherPack);
    }
    let pulled = 0;
    const pullChance = hasScout ? 0.58 : 0.42;
    for (const nextPack of nearbyPacks) {
      if (pulled >= 2) break;
      if (sim.rng.spawn.chance(pullChance)) {
        pulled++;
        wakePack(sim, nextPack, chainDepth + 1);
      }
    }
  }
}
