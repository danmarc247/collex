/** Whose turn it is to attack: the pass before the enemy loop that feeds `MarkedAttacks`. */
import { type Entity, getStore } from 'koota';
import { DODGE, type EnemyStats } from '../tuning';
import { lineOfSight } from '../world/nav';
import { Q_PROJ } from '../world/queries';
import { Projectile } from '../world/traits';
import { bossCanReach, bossMarkNear } from './bossAttackRange';
import { getActiveLiveBossTelegraphs, getLiveBossState } from './bossChoreography';
import { getEnemyLiveState } from './combat';
import { enemyColumns, readEnemyInto } from './enemies/columns';
import type { EnemyRec } from './enemies/shared';
import { enemyStatsOf } from './enemies/species';
import type { EnemyExtra, SimInternal } from './internal';
import { MARKED_ATTACK_RANGE, type MarkedAttacks, markedAttacksFor } from './markedAttacks';

const scratchE: EnemyRec = {
  kind: 'standin',
  state: 'idle',
  stateSteps: 0,
  pack: 0,
  elite: false,
  level: 1,
  awake: false,
  fragile: false,
  stagger: 0,
  attackCooldown: 0,
  speed: 0,
  attack: 0,
};
const scratchPos = { x: 0, z: 0 };
const scratchWish = { x: 0, z: 0 };

export interface Target {
  x: number;
  z: number;
  r: number;
}

/** Share of its speed at which an enemy circles while it waits for its turn to attack. */
const HELD_STRAFE = 0.5;

/** Who an enemy at `pos` is after: the nearest decoy in aggro range, else the player. */
export function targetFrom(
  pos: { x: number; z: number },
  player: Target | null,
  decoys: readonly Target[],
): Target | null {
  let target = player;
  if (!player) return target;
  let best: number = DODGE.decoyAggroRange;
  for (const d of decoys) {
    const dd = Math.hypot(d.x - pos.x, d.z - pos.z);
    if (dd >= best) continue;
    best = dd;
    target = d;
  }
  return target;
}

/** Distance at which an enemy starts its attack. */
export const attackReach = (S: EnemyStats, target: Target, radius: number) =>
  S.keepMax > 0 ? S.engage : S.engage + target.r + radius * 0.5;

/** The marker of a thrown canister stays until it lands, after the throw itself is over. */
function countCanisters(marked: MarkedAttacks, sim: SimInternal, player: Target): void {
  const projs = sim.world.query(Q_PROJ);
  if (projs.length === 0) return;
  const proj = getStore(sim.world, Projectile);
  for (let i = 0; i < projs.length; i++) {
    const p = projs[i] as Entity;
    const row = (p as number) & 0xfffff;
    if (proj.fromPlayer[row] || proj.kind[row] !== 'canister') continue;
    const to = sim.projExtra.get(p);
    if (!to) continue;
    if (Math.hypot(player.x - to.tx, player.z - to.tz) <= MARKED_ATTACK_RANGE) marked.addRunning();
  }
}

/** Counts the marked abilities of one enemy that still run and forgets those that are over. */
function countAbilities(marked: MarkedAttacks, ex: EnemyExtra | undefined, tick: number): number {
  const list = ex?.markedUntil;
  if (!list) return 0;
  let active = 0;
  for (let i = 0; i < list.length; i++) {
    if ((list[i] as number) >= tick) active++;
  }
  if (active === 0) {
    ex.markedUntil = undefined;
    return 0;
  }
  if (active < list.length) {
    const kept: number[] = [];
    for (let i = 0; i < list.length; i++) {
      const until = list[i] as number;
      if (until >= tick) kept.push(until);
    }
    ex.markedUntil = kept;
  }
  for (let i = 0; i < active; i++) marked.addRunning();
  return active;
}

/** Counts the marked attacks that run and picks the enemy that may start the next one. */
export function prepareMarkedAttacks(
  sim: SimInternal,
  list: readonly Entity[],
  n: number,
  player: Target | null,
  decoys: readonly Target[],
  tick: number,
  losCache?: Int8Array,
): MarkedAttacks {
  const marked = markedAttacksFor(sim.world);
  const bossMarks = getActiveLiveBossTelegraphs(sim.world);
  let nearMarks = 0;
  if (player) for (const m of bossMarks) if (bossMarkNear(m, player.x, player.z)) nearMarks++;
  marked.begin(tick, nearMarks);
  if (!player) return marked;
  countCanisters(marked, sim, player);
  if (n === 0) return marked;
  const columns = enemyColumns(sim.world);
  const { enemy, position, body } = columns;
  const enemyExtra = sim.enemyExtra;
  const bossMarksLen = bossMarks.length;
  for (let i = 0; i < n; i++) {
    const e = list[i] as Entity;
    const row = (e as number) & 0xfffff;
    if (!enemy.awake[row]) continue;
    const state = enemy.state[row];
    if (state === 'dead') continue;
    const kind = enemy.kind[row] as EnemyRec['kind'];
    const ex = enemyExtra.get(e);
    const abilities = countAbilities(marked, ex, tick);
    const running = state === 'windup' || state === 'strike';
    // A boss can start without warning after the escorts take their turns. Keep its place
    // between attacks without restarting the gap or counting a live telegraph twice.
    if (kind === 'understudy' && !running && !abilities) {
      let hasBossMark = false;
      for (let m = 0; m < bossMarksLen; m++) {
        if (bossMarks[m]?.entity === e) {
          hasBossMark = true;
          break;
        }
      }
      if (!hasBossMark) {
        const distance = Math.hypot(
          player.x - (position.x[row] as number),
          player.z - (position.z[row] as number),
        );
        if (
          distance <= MARKED_ATTACK_RANGE ||
          bossCanReach(getLiveBossState(sim.world, e), distance - player.r)
        )
          marked.addRunning();
      }
    }
    // bosses and their adds start without asking
    const waits = kind !== 'understudy' && !ex?.bossAdd;
    // one marked attack per enemy at a time
    if (waits && !running && abilities === 0 && ex?.abilityAsk?.tick === tick - 1)
      marked.offer(e as number, enemy.elite[row] as boolean, ex.abilityAsk.held);
    if (!running && (state !== 'chase' || (enemy.attackCooldown[row] as number) > 1)) continue;
    if (!running && (!waits || abilities > 0)) continue;
    scratchPos.x = position.x[row] as number;
    scratchPos.z = position.z[row] as number;
    readEnemyInto(columns, row, scratchE);
    const live = getEnemyLiveState(sim.world, e);
    const S = enemyStatsOf(sim, e, scratchE, live);
    if (running) {
      const near = Math.max(MARKED_ATTACK_RANGE, S.reach, S.keepMax > 0 ? S.engage : 0);
      if (Math.hypot(player.x - scratchPos.x, player.z - scratchPos.z) <= near) marked.addRunning();
      continue;
    }
    const target = targetFrom(scratchPos, player, decoys);
    if (!target) continue;
    const dist = Math.hypot(target.x - scratchPos.x, target.z - scratchPos.z);
    if (dist > attackReach(S, target, body.radius[row] as number)) continue;
    if (dist < 1.5) {
      marked.offer(e as number, scratchE.elite, ex?.held ?? 0);
    } else {
      const hasLos = lineOfSight(sim.nav, sim.level, scratchPos.x, scratchPos.z, target.x, target.z);
      if (losCache) losCache[i] = hasLos ? 1 : 0;
      if (hasLos) marked.offer(e as number, scratchE.elite, ex?.held ?? 0);
    }
  }
  return marked;
}

/**
 * How an enemy moves while it waits for its turn, or null when it goes its own way. It circles at the
 * distance its ability needs; one that waits for a normal attack circles where it stands (`idle`).
 */
export function waitWish(
  ex: EnemyExtra,
  tick: number,
  idle: boolean,
  pack: number,
  dx: number,
  dz: number,
  dist: number,
): { x: number; z: number } | null {
  if (dist <= 1e-6) return null;
  const range = ex.abilityAsk?.tick === tick - 1 ? ex.abilityAsk.range : undefined;
  if (range === undefined) return idle ? circleWish(pack, dx, dz, dist) : null;
  circleWish(pack, dx, dz, dist);
  const pull = Math.max(-1, Math.min(1, dist - range)) / dist;
  scratchWish.x += dx * pull;
  scratchWish.z += dz * pull;
  return scratchWish;
}

/** Direction in which an enemy circles its target while it waits, so that it does not stand still. */
function circleWish(pack: number, dx: number, dz: number, dist: number): { x: number; z: number } {
  const turn = pack & 1 ? HELD_STRAFE : -HELD_STRAFE;
  scratchWish.x = (-dz / dist) * turn;
  scratchWish.z = (dx / dist) * turn;
  return scratchWish;
}
