/** The sole projection of ECS poses, inventory and combat data used during a presentation frame. */
import { createQuery, type Entity, getStore, type Trait, type TraitRecord, type World } from 'koota';
import type { ObservationHeader, ObservedEntity, ObservedMotion } from '../shared/observations';
import { entityIndex } from './core';
import { type InventoryState, type Item, sameItem, sameItems } from './items';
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
  readonly decoys: readonly (ObservedEntity & { readonly steps: number; readonly ailments: number })[];
  readonly props: readonly (ObservedEntity & { readonly prop: TraitRecord<typeof T.PropEntity> })[];
}

const Q_PLAYER = createQuery(T.Player);
const Q_PLAYER_POS = createQuery(T.Player, T.Position);
const Q_PLAYER_HEALTH = createQuery(T.Player, T.Health);
const Q_CORPSE_POS = createQuery(T.Corpse, T.Position);
const Q_DROP_POS = createQuery(T.Drop, T.Position);
const Q_NPC = createQuery(T.Npc);
const EMPTY: readonly never[] = Object.freeze([]);
const NO_EFFECTS = Object.freeze({ gallery: null, bleach: null, collapse: null, zone: null, contract: null });
const EQUIP_SLOTS = ['weapon', 'head', 'chest', 'gloves', 'boots', 'lanyard'] as const;
const STOCK_LISTS = ['merchant', 'gaffer', 'supervisor', 'buyback'] as const;
const K_STOCK = 'stimPrice gamblePrice restockPrice'.split(' ');
const K_INV = 'stims stimCooldown nextId sovereignCatalysts'.split(' ');
const K_CUR = 'scrip tape redactions'.split(' ');
const K_AIL = 'buildup active stacks remainingSteps tickTimer immunitySteps sinceBuildupSteps'.split(' ');
const K_PT = 'kind x z seen used near ambush friction progress started'.split(' ');
const K_LIVE1 = 'shieldPool maxShieldPool shieldRegenDelaySteps ferroArmor'.split(' ');
const K_LIVE2 = 'regenCooldownSteps arcChainCooldownSteps slamArmorShredSteps'.split(' ');
const GROUP_DEF = {
  player: [T.Player, Object.keys(T.Player.schema)],
  corpse: [T.Corpse, ['kind', 'steps']],
  projectile: [T.Projectile, ['kind', 'fromPlayer', 'damage', 'ttl', 'radius', 'crit']],
  drop: [T.Drop, ['what', 'amount', 'tier', 'age']],
  decoy: [T.Decoy, null],
  npc: [T.Npc, Object.keys(T.Npc.schema)],
  prop: [T.PropEntity, ['index', 'kind', 'hp']],
} as const;
const EF_G = ['barriers', 'flares', 'vulnerabilitySteps'] as const;
const EF_B = ['blasts', 'hazards', 'vulnerabilitySteps', 'chill', 'frozenSteps', 'draining'] as const;
const EF_C = ['blasts', 'fields', 'anomalyFade', 'anomalyStacks'] as const;
const EF_ZH = ['hazards'] as const;
const copies = new WeakMap<object, object>();
const copyKeyCounts = new WeakMap<object, number>();
const liveCopies = new WeakMap<S.EnemyLiveState, S.EnemyLiveState>();
const hasOwn = Object.prototype.hasOwnProperty;
const copyVal = (v: unknown): unknown => (v !== null && typeof v === 'object' ? copyRecord(v) : v);
function eqK(a: unknown, b: unknown, ks: readonly string[]): boolean {
  for (const k of ks) if ((a as Obj)[k] !== (b as Obj)[k]) return false;
  return true;
}
/** Inventory and stock are mutable records. Reuse unchanged copies, never the originals. */
function copyRecord<V>(source: V): V {
  if (!source || typeof source !== 'object') return source;
  const previous = copies.get(source);
  if (Array.isArray(source)) {
    const prev = previous as unknown[] | undefined;
    let same = prev !== undefined && prev.length === source.length;
    const out = new Array<unknown>(source.length);
    for (let i = 0; i < source.length; i++) {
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
  const out: Obj = {};
  let count = 0;
  let same = prev !== undefined;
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
function readStock(st: StockRec | null): StockRec | null {
  if (!st) return null;
  const c = stockCache.get(st);
  const p = c?.copy;
  const ok = p && eqK(p, st, K_STOCK);
  if (ok && STOCK_LISTS.every((k, i) => c.refs[i] === st[k] && p[k].length === st[k].length)) return p;
  const copy = copyRecord(st);
  stockCache.set(st, { copy, refs: [st.merchant, st.gaffer, st.supervisor, st.buyback] });
  return copy;
}
const invCache = new WeakMap<InventoryState, { copy: InventoryState; items: unknown; rec: unknown }>();
function readInventory(inv: InventoryState | null, fast: boolean): InventoryState | null {
  if (!inv) return null;
  const c = invCache.get(inv);
  const p = c?.copy;
  if (fast && p && c.items === inv.items && c.rec === inv.recovery && eqK(p, inv, K_INV)) {
    const ok = eqK(p.currencies, inv.currencies, K_CUR) && sameItems(inv.items, p.items);
    if (ok && sameItems(inv.recovery, p.recovery))
      if (EQUIP_SLOTS.every((k) => sameItem(inv.equipped[k], p.equipped[k]))) return p;
  }
  const copy = copyRecord(inv);
  if (fast || c) invCache.set(inv, { copy, items: inv.items, rec: inv.recovery });
  return copy;
}
function readAilments(a: S.AilmentState, fast: boolean): S.AilmentState {
  const p = fast ? (copies.get(a) as S.AilmentState | undefined) : undefined;
  const ok = p && eqK(a.burn, p.burn, K_AIL) && eqK(a.poison, p.poison, K_AIL);
  return ok && eqK(a.shock, p.shock, K_AIL) ? p : copyRecord(a);
}
function sameGuards(a: S.ObservedPoint['guards'], b: S.ObservedPoint['guards']): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++)
    if (a[i]?.id !== b[i]?.id || a[i]?.x !== b[i]?.x || a[i]?.z !== b[i]?.z) return false;
  return true;
}
function readPoint(sim: Sim, cache: SimCache | null): S.ObservedPoint | null {
  const raw = S.readPoint(sim);
  if (!raw) {
    if (cache) cache.pt = null;
    return null;
  }
  const p = cache?.pt;
  if (p && eqK(raw, p, K_PT) && sameGuards(raw.guards, p.guards) && sameItem(raw.item, p.item)) return p;
  const copy = copyRecord(raw);
  if (cache) cache.pt = copy;
  return copy;
}
const sameStrings = (a?: readonly string[], b?: readonly string[]): boolean =>
  a === b || (!!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]));
const freezeStrings = (cur: readonly string[], old?: readonly string[]): readonly string[] =>
  old && sameStrings(old, cur) ? old : Object.freeze([...cur]);
function copyLiveState(live: S.EnemyLiveState, metaAct2: readonly string[] | undefined): S.EnemyLiveState {
  const act2 = metaAct2 ?? live.act2Affixes;
  const p = liveCopies.get(live);
  const ok = p && eqK(p, live, K_LIVE1) && eqK(p, live, K_LIVE2);
  if (ok && sameStrings(p.affixes, live.affixes) && sameStrings(p.act2Affixes, act2)) return p;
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
type FxCache = { tick: number; g: unknown; b: unknown; c: unknown; z: unknown; k: unknown; val: Obj };
function sameFx(r: unknown, v: unknown, ks: readonly string[]): boolean {
  if (!r || !v) return !r;
  const a = r as Obj;
  const b = v as Obj;
  const e = a.enemies as Map<unknown, unknown> | undefined;
  if (e && e.size !== (b.enemies as unknown[]).length) return false;
  for (const k of ks)
    if (Array.isArray(a[k]) ? a[k].length !== (b[k] as unknown[]).length : a[k] !== b[k]) return false;
  return true;
}
function observeEffects(sim: Sim, tick = 0, cache: SimCache | null = null) {
  const g = S.readSector3Behaviours(sim);
  const b = S.readSector4Behaviours(sim);
  const c = S.readSector5Behaviours(sim);
  const z = S.readLateZoneHazards(sim);
  const k = S.readPowerCuts(sim);
  if (!g && !b && !c && !z && !k) {
    if (cache) cache.fx = null;
    return NO_EFFECTS;
  }
  const fx = cache?.fx;
  if (fx && fx.tick === tick && fx.g === g && fx.b === b && fx.c === c && fx.z === z && fx.k === k) {
    const v = fx.val;
    const ok = sameFx(g, v.gallery, EF_G) && sameFx(b, v.bleach, EF_B) && sameFx(k, v.contract, EF_ZH);
    if (ok && sameFx(c, v.collapse, EF_C) && sameFx(z, v.zone, EF_ZH)) return v as typeof val;
  }
  const val = {
    gallery: g ? { enemies: abilities(g.enemies), ...copyPick(g, EF_G) } : null,
    bleach: b ? { enemies: abilities(b.enemies), ...copyPick(b, EF_B) } : null,
    collapse: c ? { enemies: abilities(c.enemies), ...copyPick(c, EF_C) } : null,
    zone: z ? copyPick(z, ['spec', 'hazards']) : null,
    contract: k ? copyPick(k, ['spec', 'hazards']) : null,
  };
  if (cache) cache.fx = { tick, g, b, c, z, k, val };
  return val;
}
type Stores = { [k: string]: Record<string, unknown[]> | undefined };
type Slot = { row: Obj; pos: Obj; prev: Obj; fac: Obj; vel: Obj; extra: Obj; hp: Obj };
type Pool = { out: unknown[]; slots: Slot[] };
type Tag = 'enemy' | keyof typeof GROUP_DEF;
type Clk = { seed: number; tick: number };
type SimCache = { p: Pool[]; clk: Clk; pt: S.ObservedPoint | null; fx: FxCache | null };
const simCache = new WeakMap<Sim, SimCache>();
function slotOf(gp: Pool, i: number): Slot {
  const b = gp.slots[i] ?? { row: {}, pos: {}, prev: {}, fac: {}, vel: {}, extra: {}, hp: {} };
  gp.slots[i] = b;
  return b;
}
function getCache(sim: Sim, seed: number, tick: number): SimCache {
  let c = simCache.get(sim);
  if (!c) {
    const p = Array.from({ length: 7 }, () => ({ out: [], slots: [] }));
    c = { p, clk: { seed, tick }, pt: null, fx: null };
    simCache.set(sim, c);
  }
  c.clk.seed = seed;
  c.clk.tick = tick;
  return c;
}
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
function copyCols(st: Record<string, unknown[]>, r: number, keys: readonly string[], dst: Obj): Obj {
  for (const k of keys) dst[k] = st[k]?.[r];
  return dst;
}
function fillMotion(w: World, e: Entity, r: number, s: Stores, dst: Obj, b: Slot | null, hp: boolean): void {
  const p = dst.position;
  dst.previous = e.has(T.PrevPosition) ? p2('x', 'z', stOf(w, s, 'prev', T.PrevPosition), r, b?.prev) : p;
  dst.facing = e.has(T.Facing) ? p2('angle', 'prev', stOf(w, s, 'fac', T.Facing), r, b?.fac) : null;
  dst.velocity = e.has(T.Velocity) ? p2('x', 'z', stOf(w, s, 'vel', T.Velocity), r, b?.vel) : null;
  if (hp) dst.health = e.has(T.Health) ? p2('hp', 'max', stOf(w, s, 'hp', T.Health), r, b?.hp) : null;
}
function projectGroup<R>(sim: Sim, q: readonly Entity[], s: Stores, gp: Pool | null, tag: Tag): readonly R[] {
  if (!q.length) return EMPTY;
  const w = sim.world;
  const out = (gp ? gp.out : new Array<R>(q.length)) as R[];
  if (gp) out.length = q.length;
  const eCols = tag === 'enemy' ? ({ enemy: getStore(w, T.Enemy) } as S.EnemyColumns) : null;
  const liveMap = eCols ? S.liveEnemies(w) : undefined;
  const metaMap = eCols ? (sim as S.SimInternal).sector2EntityMeta : undefined;
  const def = eCols ? null : GROUP_DEF[tag as Exclude<Tag, 'enemy'>];
  const st = def ? (getStore(w, def[0]) as unknown as Record<string, unknown[]>) : null;
  const keys = def ? def[1] : null;
  const motion = tag !== 'drop' && tag !== 'decoy' && tag !== 'prop';
  for (let i = 0; i < q.length; i++) {
    const e = q[i] as Entity;
    const r = entityIndex(Number(e));
    const b = gp ? slotOf(gp, i) : null;
    const dst = b ? b.row : {};
    if (tag === 'npc' && keys && st) {
      out[i] = copyCols(st, r, keys, dst) as R;
      continue;
    }
    dst.id = Number(e);
    dst.position = p2('x', 'z', stOf(w, s, 'pos', T.Position), r, b?.pos);
    if (motion) fillMotion(w, e, r, s, dst, b, !!eCols || tag === 'player');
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
      const extra = copyCols(st, r, keys, b ? b.extra : {});
      if (tag === 'drop') {
        const raw = (st.item?.[r] as Item | null) ?? null;
        const hit = raw && gp ? (copies.get(raw) as Item | undefined) : undefined;
        extra.item = raw ? (hit && sameItem(raw, hit) ? hit : copyRecord(raw)) : null;
      }
      dst[tag] = extra;
    } else if (st) copyCols(st, r, ['steps', 'ailments'], dst);
    out[i] = dst as R;
  }
  return out;
}
const cpList = <A extends readonly unknown[]>(a: A): A => (a.length ? copyRecord(a) : (EMPTY as never));
const OPT = { configurable: true, enumerable: true };
const defLazy = (o: object, k: string, fn: () => unknown) => {
  const get = () => (Object.defineProperty(o, k, { ...OPT, value: fn() }) as Obj)[k];
  Object.defineProperty(o, k, { ...OPT, get });
};
function project(sim: Sim, lazy = false): WorldObservation {
  const w = sim.world;
  const { tick = 0, seed = 0 } = w.get(T.Clock) ?? {};
  const cache = lazy ? getCache(sim, seed, tick) : null;
  const s: Stores = {};
  const obs: WorldObservation = {
    effects: observeEffects(sim, tick, cache),
    point: readPoint(sim, cache),
    ailments: readAilments(S.getAilmentState(sim), lazy),
    armorLossSteps: S.getPlayerArmorShredSteps(w),
    chassis: S.getActiveChassisProfile(sim),
    auras: S.readEnemyAuras(w),
    slagClouds: S.getVolatileSlagClouds(sim),
    skillEffects: S.observeLastingEffects(sim),
    rings: cpList(S.getActivePhaseShiftRings(w)),
    telegraphs: cpList(S.getActiveLiveBossTelegraphs(w)),
    tick,
    seed,
    removed: EMPTY,
    zoneId: sim.level?.zoneId ?? null,
    tilesetId: sim.level?.tilesetId ?? null,
    run: w.get(T.Run) ?? null,
    inventory: readInventory(w.get(T.Inventory) ?? null, lazy),
    stock: readStock(w.get(T.VendorStock) ?? null),
    npcs: lazy ? EMPTY : projectGroup(sim, w.query(Q_NPC), s, null, 'npc'),
    players: projectGroup(sim, w.query(Q_PLAYER_POS), s, cache?.p[1] ?? null, 'player'),
    enemies: projectGroup(sim, w.query(Q_ENEMY_POS), s, cache?.p[0] ?? null, 'enemy'),
    corpses: projectGroup(sim, w.query(Q_CORPSE_POS), s, cache?.p[2] ?? null, 'corpse'),
    projectiles: projectGroup(sim, w.query(Q_PROJ_POS), s, cache?.p[3] ?? null, 'projectile'),
    drops: projectGroup(sim, w.query(Q_DROP_POS), s, cache?.p[4] ?? null, 'drop'),
    decoys: projectGroup(sim, w.query(Q_DECOY_POS), s, cache?.p[5] ?? null, 'decoy'),
    props: lazy ? EMPTY : projectGroup(sim, w.query(Q_PROP_POS), s, null, 'prop'),
  };
  if (lazy) {
    defLazy(obs, 'npcs', () => projectGroup(sim, w.query(Q_NPC), s, cache?.p[6] ?? null, 'npc'));
    defLazy(obs, 'props', () => projectGroup(sim, w.query(Q_PROP_POS), s, null, 'prop'));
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
  let prev = new Set<number>();
  return () => {
    const f = observeWorld(sim);
    const next = new Set<number>();
    for (const g of [f.players, f.enemies, f.corpses, f.projectiles, f.drops, f.decoys, f.props])
      for (const r of g) next.add(r.id);
    const removed = Array.from(prev).filter((id) => !next.has(id));
    prev = next;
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
  const f = frames.get(sim);
  if (f) {
    const p = f.players[0]?.position;
    if (!p) return false;
    for (const { enemy: e, health: h, position: q } of f.enemies)
      if (e.awake && e.state !== 'dead' && (h?.hp ?? 0) > 0 && dist2(q.x, q.z, p.x, p.z) <= r2) return true;
    return false;
  }
  const w = sim.world;
  const pe = w.queryFirst(Q_PLAYER_POS);
  const eq = pe ? w.query(Q_ENEMY_POS) : EMPTY;
  if (!pe || !eq.length) return false;
  const { x: px, z: pz } = getStore(w, T.Position);
  const es = getStore(w, T.Enemy);
  const hs = getStore(w, T.Health);
  const pr = entityIndex(Number(pe));
  for (const e of eq) {
    const r = entityIndex(Number(e));
    if (!es.awake[r] || es.state[r] === 'dead' || !e.has(T.Health) || (hs.hp[r] as number) <= 0) continue;
    if (dist2(px[r] as number, pz[r] as number, px[pr] as number, pz[pr] as number) <= r2) return true;
  }
  return false;
}
export const observeRun = (s: Sim) =>
  frames.has(s) ? (frames.get(s)?.run ?? undefined) : s.world.get(T.Run);
export const observeInventory = (sim: Sim): InventoryState | undefined =>
  frames.has(sim) ? (frames.get(sim)?.inventory ?? undefined) : copyRecord(sim.world.get(T.Inventory));
export const observeClock = (s: Sim) => (frames.has(s) ? simCache.get(s)?.clk : s.world.get(T.Clock));
export const observePlayer = (sim: Sim): TraitRecord<typeof T.Player> | undefined =>
  frames.has(sim) ? frames.get(sim)?.players[0]?.player : sim.world.queryFirst(Q_PLAYER)?.get(T.Player);
export const observeElite = (sim: Sim, id: number): boolean =>
  frames.has(sim)
    ? observedEnemy(frames.get(sim) as WorldObservation, id)?.enemy.elite === true
    : sim.world.has(id as Entity) && (id as Entity).get(T.Enemy)?.elite === true;
/** Controllers run before presentation. Iterate just the positions needed for picking or locking. */
export function* observeTargets(sim: Sim, kind: 'enemy' | 'gear', x = 0, z = 0, radius = Infinity) {
  // Reject distant positions before allocating a target or yielding across the generator boundary.
  const limit = radius * radius;
  const isGear = kind === 'gear';
  const f = frames.get(sim);
  if (f) {
    for (const r of isGear ? f.drops : f.enemies)
      if (
        (!isGear || !('drop' in r) || r.drop.what === 'item') &&
        (limit === Infinity || (r.position.x - x) ** 2 + (r.position.z - z) ** 2 <= limit)
      )
        yield { id: r.id, x: r.position.x, z: r.position.z };
    return;
  }
  const q = isGear ? sim.world.query(Q_DROP_POS) : sim.world.query(Q_ENEMY_POS);
  if (!q.length) return;
  const pos = getStore(sim.world, T.Position);
  const drops = isGear ? getStore(sim.world, T.Drop) : null;
  for (const e of q) {
    const id = Number(e);
    const r = entityIndex(id);
    if (drops && drops.what[r] !== 'item') continue;
    const px = pos.x[r] as number,
      pz = pos.z[r] as number;
    if (limit === Infinity || (px - x) ** 2 + (pz - z) ** 2 <= limit) yield { id, x: px, z: pz };
  }
}
/** The title terminal can render before a world or a player has been created. */
export function observeTerminal(sim: Sim | null | undefined) {
  const f = sim && frames.get(sim);
  if (f) return { run: f.run, inv: f.inventory, health: f.players[0]?.health };
  const w = sim?.world;
  const health = w?.queryFirst?.(Q_PLAYER_HEALTH)?.get?.(T.Health);
  return { run: w?.get?.(T.Run), inv: copyRecord(w?.get?.(T.Inventory)), health };
}
