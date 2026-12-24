/** How a floor of Sector III is built. */
import type { Sector3ZoneIdContract } from '../../../content/sector3Contracts';
import { buildLevel } from '../../../level';
import { galleryObstacles } from '../../../zones/galleryArena';

/** A generated floor that looks, spawns and blocks movement as the given gallery zone. */
export function buildGalleryFloor(zoneId: Sector3ZoneIdContract, seed: number, floor: number) {
  const built = buildLevel('foundry', seed, floor, zoneId);
  built.tilesetId = zoneId;
  built.zoneId = zoneId;
  built.obstacles = galleryObstacles(built, zoneId);
  return built;
}
