/** The sole projection of ECS poses, inventory and combat data used during a presentation frame. */
import { createQuery, type Entity, getStore, type Trait, type TraitRecord, type World } from 'koota';
import type { ObservationHeader, ObservedEntity, ObservedMotion } from '../shared/observations';
import { entityIndex } from './core';
import type { InventoryState, Item } from './items';
import * as S from './systems';
import { Q_DECOY_POS, Q_ENEMY_POS, Q_PROJ_POS, Q_PROP_POS } from './world/queries';
import type { Sim } from './world/sim';
import * as T from './world/traits';

export type { ObservedPoint, ObservedSkillEffect, SupportView } from './systems';

type Vitals = { readonly health: TraitRecord<typeof T.Health> | null };
type Obj = Record<string, unknown>;
type MotionOf<K extends string, V> = ObservedMotion & { readonly [P in K]: V };
export interface ObservedEnemy extends ObservedMotion, Vitals {
  readonly enemy: TraitRecord<typeof T.Enemy>;
  readonly radius: number;
  readonly size: number;
  readonly ailments: number;
  readonly phase: ReturnType<typeof S.getBossPhase>;
  readonly invulnerable: number;
  readonly attackProgress: number | null;
  readonly live: S.EnemyLiveState | null;
  readonly capstone: boolean;
  readonly boss: boolean;
  readonly support: S.SupportView | null;
}
export interface WorldObservation extends ObservationHeader {
  readonly effects: ReturnType<typeof observeEffects>;
  readonly point: S.ObservedPoint | null;
  readonly ailments: ReturnType<typeof S.getAilmentState>;
  readonly armorLossSteps: number;
  readonly chassis: ReturnType<typeof S.getActiveChassisProfile>;
  readonly auras: ReturnType<typeof S.readEnemyAuras>;
  readonly slagClouds: ReturnType<typeof S.getVolatileSlagClouds>;
  readonly skillEffects: readonly S.ObservedSkillEffect[];
  readonly rings: ReturnType<typeof S.getActivePhaseShiftRings>;
  readonly telegraphs: ReturnType<typeof S.getActiveLiveBossTelegraphs>;
  readonly run: TraitRecord<typeof T.Run> | null;
  readonly inventory: InventoryState | null;
  readonly stock: TraitRecord<typeof T.VendorStock> | null;
  readonly npcs: readonly TraitRecord<typeof T.Npc>[];
  readonly players: readonly (MotionOf<'player', TraitRecord<typeof T.Player>> & Vitals)[];
  readonly enemies: readonly ObservedEnemy[];
  readonly corpses: readonly MotionOf<'corpse', TraitRecord<typeof T.Corpse>>[];
  readonly projectiles: readonly MotionOf<'projectile', TraitRecord<typeof T.Projectile>>[];
  readonly drops: readonly (ObservedEntity & { readonly drop: TraitRecord<typeof T.Drop> })[];
  readonly decoys: readonly (ObservedEntity & { readonly steps: number })[];
  readonly props: readonly (ObservedEntity & { readonly prop: TraitRecord<typeof T.PropEntity> })[];
}

const Q_PLAYER = createQuery(T.Player);
const Q_PLAYER_POS = createQuery(T.Player, T.Position);
const Q_PLAYER_HEALTH = createQuery(T.Player, T.Health);
const Q_CORPSE_POS = createQuery(T.Corpse, T.Position);
const Q_DROP_POS = createQuery(T.Drop, T.Position);
const Q_NPC = createQuery(T.Npc);
const EMPTY: readonly never[] = Object.freeze([]);
const NO_EFFECTS = Object.freeze({ gallery: null, bleach: null, collapse: null, zone: null });
const EQUIP_SLOTS = ['weapon', 'head', 'chest', 'gloves', 'boots', 'lanyard'] as const;
const STOCK_LISTS = ['merchant', 'gaffer', 'supervisor', 'buyback'] as const;
const ITEM_FIELDS = ['id', 'name', 'calibration', 'value', 'locked', 'junk', 'reserveAction'] as const;
const GROUP_DEF = {
  player: [T.Player, Object.keys(T.Player.schema)],
  corpse: [T.Corpse, ['kind', 'steps']],
  projectile: [T.Projectile, ['kind', 'fromPlayer', 'damage', 'ttl', 'radius', 'crit']],
  drop: [T.Drop, ['what', 'amount', 'tier', 'age']],
  decoy: [T.Decoy, null],
} as const;
const copies = new WeakMap<object, object>();
const copyKeyCounts = new WeakMap<object, number>();
const liveCopies = new WeakMap<S.EnemyLiveState, S.EnemyLiveState>();
const hasOwn = Object.prototype.hasOwnProperty;
const copyVal = (v: unknown): unknown => (v !== null && typeof v === 'object' ? copyRecord(v) : v);

/** Inventory and stock are mutable records. Reuse unchanged copies, never the originals. */
function copyRecord<V>(source: V): V {
  if (!source || typeof source !== 'object') return source;
  const previous = copies.get(source);
  if (Array.isArray(source)) {
    const len = source.length;
    const prev = previous as unknown[] | undefined;
    let same = prev !== undefined && prev.length === len;
    const out = new Array<unknown>(len);
    for (let i = 0; i < len; i++) {
      const val = copyVal(source[i]);
      if (val !== undefined) out[i] = val;
      if (same && prev && (!Object.is(val, prev[i]) || (val === undefined) !== !(i in prev))) same = false;
    }
    if (same && prev) return prev as V;
    copies.set(source, Object.freeze(out));
    return out as V;
  }
  const rec = source as Obj;
  const prev = previous as Obj | undefined;
  let count = 0;
  let same = prev !== undefined;
  const out: Obj = {};
  for (const k in rec) {
    if (!hasOwn.call(rec, k) || rec[k] === undefined) continue;
    const val = copyVal(rec[k]);
    if (val === undefined) continue;
    count++;
    if (same && prev && (!hasOwn.call(prev, k) || !Object.is(val, prev[k]))) same = false;
    if (k === '__proto__') Object.defineProperty(out, k, { value: val, enumerable: true });
    else out[k] = val;
  }
  if (same && prev && copyKeyCounts.get(prev) === count) return prev as V;
  copyKeyCounts.set(Object.freeze(out), count);
  copies.set(source, out);
  return out as V;
}
type StockRec = TraitRecord<typeof T.VendorStock>;
const stockCache = new WeakMap<StockRec, { copy: StockRec; refs: unknown[] }>();
const readStock = (st: StockRec | null): StockRec | null => {
  if (!st) return null;
  const c = stockCache.get(st);
  const p = c?.copy;
  const sameP =
    p &&
    p.stimPrice === st.stimPrice &&
    p.gamblePrice === st.gamblePrice &&
    p.restockPrice === st.restockPrice;
  if (sameP && STOCK_LISTS.every((k, i) => c.refs[i] === st[k] && p[k].length === st[k].length)) return p;
  const copy = copyRecord(st);
  stockCache.set(st, { copy, refs: [st.merchant, st.gaffer, st.supervisor, st.buyback] });
  return copy;
};
function sameItem(a: Item | null | undefined, b: Item | null | undefined): boolean {
  if (!a || !b) return a === b;
  if (!ITEM_FIELDS.every((k) => a[k] === b[k]) || a.affixes.length !== b.affixes.length) return false;
  return (
    a.sockets?.lens?.id === b.sockets?.lens?.id &&
    a.sockets?.cue?.id === b.sockets?.cue?.id &&
    a.resale?.scrip === b.resale?.scrip
  );
}
const sameItems = (a?: readonly Item[], b?: readonly Item[]) =>
  !a || !b ? a === b : a.length === b.length && a.every((it, i) => sameItem(it, b[i]));
const invCache = new WeakMap<InventoryState, { copy: InventoryState; items: unknown; rec: unknown }>();
function readInventory(inv: InventoryState | null, fast: boolean): InventoryState | null {
  if (!inv) return null;
  const c = invCache.get(inv);
  if (fast && c && c.items === inv.items && c.rec === inv.recovery) {
    const p = c.copy;
    const pc = p.currencies;
    const ic = inv.currencies;
    const ok =
      p.stims === inv.stims && p.nextId === inv.nextId && p.sovereignCatalysts === inv.sovereignCatalysts;
    const okCur = pc.scrip === ic.scrip && pc.tape === ic.tape && pc.redactions === ic.redactions;
    if (
      ok &&
      okCur &&
      EQUIP_SLOTS.every((k) => sameItem(inv.equipped[k], p.equipped[k])) &&
      sameItems(inv.items, p.items) &&
      sameItems(inv.recovery, p.recovery)
    )
      return p;
  }
  const copy = copyRecord(inv);
  if (fast || c) invCache.set(inv, { copy, items: inv.items, rec: inv.recovery });
  return copy;
}
const req = <V>(v: V | undefined): V => {
  if (v === undefined) throw Error('missing trait');
  return v;
};
const sameStrings = (a?: readonly string[], b?: readonly string[]): boolean =>
  a === b || (!!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]));
const freezeStrings = (cur: readonly string[], old?: readonly string[]): readonly string[] =>
  old && sameStrings(old, cur) ? old : Object.freeze([...cur]);
function copyLiveState(live: S.EnemyLiveState, metaAct2: readonly string[] | undefined): S.EnemyLiveState {
  const act2 = metaAct2 ?? live.act2Affixes;
  const p = liveCopies.get(live);
  if (p && sameStrings(p.affixes, live.affixes) && sameStrings(p.act2Affixes, act2)) {
    const ok =
      p.shieldPool === live.shieldPool &&
      p.maxShieldPool === live.maxShieldPool &&
      p.shieldRegenDelaySteps === live.shieldRegenDelaySteps &&
      p.ferroArmor === live.ferroArmor &&
      p.regenCooldownSteps === live.regenCooldownSteps &&
      p.arcChainCooldownSteps === live.arcChainCooldownSteps &&
      p.slamArmorShredSteps === live.slamArmorShredSteps;
    if (ok) return p;
  }
  const affixes = freezeStrings(live.affixes, p?.affixes);
  const act2Copy = act2 ? freezeStrings(act2, p?.act2Affixes) : undefined;
  const next = Object.freeze(act2Copy ? { ...live, affixes, act2Affixes: act2Copy } : { ...live, affixes });
  liveCopies.set(live, next as S.EnemyLiveState);
  return next as S.EnemyLiveState;
}
const abilities = <V>(enemies: ReadonlyMap<Entity, V>) =>
  Array.from(enemies, ([id, state]) => [Number(id), copyRecord(state)] as const);
function copyPick<O extends object, K extends keyof O>(o: O, keys: readonly K[]): Pick<O, K> {
  const out = {} as Obj;
  for (const k of keys) out[k as string] = copyVal(o[k]);
  return out as Pick<O, K>;
}
const EF_G = ['barriers', 'flares', 'vulnerabilitySteps'] as const;
const EF_B = ['blasts', 'hazards', 'vulnerabilitySteps', 'chill', 'frozenSteps', 'draining'] as const;
const EF_C = ['blasts', 'fields', 'anomalyFade', 'anomalyStacks'] as const;
function observeEffects(sim: Sim) {
  const g = S.readSector3Behaviours(sim);
  const b = S.readSector4Behaviours(sim);
  const c = S.readSector5Behaviours(sim);
  const z = S.readLateZoneHazards(sim);
  if (!g && !b && !c && !z) return NO_EFFECTS;
  return {
    gallery: g ? { enemies: abilities(g.enemies), ...copyPick(g, EF_G) } : null,
    bleach: b ? { enemies: abilities(b.enemies), ...copyPick(b, EF_B) } : null,
    collapse: c ? { enemies: abilities(c.enemies), ...copyPick(c, EF_C) } : null,
    zone: z ? copyPick(z, ['spec', 'hazards']) : null,
  };
}
type Stores = { [k: string]: Record<string, unknown[]> | undefined };
type Slot = { row: Obj; pos: Obj; prev: Obj; fac: Obj; vel: Obj; extra: Obj; hp: Obj };
type Pool = { out: unknown[]; slots: Slot[] };
type Tag = 'enemy' | keyof typeof GROUP_DEF;
const pools = new WeakMap<Sim, Pool[]>();
const mkSlot = (): Slot => ({ row: {}, pos: {}, prev: {}, fac: {}, vel: {}, extra: {}, hp: {} });
function stOf(w: World, s: Stores, k: string, tr: Trait): Record<string, unknown[]> {
  const st = s[k] ?? (getStore(w, tr) as unknown as Record<string, unknown[]>);
  s[k] = st;
  return st;
}
function p2(k1: string, k2: string, st: Record<string, unknown[]>, r: number, o: Obj = {}): Obj {
  o[k1] = st[k1]?.[r];
  o[k2] = st[k2]?.[r];
  return o;
}
function fillMotion(w: World, e: Entity, r: number, s: Stores, dst: Obj, b: Slot | null, hp: boolean): void {
  const pos = p2('x', 'z', stOf(w, s, 'pos', T.Position), r, b?.pos);
  dst.id = Number(e);
  dst.position = pos;
  dst.previous = e.has(T.PrevPosition) ? p2('x', 'z', stOf(w, s, 'prev', T.PrevPosition), r, b?.prev) : pos;
  dst.facing = e.has(T.Facing) ? p2('angle', 'prev', stOf(w, s, 'fac', T.Facing), r, b?.fac) : null;
  dst.velocity = e.has(T.Velocity) ? p2('x', 'z', stOf(w, s, 'vel', T.Velocity), r, b?.vel) : null;
  if (hp) dst.health = e.has(T.Health) ? p2('hp', 'max', stOf(w, s, 'hp', T.Health), r, b?.hp) : null;
}
function projectGroup<R>(sim: Sim, q: readonly Entity[], s: Stores, gp: Pool | null, tag: Tag): readonly R[] {
  if (!q.length) return EMPTY;
  const w = sim.world;
  const out = (gp ? gp.out : new Array<R>(q.length)) as R[];
  if (gp) out.length = q.length;
  const isEnemy = tag === 'enemy';
  const eCols = isEnemy ? ({ enemy: getStore(w, T.Enemy) } as S.EnemyColumns) : null;
  const liveMap = isEnemy ? S.liveEnemies(w) : undefined;
  const metaMap = isEnemy ? (sim as S.SimInternal).sector2EntityMeta : undefined;
  const def = isEnemy ? null : GROUP_DEF[tag];
  const st = def ? (getStore(w, def[0]) as unknown as Record<string, unknown[]>) : null;
  const keys = def ? def[1] : null;
  for (let i = 0; i < q.length; i++) {
    const e = q[i] as Entity;
    const r = entityIndex(Number(e));
    let b: Slot | null = null;
    if (gp) {
      b = gp.slots[i] ?? mkSlot();
      gp.slots[i] = b;
    }
    const dst = b ? b.row : {};
    if (tag === 'drop' || tag === 'decoy') {
      dst.id = Number(e);
      dst.position = p2('x', 'z', stOf(w, s, 'pos', T.Position), r, b?.pos);
    } else fillMotion(w, e, r, s, dst, b, isEnemy || tag === 'player');
    if (eCols) {
      const en = (b ? b.extra : {}) as unknown as TraitRecord<typeof T.Enemy>;
      S.readEnemyInto(eCols, r, en as never);
      const live = liveMap?.get(e);
      const meta = metaMap?.[Number(e)];
      const boss = en.kind === 'understudy';
      dst.enemy = en;
      dst.radius = e.has(T.Body) ? (stOf(w, s, 'body', T.Body).radius?.[r] as number) : 0.45;
      dst.size = S.speciesSize(w, e);
      dst.support = S.readSupport(w, e);
      dst.ailments = S.readEnemyAilmentBits(sim, e);
      dst.live = live ? copyLiveState(live, meta?.act2Affixes) : null;
      dst.boss = boss || !!meta?.isBoss || en.pack === 9999;
      dst.capstone = !!meta?.isCapstone;
      dst.phase = boss ? S.getBossPhase(w, e) : 1;
      dst.attackProgress = boss ? (S.getLiveBossState(w, e)?.activeAttackTelegraph?.progress ?? null) : null;
      dst.invulnerable = boss ? S.getBossInvulnTicks(w, e) : 0;
    } else if (keys && st) {
      const extra = b ? b.extra : {};
      for (let k = 0; k < keys.length; k++) {
        const key = keys[k] as string;
        extra[key] = st[key]?.[r];
      }
      if (tag === 'drop') {
        const raw = (st.item?.[r] as Item | null) ?? null;
        const hit = raw && gp ? (copies.get(raw) as Item | undefined) : undefined;
        extra.item = raw ? (hit && sameItem(raw, hit) ? hit : copyRecord(raw)) : null;
      }
      dst[tag] = extra;
    } else if (st) dst.steps = st.steps?.[r];
    out[i] = dst as R;
  }
  return out;
}

const cpList = <A extends readonly unknown[]>(a: A): A => (a.length ? copyRecord(a) : (EMPTY as never));
const defLazy = (o: object, k: string, read: () => unknown) =>
  Object.defineProperty(o, k, {
    configurable: true,
    enumerable: true,
    get() {
      const value = read();
      Object.defineProperty(o, k, { value, enumerable: true, configurable: true });
      return value;
    },
  });
const readNpcs = (w: World) => {
  const q = w.query(Q_NPC);
  return q.length ? q.map((e) => req(e.get(T.Npc))) : EMPTY;
};
const readProps = (w: World, s: Stores) => {
  const q = w.query(Q_PROP_POS);
  if (!q.length) return EMPTY;
  const ps = stOf(w, s, 'pos', T.Position);
  return q.map((e) => ({
    id: Number(e),
    position: p2('x', 'z', ps, entityIndex(Number(e))) as { x: number; z: number },
    prop: req(e.get(T.PropEntity)),
  }));
};
function project(sim: Sim, lazy = false): WorldObservation {
  const w = sim.world;
  const clock = w.get(T.Clock);
  let pl = lazy ? (pools.get(sim) ?? null) : null;
  if (lazy && !pl) {
    pl = Array.from({ length: 6 }, () => ({ out: [], slots: [] }));
    pools.set(sim, pl);
  }
  const s: Stores = {};
  const obs: WorldObservation = {
    effects: observeEffects(sim),
    point: copyRecord(S.readPoint(sim)),
    ailments: copyRecord(S.getAilmentState(sim)),
    armorLossSteps: S.getPlayerArmorShredSteps(w),
    chassis: S.getActiveChassisProfile(sim),
    auras: S.readEnemyAuras(w),
    slagClouds: S.getVolatileSlagClouds(sim),
    skillEffects: S.observeLastingEffects(sim),
    rings: cpList(S.getActivePhaseShiftRings(w)),
    telegraphs: cpList(S.getActiveLiveBossTelegraphs(w)),
    tick: clock?.tick ?? 0,
    seed: clock?.seed ?? 0,
    removed: EMPTY,
    zoneId: sim.level?.zoneId ?? null,
    tilesetId: sim.level?.tilesetId ?? null,
    run: w.get(T.Run) ?? null,
    inventory: readInventory(w.get(T.Inventory) ?? null, lazy),
    stock: readStock(w.get(T.VendorStock) ?? null),
    npcs: lazy ? EMPTY : readNpcs(w),
    players: projectGroup(sim, w.query(Q_PLAYER_POS), s, pl?.[1] ?? null, 'player'),
    enemies: projectGroup(sim, w.query(Q_ENEMY_POS), s, pl?.[0] ?? null, 'enemy'),
    corpses: projectGroup(sim, w.query(Q_CORPSE_POS), s, pl?.[2] ?? null, 'corpse'),
    projectiles: projectGroup(sim, w.query(Q_PROJ_POS), s, pl?.[3] ?? null, 'projectile'),
    drops: projectGroup(sim, w.query(Q_DROP_POS), s, pl?.[4] ?? null, 'drop'),
    decoys: projectGroup(sim, w.query(Q_DECOY_POS), s, pl?.[5] ?? null, 'decoy'),
    props: lazy ? EMPTY : readProps(w, s),
  };
  if (lazy) {
    defLazy(obs, 'npcs', () => readNpcs(w));
    defLazy(obs, 'props', () => readProps(w, s));
  }
  return obs;
}
const frames = new WeakMap<Sim, WorldObservation>();
const activeFrames = new WeakSet<WorldObservation>();
const freeEnemyMaps: Map<number, ObservedEnemy>[] = [];
const indices = new WeakMap<WorldObservation, Map<number, ObservedEnemy>>();
/** Explicit scope allows menu actions and level travel to change the world without a new tick. */
export function withObservationFrame<R>(sim: Sim, render: () => R): R {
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
export const observeWorld = (sim: Sim): WorldObservation => frames.get(sim) ?? project(sim);
/** Delta bookkeeping belongs to each subscriber, independent of render and simulation cadence. */
export function createWorldObserver(sim: Sim): () => WorldObservation {
  let previous = new Set<number>();
  return () => {
    const f = observeWorld(sim);
    const next = new Set<number>();
    for (const group of [f.players, f.enemies, f.corpses, f.projectiles, f.drops, f.decoys, f.props])
      for (const row of group) next.add(row.id);
    const removed = Array.from(previous).filter((id) => !next.has(id));
    previous = next;
    return { ...f, removed };
  };
}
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
const dist2 = (ax: number, az: number, bx: number, bz: number) => (ax - bx) ** 2 + (az - bz) ** 2;
/** True when any living awake enemy is within `range` metres of the player (no full projection). */
export function observeCombatHot(sim: Sim, range = 14): boolean {
  if (sim.level?.theme === 'hub') return false;
  const r2 = range * range;
  const frame = frames.get(sim);
  if (frame) {
    const p = frame.players[0]?.position;
    if (!p) return false;
    for (const r of frame.enemies)
      if (
        r.enemy.awake &&
        r.enemy.state !== 'dead' &&
        (r.health?.hp ?? 0) > 0 &&
        dist2(r.position.x, r.position.z, p.x, p.z) <= r2
      )
        return true;
    return false;
  }
  const pe = sim.world.queryFirst(Q_PLAYER_POS);
  const eq = pe ? sim.world.query(Q_ENEMY_POS) : EMPTY;
  if (!pe || !eq.length) return false;
  const pos = getStore(sim.world, T.Position);
  const es = getStore(sim.world, T.Enemy);
  const pr = entityIndex(Number(pe));
  let hs: ReturnType<typeof getStore<typeof T.Health>> | undefined;
  for (let i = 0; i < eq.length; i++) {
    const e = eq[i] as Entity;
    const r = entityIndex(Number(e));
    if (!es.awake[r] || es.state[r] === 'dead' || !e.has(T.Health)) continue;
    hs ??= getStore(sim.world, T.Health);
    if ((hs.hp[r] as number) <= 0) continue;
    if (dist2(pos.x[r] as number, pos.z[r] as number, pos.x[pr] as number, pos.z[pr] as number) <= r2)
      return true;
  }
  return false;
}
export const observeRun = (sim: Sim): TraitRecord<typeof T.Run> | undefined =>
  frames.has(sim) ? (frames.get(sim)?.run ?? undefined) : sim.world.get(T.Run);
export const observeInventory = (sim: Sim): InventoryState | undefined =>
  frames.has(sim) ? (frames.get(sim)?.inventory ?? undefined) : copyRecord(sim.world.get(T.Inventory));
export const observeClock = (sim: Sim): TraitRecord<typeof T.Clock> | undefined => {
  const f = frames.get(sim);
  return f ? { seed: f.seed, tick: f.tick } : sim.world.get(T.Clock);
};
export const observePlayer = (sim: Sim): TraitRecord<typeof T.Player> | undefined =>
  frames.has(sim) ? frames.get(sim)?.players[0]?.player : sim.world.queryFirst(Q_PLAYER)?.get(T.Player);
export const observeElite = (sim: Sim, id: number): boolean => {
  const f = frames.get(sim);
  return f
    ? observedEnemy(f, id)?.enemy.elite === true
    : sim.world.has(id as Entity) && (id as Entity).get(T.Enemy)?.elite === true;
};
/** Controllers run before presentation. Iterate just the positions needed for picking or locking. */
export function* observeTargets(sim: Sim, kind: 'enemy' | 'gear') {
  const frame = frames.get(sim);
  if (frame) {
    for (const r of kind === 'enemy' ? frame.enemies : frame.drops)
      if (kind !== 'gear' || !('drop' in r) || r.drop.what === 'item')
        yield { id: r.id, x: r.position.x, z: r.position.z };
    return;
  }
  const q = kind === 'enemy' ? sim.world.query(Q_ENEMY_POS) : sim.world.query(Q_DROP_POS);
  if (!q.length) return;
  const pos = getStore(sim.world, T.Position);
  const drops = kind === 'gear' ? getStore(sim.world, T.Drop) : null;
  for (let i = 0; i < q.length; i++) {
    const r = entityIndex(Number(q[i]));
    if (!drops || drops.what[r] === 'item')
      yield { id: Number(q[i]), x: pos.x[r] as number, z: pos.z[r] as number };
  }
}
/** The title terminal can render before a world or a player has been created. */
export function observeTerminal(sim: Sim | null | undefined) {
  const f = sim && frames.get(sim);
  if (f) return { run: f.run, inv: f.inventory, health: f.players[0]?.health };
  const w = sim?.world;
  return {
    run: w?.get?.(T.Run),
    inv: copyRecord(w?.get?.(T.Inventory)),
    health: w?.queryFirst?.(Q_PLAYER_HEALTH)?.get?.(T.Health),
  };
}
