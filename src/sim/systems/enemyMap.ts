import type { Entity, World } from 'koota';
import { Enemy } from '../world/traits';

/** A world can span many floors. Release each record as soon as its Enemy trait leaves. */
export function createEnemyMap<T>() {
  const worlds = new WeakMap<World, Map<Entity, T>>();
  function ensure(world: World): Map<Entity, T> {
    const current = worlds.get(world);
    if (current) return current;
    const records = new Map<Entity, T>();
    worlds.set(world, records);
    world.onRemove(Enemy, (entity) => {
      records.delete(entity);
    });
    return records;
  }
  return { ensure, get: (world: World) => worlds.get(world) };
}
