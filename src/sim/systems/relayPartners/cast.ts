/** Dr. Maren Solis: the name of a dangerous attack while it winds up. */
import type { Entity } from 'koota';
import type { Act2BossPatternId, BossPatternId } from '../../enemies';
import type { EnemyAttackShape } from '../../tuning';
import { Q_ENEMY_POS } from '../../world/queries';
import { Enemy, Position } from '../../world/traits';
import { getLiveBossState } from '../bossChoreography';
import { getEnemyLiveState } from '../combat';
import { enemyStatsOf } from '../enemies/species';
import { HIT_LIMITS } from '../hitLimits';
import type { SimInternal } from '../internal';
import { supportState } from '../supportRoles/state';
import type { Hero } from './flank';
import { PARTNER } from './tuning';
import type { CastName } from './types';

const BOSS_CAST: Readonly<Record<BossPatternId | Act2BossPatternId, CastName>> = {
  cleave_sweep: 'sweep',
  halo_charge: 'ring',
  piercing_lance: 'beam',
  ground_fissure: 'fissure',
  slag_cleave: 'sweep',
  ferrofluid_spike_ring: 'ring',
  sodium_beam_sweep: 'beam',
  magnetic_vortex_pull: 'pull',
  crucible_eruption: 'fissure',
  cobalt_orbital_barrage: 'barrage',
};

const ELITE_CAST: Readonly<Record<Exclude<EnemyAttackShape, 'boss'>, CastName>> = {
  arc: 'sweep',
  lunge: 'lunge',
  slam: 'slam',
  canister: 'shot',
  zap: 'shot',
  burst: 'shot',
};

/** An ability has no wind-up of its own, only the floor mark it announced. */
export interface Mark {
  readonly entity: Entity;
  readonly cast: CastName;
  readonly tick: number;
  readonly steps: number;
}

export interface RunningCast {
  readonly entity: Entity;
  readonly cast: CastName;
  /** Tells two attacks of one boss apart; an elite's steps run on, so it has none. */
  readonly attack: number;
  readonly mark?: Mark;
  readonly elapsed: number;
  readonly steps: number;
  readonly x: number;
  readonly z: number;
}

/** The attack this enemy winds up now, if it is one worth a name. */
export function castOf(sim: SimInternal, e: Entity): RunningCast | null {
  const E = e.get(Enemy);
  const at = e.get(Position);
  if (!E || !at || E.state === 'dead') return null;
  if (E.kind === 'understudy') {
    const boss = getLiveBossState(sim.world, e);
    const telegraph = boss?.activeAttackTelegraph;
    if (!boss || !telegraph?.active || telegraph.progress >= 1) return null;
    const { attack, progress } = telegraph;
    return {
      entity: e,
      cast: BOSS_CAST[boss.activeAct2Pattern ?? attack.pattern],
      attack: attack.attackIndex,
      elapsed: progress * attack.windupTicks,
      steps: attack.windupTicks,
      ...at,
    };
  }
  const warn = sim.enemyExtra.get(e)?.warn ?? 0;
  if (!E.elite || E.state !== 'windup' || warn < HIT_LIMITS.eliteWarnSteps || E.stateSteps >= warn)
    return null;
  // The wind-up of a caller is its call, which has a horn and marks of its own.
  if (supportState(sim.world, e)?.role === 'caller') return null;
  const { shape } = enemyStatsOf(sim, e, E, getEnemyLiveState(sim.world, e));
  if (shape === 'boss') return null;
  return { entity: e, cast: ELITE_CAST[shape], attack: -1, elapsed: E.stateSteps, steps: warn, ...at };
}

/** The shape on the floor decides the name: all round, a narrow strip, or a wide arc. */
const nameOfMark = (arc: number): CastName => (arc > 6 ? 'circle' : arc < 0.3 ? 'beam' : 'sweep');

/** Keeps the long floor marks of elites and bosses that `castOf` does not know, and drops those that landed. */
export function noteMarks(sim: SimInternal, marks: Mark[], tick: number): Mark[] {
  const kept = marks.filter((m) => tick - m.tick < m.steps);
  for (const ev of sim.events) {
    if (ev.type !== 'telegraph' || ev.entity < 0 || ev.steps < HIT_LIMITS.eliteWarnSteps) continue;
    const entity = ev.entity as Entity;
    const E = sim.world.has(entity) ? entity.get(Enemy) : undefined;
    if (!E || !(E.elite || E.kind === 'understudy') || castOf(sim, entity)) continue;
    // Several strips of one attack are one name.
    if (kept.some((m) => m.entity === entity && m.tick === tick)) continue;
    kept.push({ entity, cast: nameOfMark(ev.arc), tick, steps: ev.steps });
  }
  return kept;
}

/** The marked ability while its enemy is able to finish it. */
function castOfMark(sim: SimInternal, mark: Mark, tick: number): RunningCast | null {
  const { entity, cast, steps } = mark;
  const elapsed = tick - mark.tick;
  if (elapsed >= steps || !sim.world.has(entity)) return null;
  const state = entity.get(Enemy)?.state;
  const at = entity.get(Position);
  if (!at || !state || state === 'dead' || state === 'stagger' || state === 'frozen') return null;
  return { entity, cast, attack: -1, mark, elapsed, steps, ...at };
}

/** The named attack one step later, or null once it landed or was stopped. */
export function followCast(sim: SimInternal, before: RunningCast, tick: number): RunningCast | null {
  if (before.mark) return castOfMark(sim, before.mark, tick);
  const now = sim.world.has(before.entity) ? castOf(sim, before.entity) : null;
  return now && now.attack === before.attack && now.elapsed >= before.elapsed ? now : null;
}

/** The attack to name now: a boss before an elite, then the nearest. */
export function findCast(
  sim: SimInternal,
  hero: Hero,
  rank: number,
  marks: readonly Mark[],
  tick: number,
): RunningCast | null {
  const after = Math.max(0, PARTNER.cast.after - PARTNER.cast.afterPerRank * rank);
  let best: RunningCast | null = null;
  let bestRank = Number.POSITIVE_INFINITY;
  const running = [
    ...sim.world.query(Q_ENEMY_POS).map((e) => castOf(sim, e)),
    ...marks.map((mark) => castOfMark(sim, mark, tick)),
  ];
  for (const cast of running) {
    if (!cast || cast.elapsed < after) continue;
    const distance = Math.hypot(cast.x - hero.x, cast.z - hero.z);
    if (distance > PARTNER.cast.range) continue;
    const order = distance + (cast.attack >= 0 ? 0 : PARTNER.cast.range);
    if (order >= bestRank) continue;
    best = cast;
    bestRank = order;
  }
  return best;
}
