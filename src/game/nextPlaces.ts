import { SECTORS, type TilesetId } from '../shared/tilesets';

/** Look of the tutorial corridor. */
const TUTORIAL: TilesetId = 'corroded_noir';

export interface PlaceNow {
  /** Place that is shown, or that the save opens in while the title is shown. */
  place: TilesetId;
  onTitle: boolean;
  /** False for a character who starts with the tutorial. */
  hasProgress: boolean;
  clearedZones: ReadonlySet<string>;
}

/** The places the player most likely enters next, most likely first. */
export function nextPlaces(now: PlaceNow): TilesetId[] {
  if (now.onTitle) return now.hasProgress ? [now.place] : [TUTORIAL, now.place];
  const index = SECTORS.findIndex(
    (s) => s.hub === now.place || s.zones.includes(now.place) || s.finale === now.place,
  );
  const sector = SECTORS[index];
  if (!sector) return [];
  if (sector.hub !== now.place) return [sector.hub];
  const zone = sector.zones.find((id) => !now.clearedZones.has(id));
  const next = zone ?? sector.finale ?? SECTORS[index + 1]?.hub;
  return next ? [next] : [];
}

/** Every place of the Sector that `place` belongs to, its outpost first. */
export function sectorPlaces(place: TilesetId): TilesetId[] {
  const sector = SECTORS.find((s) => s.hub === place || s.zones.includes(place) || s.finale === place);
  return sector ? [sector.hub, ...sector.zones, ...(sector.finale ? [sector.finale] : [])] : [];
}
