/** The sole projection of ECS poses, inventory and combat data used during a presentation frame. */
import type { Entity, TraitRecord } from 'koota';
import type { ObservationHeader, ObservedEntity, ObservedMotion } from '../shared/observations';
import type { InventoryState } from './items';
import type { Sim } from './sim';
import { getVolatileSlagClouds, readEnemyAilmentBits } from './systems/ailmentCombos';
import { getAilmentState } from './systems/ailments';
import {
  getActiveLiveBossTelegraphs,
  getActivePhaseShiftRings,
  getBossInvulnTicks,
  getBossPhase,
  getLiveBossState,
} from './systems/bossChoreography';
import { getActiveChassisProfile } from './systems/chassisProfiles';
import { type EnemyLiveState, getEnemyLiveState } from './systems/combat/enemyState';
import { speciesSize } from './systems/enemies/species';
import { readEnemyAuras } from './systems/enemyAuras';
import { must, type SimInternal } from './systems/internal';
import { readLateZoneHazards } from './systems/lateZoneHazards';
import { type ObservedPoint, readPoint } from './systems/pointOfInterest';
import { readSector3Behaviours } from './systems/sector3Behaviours';
import { readSector4Behaviours } from './systems/sector4Behaviours';
import { readSector5Behaviours } from './systems/sector5Behaviours';
import { type ObservedSkillEffect, observeLastingEffects } from './systems/skills';
import { readSupport, type SupportView } from './systems/supportRoles';
import {
  Body,
  Clock,
  Corpse,
  Decoy,
  Drop,
  Enemy,
  Facing,
  Health,
  Inventory,
  Npc,
  Player,
  Position,
  PrevPosition,
  Projectile,
  PropEntity,
  Run,
  Velocity,
  VendorStock,
} from './traits';

export type { ObservedPoint } from './systems/pointOfInterest';
export type { ObservedSkillEffect, SupportView };

type Vitals = { readonly health: TraitRecord<typeof Health> | null };
export interface ObservedEnemy extends ObservedMotion, Vitals {
  readonly enemy: TraitRecord<typeof Enemy>;
  readonly radius: number;
  /** Size factor of the species on top of the size of the kind. */
  readonly size: number;
  /** Sum of the `AILMENT_BIT` flags that are active. */
  readonly ailments: number;
  readonly phase: ReturnType<typeof getBossPhase>;
  readonly invulnerable: number;
  readonly attackProgress: number | null;
  readonly live: EnemyLiveState | null;
  readonly capstone: boolean;
  readonly boss: boolean;
  /** What it does as a support enemy. */
  readonly support: SupportView | null;
}
export interface WorldObservation extends ObservationHeader {
  readonly effects: ReturnType<typeof observeEffects>;
  /** The locked store or rigged offer of this floor. */
  readonly point: ObservedPoint | null;
  readonly ailments: ReturnType<typeof getAilmentState>;
  readonly chassis: ReturnType<typeof getActiveChassisProfile>;
  readonly auras: ReturnType<typeof readEnemyAuras>;
  readonly slagClouds: ReturnType<typeof getVolatileSlagClouds>;
  /** Skills that act later or for a while, oldest first. */
  readonly skillEffects: readonly ObservedSkillEffect[];
  readonly rings: ReturnType<typeof getActivePhaseShiftRings>;
  readonly telegraphs: ReturnType<typeof getActiveLiveBossTelegraphs>;
  readonly run: TraitRecord<typeof Run> | null;
  readonly inventory: InventoryState | null;
  readonly stock: TraitRecord<typeof VendorStock> | null;
  /** Crew of the outpost and people of the field encounters. */
  readonly npcs: readonly TraitRecord<typeof Npc>[];
  readonly players: readonly (ObservedMotion & Vitals & { readonly player: TraitRecord<typeof Player> })[];
  readonly enemies: readonly ObservedEnemy[];
  readonly corpses: readonly (ObservedMotion & { readonly corpse: TraitRecord<typeof Corpse> })[];
  readonly projectiles: readonly (ObservedMotion & { readonly projectile: TraitRecord<typeof Projectile> })[];
  readonly drops: readonly (ObservedEntity & { readonly drop: TraitRecord<typeof Drop> })[];
  readonly decoys: readonly (ObservedEntity & { readonly steps: number })[];
  readonly props: readonly (ObservedEntity & { readonly prop: TraitRecord<typeof PropEntity> })[];
}

function motion(entity: Entity): ObservedMotion {
  const position = must(entity.get(Position));
  return {
    id: Number(entity),
    position,
    previous: entity.get(PrevPosition) ?? position,
    facing: entity.get(Facing) ?? null,
    velocity: entity.get(Velocity) ?? null,
  };
}

/** Inventory and stock are mutable records. Reuse unchanged copies, never the originals. */
const copies = new WeakMap<object, object>();
function copyRecord<T>(source: T): T {
  if (!source || typeof source !== 'object') return source;
  const previous = copies.get(source) as Record<string, unknown> | undefined;
  const keys = Object.keys(source);
  const result = (Array.isArray(source) ? new Array(source.length) : {}) as Record<string, unknown>;
  let same = previous !== undefined;
  let count = 0;
  for (const key of keys) {
    const value = copyRecord((source as Record<string, unknown>)[key]);
    if (value === undefined) continue;
    count++;
    if (!Object.is(value, previous?.[key])) same = false;
    if (key === '__proto__') Object.defineProperty(result, key, { value, enumerable: true });
    else result[key] = value;
  }
  if (same && previous && Object.keys(previous).length === count) return previous as T;
  copies.set(source, Object.freeze(result));
  return result as T;
}

function abilities<T>(enemies: ReadonlyMap<Entity, T>) {
  return Array.from(enemies, ([id, state]) => [Number(id), copyRecord(state)] as const);
}

/** Leave level objects, cooldown budgets and ECS maps inside the simulation. */
function observeEffects(sim: Sim) {
  const gallery = readSector3Behaviours(sim);
  const bleach = readSector4Behaviours(sim);
  const collapse = readSector5Behaviours(sim);
  const zone = readLateZoneHazards(sim);
  return {
    gallery: gallery
      ? {
          enemies: abilities(gallery.enemies),
          barriers: copyRecord(gallery.barriers),
          flares: copyRecord(gallery.flares),
          vulnerabilitySteps: gallery.vulnerabilitySteps,
        }
      : null,
    bleach: bleach
      ? {
          enemies: abilities(bleach.enemies),
          blasts: copyRecord(bleach.blasts),
          hazards: copyRecord(bleach.hazards),
          vulnerabilitySteps: bleach.vulnerabilitySteps,
          chill: bleach.chill,
          frozenSteps: bleach.frozenSteps,
          draining: bleach.draining,
        }
      : null,
    collapse: collapse
      ? {
          enemies: abilities(collapse.enemies),
          blasts: copyRecord(collapse.blasts),
          fields: copyRecord(collapse.fields),
          anomalyFade: collapse.anomalyFade,
          anomalyStacks: collapse.anomalyStacks,
        }
      : null,
    zone: zone ? { spec: copyRecord(zone.spec), hazards: copyRecord(zone.hazards) } : null,
  };
}

function project(sim: Sim): WorldObservation {
  const world = sim.world;
  const clock = world.get(Clock);
  const enemies: ObservedEnemy[] = [];
  for (const e of world.query(Enemy, Position)) {
    const enemy = must(e.get(Enemy));
    const live = getEnemyLiveState(world, e);
    const meta = (sim as SimInternal).sector2EntityMeta?.[Number(e)];
    const boss = enemy.kind === 'understudy';
    enemies.push({
      ...motion(e),
      enemy,
      health: e.get(Health) ?? null,
      radius: e.get(Body)?.radius ?? 0.45,
      size: speciesSize(world, e),
      support: readSupport(world, e),
      ailments: readEnemyAilmentBits(sim, e),
      live: live
        ? {
            ...live,
            affixes: [...live.affixes],
            ...((meta?.act2Affixes ?? live.act2Affixes)
              ? { act2Affixes: [...(meta?.act2Affixes ?? live.act2Affixes ?? [])] }
              : {}),
          }
        : null,
      boss: boss || !!meta?.isBoss || enemy.pack === 9999,
      capstone: !!meta?.isCapstone,
      phase: boss ? getBossPhase(world, e) : 1,
      attackProgress: boss ? (getLiveBossState(world, e)?.activeAttackTelegraph?.progress ?? null) : null,
      invulnerable: boss ? getBossInvulnTicks(world, e) : 0,
    });
  }
  return {
    effects: observeEffects(sim),
    point: copyRecord(readPoint(sim)),
    ailments: copyRecord(getAilmentState(sim)),
    chassis: getActiveChassisProfile(sim),
    auras: readEnemyAuras(world),
    slagClouds: getVolatileSlagClouds(sim),
    skillEffects: observeLastingEffects(sim),
    rings: copyRecord(getActivePhaseShiftRings(world)),
    telegraphs: copyRecord(getActiveLiveBossTelegraphs(world)),
    tick: clock?.tick ?? 0,
    seed: clock?.seed ?? 0,
    removed: [],
    zoneId: sim.level?.zoneId ?? null,
    tilesetId: sim.level?.tilesetId ?? null,
    run: world.get(Run) ?? null,
    inventory: copyRecord(world.get(Inventory) ?? null),
    stock: copyRecord(world.get(VendorStock) ?? null),
    npcs: Array.from(world.query(Npc), (e) => must(e.get(Npc))),
    players: Array.from(world.query(Player, Position), (e) => ({
      ...motion(e),
      player: must(e.get(Player)),
      health: e.get(Health) ?? null,
    })),
    enemies,
    corpses: Array.from(world.query(Corpse, Position), (e) => ({
      ...motion(e),
      corpse: must(e.get(Corpse)),
    })),
    projectiles: Array.from(world.query(Projectile, Position), (e) => ({
      ...motion(e),
      projectile: must(e.get(Projectile)),
    })),
    drops: Array.from(world.query(Drop, Position), (e) => ({
      id: Number(e),
      position: must(e.get(Position)),
      drop: { ...must(e.get(Drop)), item: copyRecord(e.get(Drop)?.item ?? null) },
    })),
    decoys: Array.from(world.query(Decoy, Position), (e) => ({
      id: Number(e),
      position: must(e.get(Position)),
      steps: must(e.get(Decoy)).steps,
    })),
    props: Array.from(world.query(PropEntity, Position), (e) => ({
      id: Number(e),
      position: must(e.get(Position)),
      prop: must(e.get(PropEntity)),
    })),
  };
}

const frames = new WeakMap<Sim, WorldObservation>();
/** Explicit scope allows menu actions and level travel to change the world without a new tick. */
export function withObservationFrame<T>(sim: Sim, render: () => T): T {
  if (frames.has(sim)) return render();
  frames.set(sim, project(sim));
  try {
    return render();
  } finally {
    frames.delete(sim);
  }
}
export function observeWorld(sim: Sim): WorldObservation {
  return frames.get(sim) ?? project(sim);
}

/** Delta bookkeeping belongs to each subscriber, independent of render and simulation cadence. */
export function createWorldObserver(sim: Sim): () => WorldObservation {
  let previous = new Set<number>();
  return () => {
    const frame = observeWorld(sim);
    const next = new Set<number>();
    for (const group of [
      frame.players,
      frame.enemies,
      frame.corpses,
      frame.projectiles,
      frame.drops,
      frame.decoys,
      frame.props,
    ]) {
      for (const row of group) next.add(row.id);
    }
    const removed = Array.from(previous).filter((id) => !next.has(id));
    previous = next;
    return { ...frame, removed };
  };
}

const indices = new WeakMap<WorldObservation, Map<number, ObservedEnemy>>();
/** Full packed ids prevent a stale attack or outline from selecting a recycled slot. */
export function observedEnemy(frame: WorldObservation, id: number): ObservedEnemy | undefined {
  let index = indices.get(frame);
  if (!index) {
    index = new Map();
    for (const enemy of frame.enemies) index.set(enemy.id, enemy);
    indices.set(frame, index);
  }
  return index.get(id);
}

/** Outside presentation, menu queries only need the latest run or bag. */
export function observeRun(sim: Sim): TraitRecord<typeof Run> | undefined {
  const frame = frames.get(sim);
  return frame ? (frame.run ?? undefined) : sim.world.get(Run);
}

export function observeInventory(sim: Sim): InventoryState | undefined {
  const frame = frames.get(sim);
  return frame ? (frame.inventory ?? undefined) : copyRecord(sim.world.get(Inventory));
}

export function observeClock(sim: Sim): TraitRecord<typeof Clock> | undefined {
  const frame = frames.get(sim);
  return frame ? { seed: frame.seed, tick: frame.tick } : sim.world.get(Clock);
}

/** Controllers run before presentation. Iterate just the positions needed for picking or locking. */
export function* observeTargets(sim: Sim, kind: 'enemy' | 'gear') {
  const frame = frames.get(sim);
  if (frame) {
    if (kind === 'enemy') {
      for (const row of frame.enemies) yield { id: row.id, x: row.position.x, z: row.position.z };
    } else {
      for (const row of frame.drops)
        if (row.drop.what === 'item') yield { id: row.id, x: row.position.x, z: row.position.z };
    }
    return;
  }
  for (const entity of sim.world.query(kind === 'enemy' ? Enemy : Drop, Position)) {
    if (kind === 'gear' && entity.get(Drop)?.what !== 'item') continue;
    const pos = entity.get(Position);
    if (pos) yield { id: Number(entity), x: pos.x, z: pos.z };
  }
}

export function observePlayer(sim: Sim): TraitRecord<typeof Player> | undefined {
  const frame = frames.get(sim);
  return frame ? frame.players[0]?.player : sim.world.queryFirst(Player)?.get(Player);
}

export function observeElite(sim: Sim, id: number): boolean {
  const frame = frames.get(sim);
  if (frame) return observedEnemy(frame, id)?.enemy.elite === true;
  const e = id as Entity;
  return sim.world.has(e) && e.get(Enemy)?.elite === true;
}

/** The title terminal can render before a world or a player has been created. */
export function observeTerminal(sim: Sim | null | undefined) {
  const frame = sim && frames.get(sim);
  if (frame) return { run: frame.run, inv: frame.inventory, health: frame.players[0]?.health };
  const world = sim?.world;
  return {
    run: world?.get?.(Run),
    inv: copyRecord(world?.get?.(Inventory)),
    health: world?.queryFirst?.(Player, Health)?.get?.(Health),
  };
}
