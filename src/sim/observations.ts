/** The sole projection of ECS poses, inventory and combat data used during a presentation frame. */
import type { Entity, TraitRecord } from 'koota';
import type { ObservationHeader, ObservedEntity, ObservedMotion } from '../shared/observations';
import type { InventoryState } from './items';
import {
  type EnemyLiveState,
  getActiveChassisProfile,
  getActiveLiveBossTelegraphs,
  getActivePhaseShiftRings,
  getAilmentState,
  getBossInvulnTicks,
  getBossPhase,
  getEnemyLiveState,
  getLiveBossState,
  getPlayerArmorShredSteps,
  getVolatileSlagClouds,
  type ObservedPoint,
  type ObservedSkillEffect,
  observeLastingEffects,
  readEnemyAilmentBits,
  readEnemyAuras,
  readLateZoneHazards,
  readPoint,
  readSector3Behaviours,
  readSector4Behaviours,
  readSector5Behaviours,
  readSupport,
  type SimInternal,
  type SupportView,
  speciesSize,
} from './systems';
import type { Sim } from './world/sim';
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
} from './world/traits';

export type { ObservedPoint } from './systems';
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
  readonly armorLossSteps: number;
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

const EMPTY_LIST: readonly never[] = Object.freeze([]);
const NO_EFFECTS = Object.freeze({ gallery: null, bleach: null, collapse: null, zone: null });
const copies = new WeakMap<object, object>();
const copyKeyCounts = new WeakMap<object, number>();
const liveCopies = new WeakMap<EnemyLiveState, EnemyLiveState>();
const hasOwn = Object.prototype.hasOwnProperty;
const copyVal = (v: unknown): unknown => (v !== null && typeof v === 'object' ? copyRecord(v) : v);

/** Inventory and stock are mutable records. Reuse unchanged copies, never the originals. */
function copyRecord<T>(source: T): T {
  if (!source || typeof source !== 'object') return source;
  const previous = copies.get(source);
  if (Array.isArray(source)) {
    const len = source.length;
    const prevArr = previous as unknown[] | undefined;
    let start = 0;
    let changedVal: unknown;
    const reuse = prevArr !== undefined && prevArr.length === len;
    if (reuse) {
      for (; start < len; start++) {
        const val = copyVal(source[start]);
        if (!Object.is(val, prevArr[start]) || (val === undefined) !== !(start in prevArr)) {
          changedVal = val;
          break;
        }
      }
      if (start === len) return prevArr as T;
    }
    const result = new Array<unknown>(len);
    if (reuse) {
      for (let i = 0; i < start; i++) if (i in prevArr) result[i] = prevArr[i];
      if (changedVal !== undefined) result[start] = changedVal;
      start++;
    }
    for (let i = start; i < len; i++) {
      const val = copyVal(source[i]);
      if (val !== undefined) result[i] = val;
    }
    copies.set(source, Object.freeze(result));
    return result as T;
  }
  const rec = source as Record<string, unknown>;
  const prevObj = previous as Record<string, unknown> | undefined;
  let count = 0;
  if (prevObj !== undefined) {
    let same = true;
    for (const k in rec) {
      if (!hasOwn.call(rec, k) || rec[k] === undefined) continue;
      const val = copyVal(rec[k]);
      if (val === undefined) continue;
      count++;
      if (!hasOwn.call(prevObj, k) || !Object.is(val, prevObj[k])) {
        same = false;
        break;
      }
    }
    if (same && copyKeyCounts.get(prevObj) === count) return prevObj as T;
    count = 0;
  }
  const result: Record<string, unknown> = {};
  for (const k in rec) {
    if (!hasOwn.call(rec, k) || rec[k] === undefined) continue;
    const val = copyVal(rec[k]);
    if (val === undefined) continue;
    count++;
    if (k === '__proto__') Object.defineProperty(result, k, { value: val, enumerable: true });
    else result[k] = val;
  }
  copyKeyCounts.set(Object.freeze(result), count);
  copies.set(source, result);
  return result as T;
}

function sameStrings(a: readonly string[] | undefined, b: readonly string[] | undefined): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

const req = <T>(v: T | undefined): T => {
  if (v === undefined) throw Error('missing trait');
  return v;
};
const dropCopies = new WeakMap<object, TraitRecord<typeof Drop>>();
const freezeStrings = (cur: readonly string[], old: readonly string[] | undefined): readonly string[] =>
  old && sameStrings(old, cur) ? old : Object.freeze([...cur]);

function copyLiveState(live: EnemyLiveState, metaAct2: readonly string[] | undefined): EnemyLiveState {
  const act2 = metaAct2 ?? live.act2Affixes;
  const p = liveCopies.get(live);
  if (
    p &&
    p.shieldPool === live.shieldPool &&
    p.maxShieldPool === live.maxShieldPool &&
    p.shieldRegenDelaySteps === live.shieldRegenDelaySteps &&
    p.ferroArmor === live.ferroArmor &&
    p.regenCooldownSteps === live.regenCooldownSteps &&
    p.arcChainCooldownSteps === live.arcChainCooldownSteps &&
    p.slamArmorShredSteps === live.slamArmorShredSteps &&
    sameStrings(p.affixes, live.affixes) &&
    sameStrings(p.act2Affixes, act2)
  )
    return p;
  const affixes = freezeStrings(live.affixes, p?.affixes);
  const act2Copy = act2 ? freezeStrings(act2, p?.act2Affixes) : undefined;
  const next = Object.freeze(
    act2Copy ? { ...live, affixes, act2Affixes: act2Copy } : { ...live, affixes },
  ) as EnemyLiveState;
  liveCopies.set(live, next);
  return next;
}

function copyDrop(d: TraitRecord<typeof Drop>): TraitRecord<typeof Drop> {
  if (!d.item) return d;
  const item = copyRecord(d.item);
  const prev = dropCopies.get(d);
  if (prev && prev.item === item) return prev;
  const next = { ...d, item };
  dropCopies.set(d, next);
  return next;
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
  if (!gallery && !bleach && !collapse && !zone) return NO_EFFECTS;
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

function cacheProp<T>(obj: object, key: string, value: T): T {
  Object.defineProperty(obj, key, { value, enumerable: true, configurable: true });
  return value;
}

function project(sim: Sim, lazy = false): WorldObservation {
  const world = sim.world;
  const clock = world.get(Clock);
  const metaMap = (sim as SimInternal).sector2EntityMeta;
  const eq = world.query(Enemy, Position);
  const enemies: ObservedEnemy[] = new Array(eq.length);
  for (let i = 0; i < eq.length; i++) {
    const e = eq[i] as Entity;
    const id = Number(e);
    const position = req(e.get(Position));
    const enemy = req(e.get(Enemy));
    const live = getEnemyLiveState(world, e);
    const meta = metaMap?.[id];
    const boss = enemy.kind === 'understudy';
    enemies[i] = {
      id,
      position,
      previous: e.get(PrevPosition) ?? position,
      facing: e.get(Facing) ?? null,
      velocity: e.get(Velocity) ?? null,
      enemy,
      health: e.get(Health) ?? null,
      radius: e.get(Body)?.radius ?? 0.45,
      size: speciesSize(world, e),
      support: readSupport(world, e),
      ailments: readEnemyAilmentBits(sim, e),
      live: live ? copyLiveState(live, meta?.act2Affixes) : null,
      boss: boss || !!meta?.isBoss || enemy.pack === 9999,
      capstone: !!meta?.isCapstone,
      phase: boss ? getBossPhase(world, e) : 1,
      attackProgress: boss ? (getLiveBossState(world, e)?.activeAttackTelegraph?.progress ?? null) : null,
      invulnerable: boss ? getBossInvulnTicks(world, e) : 0,
    };
  }
  const motionRow = <T extends object>(e: Entity, extra: T): ObservedMotion & T => {
    const position = req(e.get(Position));
    return Object.assign(
      {
        id: Number(e),
        position,
        previous: e.get(PrevPosition) ?? position,
        facing: e.get(Facing) ?? null,
        velocity: e.get(Velocity) ?? null,
      },
      extra,
    );
  };
  const posRow = <T extends object>(e: Entity, extra: T) =>
    Object.assign({ id: Number(e), position: req(e.get(Position)) }, extra);
  const mapQ = <T>(q: readonly Entity[], fn: (e: Entity) => T): readonly T[] => {
    if (!q.length) return EMPTY_LIST;
    const out = new Array<T>(q.length);
    for (let i = 0; i < q.length; i++) out[i] = fn(q[i] as Entity);
    return out;
  };
  const readNpcs = () => mapQ(world.query(Npc), (e) => req(e.get(Npc)));
  const readProps = () =>
    mapQ(world.query(PropEntity, Position), (e) => posRow(e, { prop: req(e.get(PropEntity)) }));
  const obs: WorldObservation = {
    effects: observeEffects(sim),
    point: copyRecord(readPoint(sim)),
    ailments: copyRecord(getAilmentState(sim)),
    armorLossSteps: getPlayerArmorShredSteps(world),
    chassis: getActiveChassisProfile(sim),
    auras: readEnemyAuras(world),
    slagClouds: getVolatileSlagClouds(sim),
    skillEffects: observeLastingEffects(sim),
    rings: copyRecord(getActivePhaseShiftRings(world)),
    telegraphs: copyRecord(getActiveLiveBossTelegraphs(world)),
    tick: clock?.tick ?? 0,
    seed: clock?.seed ?? 0,
    removed: EMPTY_LIST,
    zoneId: sim.level?.zoneId ?? null,
    tilesetId: sim.level?.tilesetId ?? null,
    run: world.get(Run) ?? null,
    inventory: copyRecord(world.get(Inventory) ?? null),
    stock: copyRecord(world.get(VendorStock) ?? null),
    npcs: lazy ? EMPTY_LIST : readNpcs(),
    players: mapQ(world.query(Player, Position), (e) =>
      motionRow(e, { player: req(e.get(Player)), health: e.get(Health) ?? null }),
    ),
    enemies,
    corpses: mapQ(world.query(Corpse, Position), (e) => motionRow(e, { corpse: req(e.get(Corpse)) })),
    projectiles: mapQ(world.query(Projectile, Position), (e) =>
      motionRow(e, { projectile: req(e.get(Projectile)) }),
    ),
    drops: mapQ(world.query(Drop, Position), (e) => posRow(e, { drop: copyDrop(req(e.get(Drop))) })),
    decoys: mapQ(world.query(Decoy, Position), (e) => posRow(e, { steps: req(e.get(Decoy)).steps })),
    props: lazy ? EMPTY_LIST : readProps(),
  };
  if (lazy) {
    Object.defineProperty(obs, 'npcs', {
      configurable: true,
      enumerable: true,
      get: () => cacheProp(obs, 'npcs', readNpcs()),
    });
    Object.defineProperty(obs, 'props', {
      configurable: true,
      enumerable: true,
      get: () => cacheProp(obs, 'props', readProps()),
    });
  }
  return obs;
}

const frames = new WeakMap<Sim, WorldObservation>();
const activeFrames = new WeakSet<WorldObservation>();
const freeEnemyMaps: Map<number, ObservedEnemy>[] = [];

/** Explicit scope allows menu actions and level travel to change the world without a new tick. */
export function withObservationFrame<T>(sim: Sim, render: () => T): T {
  if (frames.has(sim)) return render();
  const frame = project(sim, true);
  frames.set(sim, frame);
  activeFrames.add(frame);
  try {
    return render();
  } finally {
    frames.delete(sim);
    activeFrames.delete(frame);
    const map = indices.get(frame);
    if (map) {
      indices.delete(frame);
      map.clear();
      freeEnemyMaps.push(map);
    }
  }
}
export function observeWorld(sim: Sim): WorldObservation {
  return frames.get(sim) ?? project(sim);
}

/** Delta bookkeeping belongs to each subscriber, independent of render and simulation cadence. */
export function createWorldObserver(sim: Sim): () => WorldObservation {
  let previous = new Set<number>();
  return () => {
    const f = observeWorld(sim);
    const next = new Set<number>();
    const groups = [f.players, f.enemies, f.corpses, f.projectiles, f.drops, f.decoys, f.props];
    for (const group of groups) for (const row of group) next.add(row.id);
    const removed = Array.from(previous).filter((id) => !next.has(id));
    previous = next;
    return { ...f, removed };
  };
}

const indices = new WeakMap<WorldObservation, Map<number, ObservedEnemy>>();
/** Full packed ids prevent a stale attack or outline from selecting a recycled slot. */
export function observedEnemy(frame: WorldObservation, id: number): ObservedEnemy | undefined {
  let index = indices.get(frame);
  if (!index) {
    index = (activeFrames.has(frame) ? freeEnemyMaps.pop() : undefined) ?? new Map();
    for (const enemy of frame.enemies) index.set(enemy.id, enemy);
    indices.set(frame, index);
  }
  return index.get(id);
}

/** True when any living awake enemy is within `range` metres of the player (no full projection). */
export function observeCombatHot(sim: Sim, range = 14): boolean {
  if (sim.level?.theme === 'hub') return false;
  const r2 = range * range;
  const frame = frames.get(sim);
  if (frame) {
    const p = frame.players[0]?.position;
    if (!p) return false;
    for (const r of frame.enemies) {
      if (!r.enemy.awake || r.enemy.state === 'dead' || !r.health || r.health.hp <= 0) continue;
      if ((r.position.x - p.x) ** 2 + (r.position.z - p.z) ** 2 <= r2) return true;
    }
    return false;
  }
  const p = sim.world.queryFirst(Player, Position)?.get(Position);
  if (!p) return false;
  for (const e of sim.world.query(Enemy, Position)) {
    const en = e.get(Enemy);
    if (!en?.awake || en.state === 'dead' || (e.get(Health)?.hp ?? 0) <= 0) continue;
    const pos = e.get(Position);
    if (pos && (pos.x - p.x) ** 2 + (pos.z - p.z) ** 2 <= r2) return true;
  }
  return false;
}

export const observeRun = (sim: Sim): TraitRecord<typeof Run> | undefined =>
  frames.has(sim) ? (frames.get(sim)?.run ?? undefined) : sim.world.get(Run);
export const observeInventory = (sim: Sim): InventoryState | undefined =>
  frames.has(sim) ? (frames.get(sim)?.inventory ?? undefined) : copyRecord(sim.world.get(Inventory));
export const observeClock = (sim: Sim): TraitRecord<typeof Clock> | undefined => {
  const f = frames.get(sim);
  return f ? { seed: f.seed, tick: f.tick } : sim.world.get(Clock);
};
export const observePlayer = (sim: Sim): TraitRecord<typeof Player> | undefined =>
  frames.has(sim) ? frames.get(sim)?.players[0]?.player : sim.world.queryFirst(Player)?.get(Player);
export function observeElite(sim: Sim, id: number): boolean {
  const f = frames.get(sim);
  return f
    ? observedEnemy(f, id)?.enemy.elite === true
    : sim.world.has(id as Entity) && (id as Entity).get(Enemy)?.elite === true;
}

/** Controllers run before presentation. Iterate just the positions needed for picking or locking. */
export function* observeTargets(sim: Sim, kind: 'enemy' | 'gear') {
  const frame = frames.get(sim);
  if (frame) {
    for (const r of kind === 'enemy' ? frame.enemies : frame.drops) {
      if (kind === 'gear' && 'drop' in r && r.drop.what !== 'item') continue;
      yield { id: r.id, x: r.position.x, z: r.position.z };
    }
    return;
  }
  for (const e of sim.world.query(kind === 'enemy' ? Enemy : Drop, Position)) {
    if (kind === 'gear' && e.get(Drop)?.what !== 'item') continue;
    const p = e.get(Position);
    if (p) yield { id: Number(e), x: p.x, z: p.z };
  }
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
