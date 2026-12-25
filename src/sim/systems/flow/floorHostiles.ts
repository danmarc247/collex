import { type Entity, getStore } from 'koota';
import { Q_ENEMY_POS } from '../../world/queries';
import { Position } from '../../world/traits';
import type { SimInternal } from '../internal';
import {
  type HostileTrackingInput,
  type WalkableTileCandidate,
  walkableTilesFromNavGrid,
} from '../sectorClearance';

/** Broken cover and moving barriers change the floor, so the tiles count for one revision of the grid. */
const cachedTiles = new WeakMap<object, { revision: number; tiles: WalkableTileCandidate[] }>();

export function getCachedWalkableTiles(sim: SimInternal): WalkableTileCandidate[] {
  const revision = sim.nav.walkRevision ?? 0;
  let cached = cachedTiles.get(sim.nav);
  if (cached?.revision !== revision) {
    cached = { revision, tiles: walkableTilesFromNavGrid(sim.nav) };
    cachedTiles.set(sim.nav, cached);
  }
  return cached.tiles;
}

export function collectLiveHostiles(sim: SimInternal): HostileTrackingInput[] {
  const hostiles: HostileTrackingInput[] = [];
  const list = sim.world.query(Q_ENEMY_POS);
  if (list.length === 0) return hostiles;
  const pos = getStore(sim.world, Position);
  for (let i = 0; i < list.length; i++) {
    const e = list[i] as Entity;
    if (sim.enemyExtra.get(e)?.called) continue;
    const row = (e as number) & 0xfffff;
    hostiles.push({ id: e as number, x: pos.x[row] as number, z: pos.z[row] as number, alive: true });
  }
  return hostiles;
}
