/** The repairer: restores the health of one hurt ally in sight. Losing health interrupts it. */
import type { Entity } from 'koota';
import { SUPPORT } from '../../enemies/supportRoles';
import { lineOfSight } from '../../nav';
import { Enemy, Health, Position } from '../../traits';
import type { EnemyRec } from '../enemies/shared';
import { emit, must, type SimInternal } from '../internal';
import { type SupportOf, supportState } from './state';

const { range, healPerSecond, interruptSteps, searchEvery } = SUPPORT.repairer;
const HEAL_SHARE = healPerSecond / 60;

const isBoss = (sim: SimInternal, e: Entity, E: EnemyRec): boolean =>
  E.kind === 'understudy' || !!sim.sector2EntityMeta?.[e as number]?.isBoss;

function repairable(sim: SimInternal, self: Entity, ally: Entity, pos: { x: number; z: number }): boolean {
  if (ally === self || !sim.world.has(ally)) return false;
  const A = ally.get(Enemy);
  const h = ally.get(Health);
  const at = ally.get(Position);
  if (!A || !h || !at || A.elite || isBoss(sim, ally, A)) return false;
  if (h.hp <= 0 || h.hp >= h.max || supportState(sim.world, ally)?.role === 'repairer') return false;
  return Math.hypot(at.x - pos.x, at.z - pos.z) <= range;
}

/** The most hurt ally in reach. */
function findAlly(sim: SimInternal, self: Entity, pos: { x: number; z: number }): Entity | null {
  let best: Entity | null = null;
  let least = 1;
  for (const ally of sim.world.query(Enemy, Health, Position)) {
    if (!repairable(sim, self, ally, pos)) continue;
    const h = must(ally.get(Health));
    if (h.hp / h.max >= least) continue;
    const at = must(ally.get(Position));
    if (!lineOfSight(sim.nav, sim.level, pos.x, pos.z, at.x, at.z)) continue;
    best = ally;
    least = h.hp / h.max;
  }
  return best;
}

export function stepRepairer(
  sim: SimInternal,
  e: Entity,
  E: EnemyRec,
  st: SupportOf<'repairer'>,
  pos: { x: number; z: number },
): void {
  const say = (action: 'mend' | 'cut') =>
    emit(sim, { type: 'support', role: 'repairer', action, entity: e as number, x: pos.x, z: pos.z });
  const { hp } = must(e.get(Health));
  if (hp < st.lastHp || E.state === 'stagger' || E.state === 'frozen') st.interrupted = interruptSteps;
  st.lastHp = hp;
  if (st.interrupted > 0) {
    st.interrupted--;
    if (st.ally !== null) say('cut');
    st.ally = null;
    return;
  }
  const due = st.searchIn === 0;
  st.searchIn = due ? searchEvery - 1 : st.searchIn - 1;
  if (st.ally !== null && !repairable(sim, e, st.ally, pos)) st.ally = null;
  if (st.ally !== null && due) {
    const at = must(st.ally.get(Position));
    if (!lineOfSight(sim.nav, sim.level, pos.x, pos.z, at.x, at.z)) st.ally = null;
  }
  if (st.ally === null && due) {
    st.ally = findAlly(sim, e, pos);
    if (st.ally !== null) say('mend');
  }
  if (st.ally === null) return;
  const h = must(st.ally.get(Health));
  h.hp = Math.min(h.max, h.hp + h.max * HEAL_SHARE);
  st.ally.set(Health, h);
}
