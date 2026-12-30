/**
 * Where a Zone's electrics are broken: damaged pipes on walls the resting camera sees, and lamps that
 * already flicker. Pure and the same for picture, reviews and tests.
 */
import type { Level } from '../../../../sim/level';
import { CAMERA } from '../../../camera';
import { FAULTS } from './faults';

export interface FaultPlace {
  readonly x: number;
  readonly z: number;
  readonly height: number;
  /** Away from the wall, or towards the camera for a lamp. */
  readonly yaw: number;
  /** Places that can share the screen never share a turn. */
  readonly turn: number;
}

type Spot = Omit<FaultPlace, 'turn'>;

const MOST = 40;

/** Seen from the front by the resting camera. */
export const facesCamera = (yaw: number): boolean => Math.cos(yaw - CAMERA.azimuth) > 0.2;

export function faultPlaces(
  lights: Level['lights'],
  sites: readonly { x: number; z: number; yaw: number }[],
): FaultPlace[] {
  const spots: Spot[] = sites
    .filter((s) => facesCamera(s.yaw))
    .map((s) => ({ x: s.x, z: s.z, yaw: s.yaw, height: FAULTS.height }));
  for (const l of lights) {
    if (l.flicker === 'steady' || l.flicker === 'pulse') continue;
    if (spots.some((s) => Math.hypot(s.x - l.x, s.z - l.z) < 3)) continue;
    spots.push({ x: l.x, z: l.z, yaw: CAMERA.azimuth, height: Math.min(2.6, Math.max(0.9, l.y)) });
  }
  const places: FaultPlace[] = [];
  for (const s of spots.slice(0, MOST)) {
    const taken = new Set(
      places.filter((p) => Math.hypot(p.x - s.x, p.z - s.z) < FAULTS.reach).map((p) => p.turn),
    );
    let turn = 0;
    while (taken.has(turn)) turn++;
    places.push({ ...s, turn });
  }
  return places;
}

/** How many turns one round has. At least three, so a single place rests between discharges. */
export const turnsOf = (places: readonly FaultPlace[]): number =>
  Math.max(3, ...places.map((p) => p.turn + 1));
