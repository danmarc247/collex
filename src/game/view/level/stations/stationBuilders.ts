import type { StationKind } from '../../../../sim/level';
import { FX } from '../kit/partKit';
import { castKit } from '../props/propBuilders';

/** Keep the interaction point visible even when the station file cannot be loaded. */
export const standIn = () => castKit('station_fallback', FX.NONE);
export const STATION_BUILDERS: Partial<Record<StationKind, typeof standIn>> = {
  gate: () => castKit('station_gate', FX.BEACON),
  exit: () => castKit('station_exit', FX.EXIT_RING),
};
