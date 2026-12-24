/** How a floor of Sector I is built. */
import { buildLevel, calmOpening, type Level, placePointOfInterest } from '../../../level';
import type { Sector1ZoneId } from '../../sectorProgress';

/** A Sector I floor with the zone's own enemy roster and look, instead of the ones its seed would pick. */
export function buildSector1Floor(zoneId: Sector1ZoneId, seed: number, floor: number): Level {
  const built = buildLevel('tenement', seed, floor, zoneId);
  built.tilesetId = zoneId;
  return placePointOfInterest(calmOpening(built, zoneId, floor), zoneId);
}
