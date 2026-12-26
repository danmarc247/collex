/**
 * Live enemy tactics: the Sutra rule tree decides WHAT an awake enemy intends (cached in the
 * `Tactic` trait, re-evaluated on a staggered cadence) and Yuka steering decides WHERE it goes.
 * The enemy system (enemies.ts) still starts attacks, runs attack phases, integrates velocity
 * and resolves collision. Spec: openspec/changes/enemy-tactics-live.
 */

import { type Entity, getStore, type World } from 'koota';
import { evaluateTacticalIntent, type TacticalContext, YukaSteering } from '../ai';
import { CROWD, type EnemyStats } from '../tuning';
import { bossDirection } from '../world/bossRoute';
import { cellAt, descend, isLineClear, lineOfSight, UNREACHABLE, walkable } from '../world/nav';
import { pursuitField } from '../world/pursuit';
import { Health, Tactic } from '../world/traits';
import { campaignEnemyLevel } from './campaignXp';
import { enemyColumns } from './enemies/columns';
import { type EnemyExtra, must, type SimInternal } from './internal';

export const TACTICS = {
  /** Steps between intent evaluations of one enemy (offset by entity index). */
  cadence: 8,
  /** Awake enemies within this radius count as nearby allies. */
  allyRadius: 4,
  /** Steps after waking during which an unhurt elite rallies its pack. */
  rallySteps: 60,
  /** Pack members gather on a ring of this radius around the rallying elite. */
  rallyRing: 1.8,
  rallyTolerance: 0.35,
  /** Flank point: this far to the enemy's preferred side of its target. */
  flankOffset: 2.4,
  /** Retreating enemies flee until this far from their target. */
  retreatPanic: 9,
  /** Kiting flees until this much past the keep-away distance. */
  kitePad: 0.5,
  /** Speed multiplier of boss_surge. */
  surgeSpeed: 1.3,
  /** Yuka separation from awake enemies within this radius, at this weight. */
  sepRadius: 1.4,
  sepWeight: 0.3,
  /** Look-ahead along the flow field for the seek target. */
  carrot: 1.5,
} as const;

/** Entity index bits of a koota entity id (koota ENTITY_ID_BITS = 20). */
const ID_MASK = 0xfffff;
const GOLDEN = 2.399963229728653;
const CELL = TACTICS.allyRadius;

export type TacticRec = NonNullable<ReturnType<typeof readTactic>>;
const readTactic = (e: Entity) => e.get(Tactic);
type TacticStore = ReturnType<typeof getStore<typeof Tactic>>;
type HealthStore = ReturnType<typeof getStore<typeof Health>>;

const byWorld = new WeakMap<World, ReturnType<typeof createTactics>>();

/** Snapshot the awake enemies for this step. No scratch storage is shared between worlds. */
export function tacticsBegin(sim: SimInternal, list: readonly Entity[], n: number) {
  let tactics = byWorld.get(sim.world);
  if (!tactics) {
    tactics = createTactics();
    byWorld.set(sim.world, tactics);
  }
  tactics.begin(sim, list, n);
  return tactics;
}

function createTactics() {
  const rallyByPack = new Map<number, number>();
  /* Scratch buffers of the awake enemies of this step, reused between steps. */
  let ax = new Float64Array(256);
  let az = new Float64Array(256);
  /** Body radius per awake slot. */
  let ar = new Float64Array(256);
  let anext = new Int32Array(256);
  /** Enemy-list index to awake slot, -1 for sleeping or dead. */
  let slotOf = new Int32Array(256);
  let ahead = new Int32Array(0);
  let atouched = new Int32Array(256);
  let atouchedCount = 0;
  let gw = 0;
  let gh = 0;
  let awakeN = 0;
  /** Largest body radius among the awake enemies of this step (bounds the contact query). */
  let maxR = 0;
  /** Lazy LOS state for the current `steerChase` call: -1 unknown, 0 false, 1 true. */
  let losState: -1 | 0 | 1 = -1;
  const steer = new YukaSteering();
  const flow = { x: 0, z: 0 };
  const ctx = {
    kind: 'standin',
    elite: false,
    dist: 0,
    attackRange: 0,
    hpRatio: 1,
    nearbyAllies: 0,
    alerted: false,
    packRally: false,
  } as { -readonly [K in keyof Omit<TacticalContext, 'intent'>]-?: Omit<TacticalContext, 'intent'>[K] };

  /** Result of `steerChase`: desired direction (length 0..1), speed multiplier, face the target. */
  const steerOut = { x: 0, z: 0, speed: 1, face: false };
  /** Scratch copy of the current enemy's Tactic trait, reused across `tacticsIntent` calls. */
  const tacticOut: TacticRec = {
    intent: 'advance',
    evalTick: -1,
    evals: 0,
    wakeTick: -1,
    allies: 0,
    ax: 0,
    az: 0,
  };
  let tacticStore: TacticStore | null = null;
  let healthStore: HealthStore | null = null;

  function grow(n: number): void {
    if (ax.length >= n) return;
    const m = Math.max(n, ax.length * 2);
    ax = new Float64Array(m);
    az = new Float64Array(m);
    ar = new Float64Array(m);
    anext = new Int32Array(m);
    slotOf = new Int32Array(m);
    atouched = new Int32Array(m);
  }

  const cellX = (x: number) => Math.min(gw - 1, Math.max(0, Math.floor(x / CELL)));
  const cellZ = (z: number) => Math.min(gh - 1, Math.max(0, Math.floor(z / CELL)));

  /**
   * Collects the awake enemies of this step (positions at the start of the step) into a spatial
   * hash, and finds the packs whose elite is rallying. Call once per step before the enemy loop.
   */
  function begin(sim: SimInternal, list: readonly Entity[], n: number): void {
    grow(n);
    awakeN = 0;
    rallyByPack.clear();
    maxR = 0;
    let sleepers = false;
    if (n > 0) {
      const { enemy, position, body } = enemyColumns(sim.world);
      tacticStore = getStore(sim.world, Tactic);
      healthStore = getStore(sim.world, Health);
      for (let i = 0; i < n; i++) {
        const e = list[i] as Entity;
        const row = (e as number) & ID_MASK;
        if (!enemy.awake[row]) {
          if (enemy.state[row] !== 'dead') sleepers = true;
          slotOf[i] = -1;
          continue;
        }
        if (enemy.state[row] === 'dead') {
          slotOf[i] = -1;
          continue;
        }
        const s = awakeN++;
        slotOf[i] = s;
        ax[s] = position.x[row] as number;
        az[s] = position.z[row] as number;
        const r = body.radius[row] as number;
        ar[s] = r;
        if (r > maxR) maxR = r;
        if (enemy.elite[row] && tacticStore.intent[row] === 'rally_pack')
          rallyByPack.set(enemy.pack[row] as number, s);
      }
    }
    api.awakeCount = awakeN;
    api.hasSleepers = sleepers;
    gw = Math.ceil(sim.nav.w / CELL) + 1;
    gh = Math.ceil(sim.nav.h / CELL) + 1;
    const cells = gw * gh;
    if (ahead.length < cells) {
      ahead = new Int32Array(cells);
      ahead.fill(-1);
      atouchedCount = 0;
    } else if (atouchedCount > 0) {
      for (let k = 0; k < atouchedCount; k++) ahead[atouched[k] as number] = -1;
      atouchedCount = 0;
    }
    for (let s = 0; s < awakeN; s++) {
      const c = cellZ(az[s] as number) * gw + cellX(ax[s] as number);
      const prev = ahead[c] as number;
      if (prev === -1) atouched[atouchedCount++] = c;
      anext[s] = prev;
      ahead[c] = s;
    }
  }

  /** Visits the awake slots within `radius` of (x, z), skipping `self`. */
  function forNear(x: number, z: number, radius: number, self: number, fn: (s: number) => void): void {
    const r2 = radius * radius;
    const cx = cellX(x);
    const cz = cellZ(z);
    for (let oz = -1; oz <= 1; oz++) {
      const zz = cz + oz;
      if (zz < 0 || zz >= gh) continue;
      for (let ox = -1; ox <= 1; ox++) {
        const xx = cx + ox;
        if (xx < 0 || xx >= gw) continue;
        for (let s = ahead[zz * gw + xx] as number; s !== -1; s = anext[s] as number) {
          if (s === self) continue;
          const dx = (ax[s] as number) - x;
          const dz = (az[s] as number) - z;
          if (dx * dx + dz * dz <= r2) fn(s);
        }
      }
    }
  }

  let allyCount = 0;
  const countAlly = () => {
    allyCount++;
  };

  /**
   * Returns the enemy's cached intent record, re-evaluating it through the Sutra rule tree when
   * due. `i` is the enemy's index in the list given to `tacticsBegin`.
   */
  function tacticsIntent(
    e: Entity,
    i: number,
    E: { kind: TacticalContext['kind']; elite: boolean; pack: number },
    pos: { x: number; z: number },
    dist: number,
    attackRange: number,
    tick: number,
  ): TacticRec {
    const row = (e as number) & ID_MASK;
    const ts = must(tacticStore);
    const evalTick = ts.evalTick[row] as number;
    if (evalTick >= 0 && ((tick + row) % TACTICS.cadence !== 0 || evalTick === tick)) {
      tacticOut.intent = ts.intent[row] as TacticRec['intent'];
      tacticOut.evalTick = evalTick;
      tacticOut.evals = ts.evals[row] as number;
      tacticOut.wakeTick = ts.wakeTick[row] as number;
      tacticOut.allies = ts.allies[row] as number;
      tacticOut.ax = ts.ax[row] as number;
      tacticOut.az = ts.az[row] as number;
      return tacticOut;
    }
    const self = slotOf[i] as number;
    let wakeTick = ts.wakeTick[row] as number;
    if (wakeTick < 0) {
      wakeTick = tick;
      ts.wakeTick[row] = tick;
    }
    allyCount = 0;
    forNear(pos.x, pos.z, TACTICS.allyRadius, self, countAlly);
    const hs = must(healthStore);
    const hp = hs.hp[row] as number;
    const max = hs.max[row] as number;
    const rally = E.elite ? undefined : rallyByPack.get(E.pack);
    ctx.kind = E.kind;
    ctx.elite = E.elite;
    ctx.dist = dist;
    ctx.attackRange = attackRange;
    ctx.hpRatio = max > 0 ? hp / max : 1;
    ctx.nearbyAllies = allyCount;
    ctx.alerted = tick - wakeTick >= TACTICS.rallySteps || hp < max;
    ctx.packRally = rally !== undefined && rally !== self;
    const intent = evaluateTacticalIntent(ctx);
    const evals = (ts.evals[row] as number) + 1;
    ts.intent[row] = intent;
    ts.evalTick[row] = tick;
    ts.evals[row] = evals;
    ts.allies[row] = allyCount;
    let rax = ts.ax[row] as number;
    let raz = ts.az[row] as number;
    if (ctx.packRally && rally !== undefined) {
      rax = ax[rally] as number;
      raz = az[rally] as number;
      ts.ax[row] = rax;
      ts.az[row] = raz;
    }
    tacticOut.intent = intent;
    tacticOut.evalTick = tick;
    tacticOut.evals = evals;
    tacticOut.wakeTick = wakeTick;
    tacticOut.allies = allyCount;
    tacticOut.ax = rax;
    tacticOut.az = raz;
    return tacticOut;
  }

  function resolveLos(
    sim: SimInternal,
    pos: { x: number; z: number },
    target: { x: number; z: number },
    dist: number,
  ): boolean {
    if (losState === -1) {
      losState = dist < 16 && lineOfSight(sim.nav, sim.level, pos.x, pos.z, target.x, target.z) ? 1 : 0;
    }
    return losState === 1;
  }

  /**
   * Chase movement for the cached intent, through Yuka steering. Writes `steerOut`.
   * `reach` is the melee engage distance (as in the attack check), `los` the line of sight
   * (or `-1` to evaluate lazily only if a branch needs it).
   */
  function steerChase(
    sim: SimInternal,
    e: Entity,
    i: number,
    E: { kind: TacticalContext['kind']; elite: boolean },
    S: EnemyStats,
    ex: EnemyExtra,
    T: TacticRec,
    pos: { x: number; z: number },
    target: { x: number; z: number },
    dist: number,
    los: boolean | -1,
    reach: number,
    onPlayer = true,
  ): void {
    losState = los === -1 ? -1 : los ? 1 : 0;
    steerOut.speed = 1;
    steerOut.face = false;
    steer.begin(pos.x, pos.z);
    const ranged = S.keepMax > 0;
    const dx = target.x - pos.x;
    const dz = target.z - pos.z;
    let moving = true;
    switch (T.intent) {
      case 'retreat':
        steer.flee(target.x, target.z, TACTICS.retreatPanic);
        break;
      case 'kite':
        steer.flee(target.x, target.z, (ranged ? S.keepMin : reach) + TACTICS.kitePad);
        steerOut.face = ranged;
        break;
      case 'rally_pack':
        if (E.elite) {
          moving = false;
          steerOut.face = true;
        } else {
          const a = ((e as number) & ID_MASK) * GOLDEN;
          const tx = T.ax + Math.sin(a) * TACTICS.rallyRing;
          const tz = T.az + Math.cos(a) * TACTICS.rallyRing;
          if (walkable(sim.nav, tx, tz) && isLineClear(sim.nav, pos.x, pos.z, tx, tz)) {
            steer.arrive(tx, tz, TACTICS.rallyTolerance);
          } else {
            moving = approach(sim, S, E.kind, ex, T.intent, pos, target, dist, reach, onPlayer);
          }
        }
        break;
      case 'flank':
        if (dist > 1e-6 && resolveLos(sim, pos, target, dist)) {
          const k = (TACTICS.flankOffset * ex.side) / dist;
          let tx = target.x - dz * k;
          let tz = target.z + dx * k;
          if (walkable(sim.nav, tx, tz) && isLineClear(sim.nav, pos.x, pos.z, tx, tz)) {
            steer.seek(tx, tz);
          } else {
            tx = target.x + dz * k;
            tz = target.z - dx * k;
            if (walkable(sim.nav, tx, tz) && isLineClear(sim.nav, pos.x, pos.z, tx, tz)) {
              steer.seek(tx, tz);
            } else {
              moving = approach(sim, S, E.kind, ex, T.intent, pos, target, dist, reach, onPlayer);
            }
          }
        } else moving = approach(sim, S, E.kind, ex, T.intent, pos, target, dist, reach, onPlayer);
        break;
      case 'boss_surge':
        steerOut.speed = TACTICS.surgeSpeed;
        moving = approach(sim, S, E.kind, ex, T.intent, pos, target, dist, reach, onPlayer);
        break;
      default:
        moving = approach(sim, S, E.kind, ex, T.intent, pos, target, dist, reach, onPlayer);
    }
    if (moving && (steer.out.x !== 0 || steer.out.z !== 0)) {
      // One neighbour pass: Yuka separation neighbours and the bodies this enemy touches.
      const self = slotOf[i] as number;
      yx = pos.x;
      yz = pos.z;
      yr = self >= 0 ? (ar[self] as number) : 0;
      contacts = 0;
      forNear(pos.x, pos.z, Math.max(TACTICS.sepRadius, yr + maxR + CROWD.contactGap), self, gather);
      if (T.intent !== 'retreat' && T.intent !== 'kite') yieldToCrowd();
      if (steer.out.x !== 0 || steer.out.z !== 0) steer.separate(TACTICS.sepWeight);
    }
    steerOut.x = steer.out.x;
    steerOut.z = steer.out.z;
  }

  /* Scratch state of the neighbour pass of `steerChase` (module-level: the callback does not allocate). */
  let yx = 0;
  let yz = 0;
  let yr = 0;
  const SEP2 = TACTICS.sepRadius * TACTICS.sepRadius;
  /** Unit directions to the touching neighbours of the enemy being steered. */
  const MAX_CONTACTS = 16;
  const cux = new Float64Array(MAX_CONTACTS);
  const cuz = new Float64Array(MAX_CONTACTS);
  let contacts = 0;
  const gather = (s: number) => {
    const ox = (ax[s] as number) - yx;
    const oz = (az[s] as number) - yz;
    const d2 = ox * ox + oz * oz;
    if (d2 <= SEP2) steer.addNeighbor(ax[s] as number, az[s] as number);
    const touch = yr + (ar[s] as number) + CROWD.contactGap;
    if (d2 >= touch * touch || d2 < 1e-18 || contacts >= MAX_CONTACTS) return;
    const d = Math.sqrt(d2);
    cux[contacts] = ox / d;
    cuz[contacts] = oz / d;
    contacts++;
  };

  /**
   * Crowd yield: an enemy does not walk into an awake neighbour it touches. The part of its wanted
   * direction that points into each touching neighbour is removed, so it slides around the body in
   * front (the crowd wraps around the target instead of compressing); if it still heads into a
   * touching body, or too little slide is left, it holds and queues behind. Neighbour positions are
   * those of the start of the step, so the result does not depend on the order enemies move in.
   */
  function yieldToCrowd(): void {
    const out = steer.out;
    const want = Math.hypot(out.x, out.z);
    for (let c = 0; c < contacts; c++) {
      const into = out.x * (cux[c] as number) + out.z * (cuz[c] as number);
      if (into <= 0) continue;
      out.x -= into * (cux[c] as number);
      out.z -= into * (cuz[c] as number);
    }
    const len = Math.hypot(out.x, out.z);
    let blocked = len < CROWD.minSlide * want;
    for (let c = 0; c < contacts && !blocked; c++) {
      if (out.x * (cux[c] as number) + out.z * (cuz[c] as number) > CROWD.blockedDot) blocked = true;
    }
    if (blocked) {
      out.x = 0;
      out.z = 0;
    }
  }

  /**
   * Advance / strike / surge: ranged kinds hold their distance band (drones strafe), melee kinds
   * close in; the flow field routes around walls when the target is the player and not in sight.
   * Returns false when the enemy holds still.
   */
  function approach(
    sim: SimInternal,
    S: EnemyStats,
    kind: TacticalContext['kind'],
    ex: EnemyExtra,
    intent: TacticRec['intent'],
    pos: { x: number; z: number },
    target: { x: number; z: number },
    dist: number,
    reach: number,
    onPlayer: boolean,
  ): boolean {
    const ranged = S.keepMax > 0;
    const dx = target.x - pos.x;
    const dz = target.z - pos.z;
    if (ranged && dist <= S.keepMax && resolveLos(sim, pos, target, dist)) {
      steerOut.face = true;
      if (dist < S.keepMin) {
        steer.flee(target.x, target.z, S.keepMin + TACTICS.kitePad);
        return true;
      }
      if (kind === 'drone' && dist > 1e-6) {
        steer.seek(pos.x + (dz / dist) * ex.side, pos.z - (dx / dist) * ex.side, 0.6);
        return true;
      }
      return false;
    }
    if (dist <= (ranged ? 0 : reach * 0.8)) return false;
    if (dist < 3 && kind !== 'understudy' && isLineClear(sim.nav, pos.x, pos.z, target.x, target.z)) {
      if (intent === 'strike') steer.arrive(target.x, target.z, ranged ? 0 : reach * 0.8);
      else steer.seek(target.x, target.z);
    } else if (!onPlayer) {
      // The flow field leads to the player; a decoy (always within aggro range) is sought directly.
      if (dist <= 1e-6) return false;
      steer.seek(target.x, target.z);
    } else if (kind === 'understudy') {
      if (!bossDirection(sim.nav, pos.x, pos.z, flow)) return false;
      steer.seek(pos.x + flow.x * TACTICS.carrot, pos.z + flow.z * TACTICS.carrot);
    } else if (
      descend(sim.nav, sim.nav.dist, pos.x, pos.z, flow) ||
      (sim.nav.dist[cellAt(sim.nav, pos.x, pos.z)] === UNREACHABLE &&
        campaignEnemyLevel(sim) !== null &&
        descend(sim.nav, pursuitField(sim.nav), pos.x, pos.z, flow))
    ) {
      steer.seek(pos.x + flow.x * TACTICS.carrot, pos.z + flow.z * TACTICS.carrot);
    } else if (dist > 1e-6 && resolveLos(sim, pos, target, dist)) {
      steer.seek(target.x, target.z);
    } else return false;
    return true;
  }

  const api = { begin, tacticsIntent, steerChase, steerOut, awakeCount: 0, hasSleepers: false };
  return api;
}
