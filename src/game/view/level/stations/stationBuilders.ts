import type { TilesetId } from '../../../../shared/tilesets';
import type { StationKind } from '../../../../sim/level';
import { FX } from '../kit/partKit';
import { castKit } from '../props/propBuilders';
import { liftProfile } from './liftProfiles';

/** Keep the interaction point visible even when the station file cannot be loaded. */
export const standIn = () => castKit('station_fallback', FX.NONE);
export const STATION_BUILDERS: Partial<Record<StationKind, (id?: TilesetId) => ReturnType<typeof standIn>>> =
  {
    gate: () => castKit('station_gate', FX.BEACON),
    exit: (id) => castKit('station_exit', FX.EXIT_RING, liftProfile(id)),
  };
