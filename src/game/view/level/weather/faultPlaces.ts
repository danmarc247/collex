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
  readonly pipe?: { x: number; z: number; height: number };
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
  sites: readonly { x: number; z: number; yaw: number; variant?: number }[],
): FaultPlace[] {
  const spots: Spot[] = sites
    .filter((s) => facesCamera(s.yaw))
    .map(({ x, z, yaw, variant }) => {
      // Same local coordinates and handedness as the two casts in blender/deck_wear.py.
      const hand = variant ? 1 : -1;
      const outlet = (across: number, height: number, out: number) => ({
        x: x + Math.cos(yaw) * across * hand + Math.sin(yaw) * out,
        z: z - Math.sin(yaw) * across * hand + Math.cos(yaw) * out,
        height,
      });
      return { ...outlet(-0.035, 0.886, 0.061), yaw, pipe: outlet(0.118, variant ? 0.787 : 0.625, 0.056) };
    });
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
