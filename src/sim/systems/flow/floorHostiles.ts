import { Enemy, Position } from '../../world/traits';
import { must, type SimInternal } from '../internal';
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
  for (const e of sim.world.query(Enemy, Position)) {
    if (sim.enemyExtra.get(e)?.called) continue;
    const pos = must(e.get(Position));
    hostiles.push({ id: e as number, x: pos.x, z: pos.z, alive: true });
  }
  return hostiles;
}
