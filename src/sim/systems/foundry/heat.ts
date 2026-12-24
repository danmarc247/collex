/** Where the rig can cool down by itself, and the warning before it is full of heat. */
import type { Act2FoundryHazardEvent, Act2FoundryHazardState } from './types';

/** Closer than this (m) to the rim of a pool or vent the rig takes heat and cannot give it off. */
export const HEAT_SOURCE_REACH = 2;

/** The warning comes at `from` heat, and again only after the heat was below `againBelow`. */
export const HEAT_WARNING = { from: 70, againBelow: 60 } as const;

export function awayFromHeatSources(
  { pools, vents }: Pick<Act2FoundryHazardState, 'pools' | 'vents'>,
  x: number,
  z: number,
): boolean {
  return (
    pools.every((p) => Math.hypot(x - p.x, z - p.z) > p.baseRadius + HEAT_SOURCE_REACH) &&
    vents.every(({ spec: v }) => Math.hypot(x - v.x, z - v.z) > v.radius + HEAT_SOURCE_REACH)
  );
}

/** Runs after the heat of this step is known. Overheating has its own alarm. */
export function heatWarningStep(
  state: Act2FoundryHazardState,
  push: (event: Act2FoundryHazardEvent) => void,
): void {
  if (state.thermalMeter < HEAT_WARNING.againBelow) state.heatWarned = false;
  if (state.heatWarned || state.thermalMeter < HEAT_WARNING.from) return;
  state.heatWarned = true;
  if (!state.overheated) push({ type: 'thermalWarning', tick: state.tick, thermalMeter: state.thermalMeter });
}

export const showsHeatWarning = (state: Act2FoundryHazardState): boolean =>
  state.heatWarned && !state.overheated;
