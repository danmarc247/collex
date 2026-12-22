/** Distance, heading and movement on the floor plane. */

import type { Vec2XZ } from './types';

export function distXZ(a: Vec2XZ, b: Vec2XZ): number {
  return Math.hypot(b.x - a.x, b.z - a.z);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function normalizeAngleRad(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function rotateHeadingToward(current: number, target: number, maxDeltaRad: number): number {
  const diff = normalizeAngleRad(target - current);
  if (Math.abs(diff) <= maxDeltaRad) {
    return normalizeAngleRad(target);
  }
  return normalizeAngleRad(current + Math.sign(diff) * maxDeltaRad);
}

export function moveToward(
  pos: Vec2XZ,
  target: Vec2XZ,
  speed: number,
  dt: number,
  slowdownRadiusM = 0,
): { position: Vec2XZ; velocity: Vec2XZ; desiredHeading: number | null; distance: number } {
  const dx = target.x - pos.x;
  const dz = target.z - pos.z;
  const distance = Math.hypot(dx, dz);
  if (distance <= 1e-6) {
    return {
      position: pos,
      velocity: { x: 0, z: 0 },
      desiredHeading: null,
      distance: 0,
    };
  }
  const ux = dx / distance;
  const uz = dz / distance;
  const desiredHeading = Math.atan2(uz, ux);
  const rampScale = slowdownRadiusM > 0 ? clamp(distance / slowdownRadiusM, 0.25, 1) : 1;
  const stepSpeed = Math.min(speed * rampScale, distance / Math.max(dt, 1e-6));
  const vx = ux * stepSpeed;
  const vz = uz * stepSpeed;
  return {
    position: { x: pos.x + vx * dt, z: pos.z + vz * dt },
    velocity: { x: vx, z: vz },
    desiredHeading,
    distance,
  };
}

export function integrateVelocity(pos: Vec2XZ, vel: Vec2XZ, dt: number): Vec2XZ {
  return { x: pos.x + vel.x * dt, z: pos.z + vel.z * dt };
}

export function clampVectorLength(vx: number, vz: number, maxLen: number): Vec2XZ {
  const len = Math.hypot(vx, vz);
  if (len <= maxLen || len <= 1e-6) {
    return { x: vx, z: vz };
  }
  const scale = maxLen / len;
  return { x: vx * scale, z: vz * scale };
}
