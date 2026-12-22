/** How a floor of Sector II is built. */
import type { Sector2ZoneIdContract } from '../../../content/contracts';
import { buildLevel, type Level } from '../../../level';

/** A Sector II floor with the zone's own enemy roster and look, instead of the ones its seed would pick. */
export function buildFoundryFloor(zoneId: Sector2ZoneIdContract, seed: number, floor: number): Level {
  const built = buildLevel('foundry', seed, floor, zoneId);
  built.tilesetId = zoneId;
  built.zoneId = zoneId;
  return built;
}
