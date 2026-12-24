/** The repairer: restores the health of one hurt ally in sight. Losing health interrupts it. */
import { type Entity, getStore, type World } from 'koota';
import { SUPPORT } from '../../enemies';
import { lineOfSight } from '../../world/nav';
import { Enemy, Health, Position } from '../../world/traits';
import { rowOf } from '../enemies/columns';
import type { EnemyRec } from '../enemies/shared';
import { emit, must, type SimInternal } from '../internal';
import { type SupportOf, supportState } from './state';

const { range, healPerSecond, interruptSteps, searchEvery } = SUPPORT.repairer;
const HEAL_SHARE = healPerSecond / 60;

/** Live columns of what a repairer asks about its allies. */
const allyColumns = (world: World) => ({
  enemy: getStore(world, Enemy),
  health: getStore(world, Health),
  position: getStore(world, Position),
});
type AllyColumns = ReturnType<typeof allyColumns>;

/** `ally` is alive and has all three traits. Its health comes first: most allies are not hurt. */
function repairable(
  sim: SimInternal,
  self: Entity,
  ally: Entity,
  { enemy, health, position }: AllyColumns,
  pos: { x: number; z: number },
): boolean {
  const row = rowOf(ally);
  const hp = health.hp[row] as number;
  if (hp <= 0 || hp >= (health.max[row] as number) || ally === self) return false;
  if (Math.hypot((position.x[row] as number) - pos.x, (position.z[row] as number) - pos.z) > range)
    return false;
  if (enemy.elite[row] || enemy.kind[row] === 'understudy') return false;
  if (sim.sector2EntityMeta?.[ally as number]?.isBoss) return false;
  return supportState(sim.world, ally)?.role !== 'repairer';
}

const stands = (sim: SimInternal, ally: Entity): boolean =>
  sim.world.has(ally) && ally.has(Enemy) && ally.has(Health) && ally.has(Position);

/** The most hurt ally in reach. */
function findAlly(sim: SimInternal, self: Entity, pos: { x: number; z: number }): Entity | null {
  let best: Entity | null = null;
  let least = 1;
  const allies = sim.world.query(Enemy, Health, Position);
  const columns = allyColumns(sim.world);
  const { health, position } = columns;
  for (const ally of allies) {
    if (!repairable(sim, self, ally, columns, pos)) continue;
    const row = rowOf(ally);
    const share = (health.hp[row] as number) / (health.max[row] as number);
    if (share >= least) continue;
    if (!lineOfSight(sim.nav, sim.level, pos.x, pos.z, position.x[row] as number, position.z[row] as number))
      continue;
    best = ally;
    least = share;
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
  if (st.ally !== null && !(stands(sim, st.ally) && repairable(sim, e, st.ally, allyColumns(sim.world), pos)))
    st.ally = null;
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
