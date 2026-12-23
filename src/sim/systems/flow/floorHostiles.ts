import { Enemy, Position } from '../../traits';
import { must, type SimInternal } from '../internal';
import {
  type HostileTrackingInput,
  type WalkableTileCandidate,
  walkableTilesFromNavGrid,
} from '../sectorClearance';

const cachedLevelWalkableTiles = new WeakMap<object, WalkableTileCandidate[]>();

export function getCachedWalkableTiles(sim: SimInternal): WalkableTileCandidate[] {
  let cached = cachedLevelWalkableTiles.get(sim.level);
  if (!cached) {
    cached = walkableTilesFromNavGrid(sim.nav);
    cachedLevelWalkableTiles.set(sim.level, cached);
  }
  return cached;
}

export function collectLiveHostiles(sim: SimInternal): HostileTrackingInput[] {
  const hostiles: HostileTrackingInput[] = [];
  for (const e of sim.world.query(Enemy, Position)) {
    const pos = must(e.get(Position));
    hostiles.push({ id: e as number, x: pos.x, z: pos.z, alive: true });
  }
  return hostiles;
}
