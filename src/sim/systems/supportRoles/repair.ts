/** The repairer: restores the health of one hurt ally in sight. Losing health interrupts it. */
import { type Entity, getStore, type World } from 'koota';
import { SUPPORT } from '../../enemies';
import { lineOfSight } from '../../world/nav';
import { Q_ENEMY_POS_HEALTH } from '../../world/queries';
import { Clock, Enemy, Health, Position } from '../../world/traits';
import type { EnemyRec } from '../enemies/shared';
import { emit, type SimInternal } from '../internal';
import { type SupportOf, supportState } from './state';

const { range, healPerSecond, interruptSteps, searchEvery } = SUPPORT.repairer;
const HEAL_SHARE = healPerSecond / 60;
const RANGE_SQ_GUARD = range * range * (1 + 1e-12);

interface AllyTickCache {
  tick: number;
  list: readonly Entity[] | null;
  enemy: ReturnType<typeof getStore<typeof Enemy>>;
  health: ReturnType<typeof getStore<typeof Health>>;
  position: ReturnType<typeof getStore<typeof Position>>;
}

const allyTickCache = new WeakMap<World, AllyTickCache>();

/** Live columns and lazy ally query cached once per `(world, tick)`. */
function getAllyTickCache(world: World): AllyTickCache {
  const tick = world.get(Clock)?.tick ?? -1;
  let cached = allyTickCache.get(world);
  if (cached && cached.tick === tick && tick >= 0) return cached;
  const enemy = getStore(world, Enemy);
  const health = getStore(world, Health);
  const position = getStore(world, Position);
  if (cached) {
    cached.tick = tick;
    cached.list = null;
    cached.enemy = enemy;
    cached.health = health;
    cached.position = position;
    return cached;
  }
  cached = { tick, list: null, enemy, health, position };
  allyTickCache.set(world, cached);
  return cached;
}

/** `ally` is alive and has all three traits. Its health comes first: most allies are not hurt. */
function repairable(
  sim: SimInternal,
  self: Entity,
  ally: Entity,
  { enemy, health, position }: AllyTickCache,
  pos: { x: number; z: number },
): boolean {
  const row = (ally as number) & 0xfffff;
  const hp = health.hp[row] as number;
  if (hp <= 0 || hp >= (health.max[row] as number) || ally === self) return false;
  const dx = (position.x[row] as number) - pos.x;
  const dz = (position.z[row] as number) - pos.z;
  if (dx * dx + dz * dz > RANGE_SQ_GUARD || Math.hypot(dx, dz) > range) return false;
  if (enemy.elite[row] || enemy.kind[row] === 'understudy') return false;
  if (sim.sector2EntityMeta?.[ally as number]?.isBoss) return false;
  return supportState(sim.world, ally)?.role !== 'repairer';
}

const stands = (sim: SimInternal, ally: Entity): boolean =>
  sim.world.has(ally) && ally.has(Enemy) && ally.has(Health) && ally.has(Position);

/** The most hurt ally in reach. */
function findAlly(
  sim: SimInternal,
  self: Entity,
  pos: { x: number; z: number },
  cache: AllyTickCache,
): Entity | null {
  let best: Entity | null = null;
  let least = 1;
  if (cache.list === null) cache.list = sim.world.query(Q_ENEMY_POS_HEALTH);
  const allies = cache.list;
  const { health, position } = cache;
  for (let i = 0; i < allies.length; i++) {
    const ally = allies[i] as Entity;
    if (!repairable(sim, self, ally, cache, pos)) continue;
    const row = (ally as number) & 0xfffff;
    const share = (health.hp[row] as number) / (health.max[row] as number);
    if (share >= least) continue;
    if (!lineOfSight(sim.nav, sim.level, pos.x, pos.z, position.x[row] as number, position.z[row] as number))
      continue;
    best = ally;
    least = share;
  }
  return best;
}

function emitRepair(
  sim: SimInternal,
  e: Entity,
  pos: { x: number; z: number },
  action: 'mend' | 'cut',
): void {
  emit(sim, { type: 'support', role: 'repairer', action, entity: e as number, x: pos.x, z: pos.z });
}

export function stepRepairer(
  sim: SimInternal,
  e: Entity,
  E: EnemyRec,
  st: SupportOf<'repairer'>,
  pos: { x: number; z: number },
): void {
  const cache = getAllyTickCache(sim.world);
  const { health, position } = cache;
  const hp = health.hp[(e as number) & 0xfffff] as number;
  if (hp < st.lastHp || E.state === 'stagger' || E.state === 'frozen') st.interrupted = interruptSteps;
  st.lastHp = hp;
  if (st.interrupted > 0) {
    st.interrupted--;
    if (st.ally !== null) emitRepair(sim, e, pos, 'cut');
    st.ally = null;
    return;
  }
  const due = st.searchIn === 0;
  st.searchIn = due ? searchEvery - 1 : st.searchIn - 1;
  if (st.ally !== null && !(stands(sim, st.ally) && repairable(sim, e, st.ally, cache, pos))) st.ally = null;
  if (st.ally !== null && due) {
    const allyRow = (st.ally as number) & 0xfffff;
    if (
      !lineOfSight(
        sim.nav,
        sim.level,
        pos.x,
        pos.z,
        position.x[allyRow] as number,
        position.z[allyRow] as number,
      )
    )
      st.ally = null;
  }
  if (st.ally === null && due) {
    st.ally = findAlly(sim, e, pos, cache);
    if (st.ally !== null) emitRepair(sim, e, pos, 'mend');
  }
  if (st.ally === null) return;
  const allyRow = (st.ally as number) & 0xfffff;
  const max = health.max[allyRow] as number;
  health.hp[allyRow] = Math.min(max, (health.hp[allyRow] as number) + max * HEAL_SHARE);
}
