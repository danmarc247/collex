/**
 * The trait columns of a world, for the passes over every enemy of a floor. With 600 enemies the checks
 * and copies of `entity.get` and `entity.set` cost more than the work itself. Reads are always live.
 *
 * Writes skip koota's change events, which nothing in the game listens to. Use `entity.set` elsewhere.
 */
import { type Entity, getStore, type World } from 'koota';
import { entityIndex } from '../../core';
import { Q_ENEMY_POS } from '../../world/queries';
import { Body, Enemy, Facing, Position, Velocity } from '../../world/traits';
import type { SimInternal } from '../internal';
import type { EnemyRec } from './shared';

const createEnemyColumns = (world: World) => ({
  enemy: getStore(world, Enemy),
  position: getStore(world, Position),
  velocity: getStore(world, Velocity),
  body: getStore(world, Body),
  facing: getStore(world, Facing),
});
export type EnemyColumns = ReturnType<typeof createEnemyColumns>;

const columnsByWorld = new WeakMap<World, EnemyColumns>();

/** The world must hold an enemy, or have held one: koota creates a column with its first entity. */
export function enemyColumns(world: World): EnemyColumns {
  const cached = columnsByWorld.get(world);
  if (cached && cached.enemy.kind !== undefined) return cached;
  const fresh = createEnemyColumns(world);
  if (fresh.enemy.kind !== undefined) columnsByWorld.set(world, fresh);
  return fresh;
}

/** Row of an entity in every column. */
export const rowOf = (e: Entity): number => entityIndex(e as number);

export function readEnemy({ enemy: c }: EnemyColumns, row: number): EnemyRec {
  return {
    kind: c.kind[row] as EnemyRec['kind'],
    state: c.state[row] as EnemyRec['state'],
    stateSteps: c.stateSteps[row] as number,
    pack: c.pack[row] as number,
    elite: c.elite[row] as boolean,
    level: c.level[row] as number,
    awake: c.awake[row] as boolean,
    fragile: c.fragile[row] as boolean,
    stagger: c.stagger[row] as number,
    attackCooldown: c.attackCooldown[row] as number,
    speed: c.speed[row] as number,
    attack: c.attack[row] as number,
  };
}

/** `readEnemy` into a record that the caller uses again. */
export function readEnemyInto({ enemy: c }: EnemyColumns, row: number, E: EnemyRec): void {
  E.kind = c.kind[row] as EnemyRec['kind'];
  E.state = c.state[row] as EnemyRec['state'];
  E.stateSteps = c.stateSteps[row] as number;
  E.pack = c.pack[row] as number;
  E.elite = c.elite[row] as boolean;
  E.level = c.level[row] as number;
  E.awake = c.awake[row] as boolean;
  E.fragile = c.fragile[row] as boolean;
  E.stagger = c.stagger[row] as number;
  E.attackCooldown = c.attackCooldown[row] as number;
  E.speed = c.speed[row] as number;
  E.attack = c.attack[row] as number;
}

export function writeEnemy({ enemy: c }: EnemyColumns, row: number, E: EnemyRec): void {
  c.kind[row] = E.kind;
  c.state[row] = E.state;
  c.stateSteps[row] = E.stateSteps;
  c.pack[row] = E.pack;
  c.elite[row] = E.elite;
  c.level[row] = E.level;
  c.awake[row] = E.awake;
  c.fragile[row] = E.fragile;
  c.stagger[row] = E.stagger;
  c.attackCooldown[row] = E.attackCooldown;
  c.speed[row] = E.speed;
  c.attack[row] = E.attack;
}

export function awakeNear(sim: SimInternal, x: number, z: number, range: number): boolean {
  const enemies = sim.world.query(Q_ENEMY_POS);
  if (!enemies.length) return false;
  const { awake } = getStore(sim.world, Enemy);
  const pos = getStore(sim.world, Position);
  for (const e of enemies) {
    const row = entityIndex(e as number);
    if (!awake[row]) continue;
    if (((pos.x[row] as number) - x) ** 2 + ((pos.z[row] as number) - z) ** 2 <= range * range) return true;
  }
  return false;
}
