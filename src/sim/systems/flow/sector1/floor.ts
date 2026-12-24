/** How a floor of Sector I is built. */
import { buildLevel, type Level } from '../../../level';
import { calmOpening } from '../../../level/calmOpening';
import { placePointOfInterest } from '../../../level/pointsOfInterest';
import type { Sector1ZoneId } from '../../sectorProgress';

/** A Sector I floor with the zone's own enemy roster and look, instead of the ones its seed would pick. */
export function buildSector1Floor(zoneId: Sector1ZoneId, seed: number, floor: number): Level {
  const built = buildLevel('tenement', seed, floor, zoneId);
  built.tilesetId = zoneId;
  return placePointOfInterest(calmOpening(built, zoneId, floor), zoneId);
}
