import type { LevelLight, Room, StationKind } from '../schema';
import type { PaletteName, SurfaceId } from '../tuning';

/** Five Outpost hub identifiers, one per Installment (I to V). */
export type HubId = 'projection_sanctuary' | 'hub_foundry' | 'hub_gallery' | 'hub_bleach' | 'hub_collapse';

export type HubStationKind = Exclude<StationKind, 'exit'>;

/** [kind, cell x, cell y, palette colour name, flicker, optional quarter-turn rot]. */
export type HubLightSpec = readonly [
  kind: LevelLight['kind'],
  x: number,
  y: number,
  color: PaletteName,
  flicker: LevelLight['flicker'],
  rot?: number,
];

/** Optional rectangular surface override within a hub. */
export interface HubFloorRegion {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly surface: SurfaceId;
}

export interface HubFloorSpec {
  readonly default: SurfaceId;
  readonly regions?: readonly HubFloorRegion[];
}

/** Fixed, hand-authored Outpost hub definition. */
export interface HubDef {
  readonly id: HubId;
  readonly installment: 1 | 2 | 3 | 4 | 5;
  readonly label: string;
  readonly map: readonly string[];
  readonly rooms: readonly Omit<Room, 'id'>[];
  readonly links: readonly (readonly [number, number])[];
  readonly lights: readonly HubLightSpec[];
  readonly palette: readonly PaletteName[];
  readonly floor: HubFloorSpec;
  /** Facing per station in quarter turns about y: 0 +z (south), 1 +x (east), 2 -z (north), 3 -x (west). */
  readonly stationRot: Readonly<Record<HubStationKind, number>>;
}
