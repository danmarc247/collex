import type { Entity, World } from 'koota';
import { type BossPhase, resolveBossPhase } from '../../ai/bossChoreography';
import { LATE_ZONE_BOSS_PROFILES } from '../../enemies/lateZoneBosses';
import { Health } from '../../traits';
import { SECTOR1_ZONE_BOSS_SPECS } from './specs';
import type {
  BossAttackEffect,
  LiveBossAttackTelegraph,
  LiveBossChoreographyState,
  PhaseShiftKnockbackImpulse,
  PhaseShiftRingTelegraph,
  Sector2BossAddSpawnRequest,
} from './types';

interface WorldBossStore {
  readonly bosses: Map<Entity, LiveBossChoreographyState>;
  readonly pendingKnockbacks: PhaseShiftKnockbackImpulse[];
  readonly pendingAddSpawns: Sector2BossAddSpawnRequest[];
  readonly pendingAttackEffects: BossAttackEffect[];
}

const worldBossStores = new WeakMap<World, WorldBossStore>();

export function getWorldBossStore(world: World): WorldBossStore {
  let store = worldBossStores.get(world);
  if (!store) {
    store = {
      bosses: new Map<Entity, LiveBossChoreographyState>(),
      pendingKnockbacks: [],
      pendingAddSpawns: [],
      pendingAttackEffects: [],
    };
    worldBossStores.set(world, store);
  }
  return store;
}

/**
 * Id of the sound set of a registered zone boss of Sectors I and III to V; `undefined` for other bosses, and for
 * a boss whose zone is not known (it keeps the shared cues).
 */
export function zoneBossSoundId(world: World, entity: Entity): string | undefined {
  const state = worldBossStores.get(world)?.bosses.get(entity);
  if (!state?.zoneKnown) return undefined;
  if (state.lateZoneId) return LATE_ZONE_BOSS_PROFILES[state.lateZoneId].soundId;
  return state.sector === 1 ? SECTOR1_ZONE_BOSS_SPECS[state.zoneId].soundId : undefined;
}

/** Returns live boss choreography state for `entity`, or `undefined` if unregistered. */
export function getLiveBossState(world: World, entity: Entity): LiveBossChoreographyState | undefined {
  return worldBossStores.get(world)?.bosses.get(entity);
}

/** Removes boss choreography tracking for a defeated/destroyed boss entity. */
export function clearLiveBossState(world: World, entity: Entity): void {
  worldBossStores.get(world)?.bosses.delete(entity);
}

/** True while the boss is inside its `48`-tick (`0.8 s`) phase-shift invulnerability period. */
export function isBossInvulnerable(world: World, entity: Entity): boolean {
  const st = worldBossStores.get(world)?.bosses.get(entity);
  return st !== undefined && st.invulnTicks > 0;
}

/** Remaining invulnerability ticks (`0..48`) for a boss entity. */
export function getBossInvulnTicks(world: World, entity: Entity): number {
  return worldBossStores.get(world)?.bosses.get(entity)?.invulnTicks ?? 0;
}

/**
 * The phase the fight of a boss is in. The boss bar, the tension and the music all read it here, so they
 * change together with the fight. Before the first step of the fight the health decides.
 */
export function getBossPhase(world: World, entity: Entity): BossPhase {
  const live = worldBossStores.get(world)?.bosses.get(entity);
  if (live) return live.phase;
  const health = world.has(entity) ? entity.get(Health) : undefined;
  return health ? resolveBossPhase(health.hp, health.max) : 1;
}

// Most steps have no pending effects or live telegraphs. Never expose a mutable shared list.
const EMPTY: readonly never[] = Object.freeze([]);

/** Drains and returns all emitted `phaseShiftKnockback` impulses queued on `world`. */
export function drainPhaseShiftKnockbacks(world: World): readonly PhaseShiftKnockbackImpulse[] {
  const store = worldBossStores.get(world);
  if (!store || store.pendingKnockbacks.length === 0) return EMPTY;
  return store.pendingKnockbacks.splice(0, store.pendingKnockbacks.length);
}

/** Drains queued Sector 2 boss phase add-spawn requests for `enemies.ts`. */
export function drainPendingBossAddSpawns(world: World): readonly Sector2BossAddSpawnRequest[] {
  const store = worldBossStores.get(world);
  if (!store || store.pendingAddSpawns.length === 0) return EMPTY;
  return store.pendingAddSpawns.splice(0, store.pendingAddSpawns.length);
}

/** Drains queued boss attack hit/vortex effects for `enemies.ts`. */
export function drainPendingBossAttackEffects(world: World): readonly BossAttackEffect[] {
  const store = worldBossStores.get(world);
  if (!store || store.pendingAttackEffects.length === 0) return EMPTY;
  return store.pendingAttackEffects.splice(0, store.pendingAttackEffects.length);
}

/** Returns active phase-shift shockwave ring telegraphs for all living bosses in `world`. */
export function getActivePhaseShiftRings(world: World): readonly PhaseShiftRingTelegraph[] {
  const store = worldBossStores.get(world);
  if (!store) return EMPTY;
  let rings: PhaseShiftRingTelegraph[] | undefined;
  for (const st of store.bosses.values()) {
    if (!st.activePhaseShiftRing?.active) continue;
    rings ??= [];
    rings.push(st.activePhaseShiftRing);
  }
  return rings ?? EMPTY;
}

/** Returns active attack telegraphs for all living bosses in `world`. */
export function getActiveLiveBossTelegraphs(world: World): readonly LiveBossAttackTelegraph[] {
  const store = worldBossStores.get(world);
  if (!store) return EMPTY;
  let list: LiveBossAttackTelegraph[] | undefined;
  for (const st of store.bosses.values()) {
    if (!st.activeAttackTelegraph?.active) continue;
    list ??= [];
    list.push(st.activeAttackTelegraph);
  }
  return list ?? EMPTY;
}
