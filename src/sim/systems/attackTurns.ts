/** Whose turn it is to attack: the pass before the enemy loop that feeds `MarkedAttacks`. */
import type { Entity } from 'koota';
import { DODGE, type EnemyStats } from '../tuning';
import { lineOfSight } from '../world/nav';
import { Position, Projectile } from '../world/traits';
import { bossCanReach, bossMarkNear } from './bossAttackRange';
import { getActiveLiveBossTelegraphs, getLiveBossState } from './bossChoreography';
import { getEnemyLiveState } from './combat';
import { enemyColumns, readEnemy, rowOf } from './enemies/columns';
import { enemyStatsOf } from './enemies/species';
import { type EnemyExtra, must, type SimInternal } from './internal';
import { MARKED_ATTACK_RANGE, type MarkedAttacks, markedAttacksFor } from './markedAttacks';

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
  for (const p of sim.world.query(Projectile)) {
    const { kind, fromPlayer } = must(p.get(Projectile));
    const to = sim.projExtra.get(p);
    if (fromPlayer || kind !== 'canister' || !to) continue;
    if (Math.hypot(player.x - to.tx, player.z - to.tz) <= MARKED_ATTACK_RANGE) marked.addRunning();
  }
}

/** Counts the marked abilities of one enemy that still run and forgets those that are over. */
function countAbilities(marked: MarkedAttacks, ex: EnemyExtra | undefined, tick: number): number {
  if (!ex?.markedUntil) return 0;
  const left = ex.markedUntil.filter((until) => until >= tick);
  ex.markedUntil = left.length > 0 ? left : undefined;
  for (let i = 0; i < left.length; i++) marked.addRunning();
  return left.length;
}

/** Counts the marked attacks that run and picks the enemy that may start the next one. */
export function prepareMarkedAttacks(
  sim: SimInternal,
  list: readonly Entity[],
  n: number,
  player: Target | null,
  decoys: readonly Target[],
  tick: number,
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
  for (let i = 0; i < n; i++) {
    const e = list[i] as Entity;
    const row = rowOf(e);
    if (!enemy.awake[row] || enemy.state[row] === 'dead') continue;
    const E = readEnemy(columns, row);
    const ex = sim.enemyExtra.get(e);
    const abilities = countAbilities(marked, ex, tick);
    const running = E.state === 'windup' || E.state === 'strike';
    // A boss can start without warning after the escorts take their turns. Keep its place
    // between attacks without restarting the gap or counting a live telegraph twice.
    if (E.kind === 'understudy' && !running && !abilities && !bossMarks.some((m) => m.entity === e)) {
      const pos = must(e.get(Position));
      const distance = Math.hypot(player.x - pos.x, player.z - pos.z);
      if (
        distance <= MARKED_ATTACK_RANGE ||
        bossCanReach(getLiveBossState(sim.world, e), distance - player.r)
      )
        marked.addRunning();
    }
    // bosses and their adds start without asking
    const waits = E.kind !== 'understudy' && !ex?.bossAdd;
    // one marked attack per enemy at a time
    if (waits && !running && abilities === 0 && ex?.abilityAsk?.tick === tick - 1)
      marked.offer(e as number, E.elite, ex.abilityAsk.held);
    if (!running && (E.state !== 'chase' || E.attackCooldown > 1)) continue;
    const pos = { x: position.x[row] as number, z: position.z[row] as number };
    const live = getEnemyLiveState(sim.world, e);
    const S = enemyStatsOf(sim, e, E, live);
    if (running) {
      const near = Math.max(MARKED_ATTACK_RANGE, S.reach, S.keepMax > 0 ? S.engage : 0);
      if (Math.hypot(player.x - pos.x, player.z - pos.z) <= near) marked.addRunning();
      continue;
    }
    if (!waits || abilities > 0) continue;
    const target = targetFrom(pos, player, decoys);
    if (!target) continue;
    const dist = Math.hypot(target.x - pos.x, target.z - pos.z);
    if (dist > attackReach(S, target, body.radius[row] as number)) continue;
    if (dist < 1.5 || lineOfSight(sim.nav, sim.level, pos.x, pos.z, target.x, target.z))
      marked.offer(e as number, E.elite, ex?.held ?? 0);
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
  const wish = circleWish(pack, dx, dz, dist);
  const pull = Math.max(-1, Math.min(1, dist - range)) / dist;
  return { x: wish.x + dx * pull, z: wish.z + dz * pull };
}

/** Direction in which an enemy circles its target while it waits, so that it does not stand still. */
function circleWish(pack: number, dx: number, dz: number, dist: number): { x: number; z: number } {
  const turn = pack & 1 ? HELD_STRAFE : -HELD_STRAFE;
  return { x: (-dz / dist) * turn, z: (dx / dist) * turn };
}
