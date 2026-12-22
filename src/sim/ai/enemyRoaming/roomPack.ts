/** room_pack: a loose pack in one room that shares its aggro. */

import {
  clamp,
  clampVectorLength,
  distXZ,
  integrateVelocity,
  normalizeAngleRad,
  rotateHeadingToward,
} from './motion';
import { ROAMING_STEP_S, ROAMING_TUNING } from './tuning.data';
import type { Vec2XZ } from './types';

export interface RoomPackMemberConfig {
  readonly id: string;
  readonly packId: number;
  readonly roomCenter: Vec2XZ;
  readonly roomRadiusM: number;
  readonly position: Vec2XZ;
  readonly homeOffset?: Vec2XZ;
  readonly territorialSpacingM?: number;
  readonly detectionRadiusM?: number;
  readonly moveSpeed?: number;
  readonly aggroSpeed?: number;
  readonly turnRateRadPerSec?: number;
  readonly heading?: number;
}

export interface RoomPackMemberState {
  readonly id: string;
  readonly behavior: 'room_pack';
  readonly packId: number;
  readonly phase: 'patrol' | 'aggro';
  readonly roomCenter: Vec2XZ;
  readonly roomRadiusM: number;
  readonly position: Vec2XZ;
  readonly velocity: Vec2XZ;
  readonly homeOffset: Vec2XZ;
  readonly territorialSpacingM: number;
  readonly detectionRadiusM: number;
  readonly moveSpeed: number;
  readonly aggroSpeed: number;
  readonly turnRateRadPerSec: number;
  readonly heading: number;
  readonly alerted: boolean;
  readonly aggroTarget: Vec2XZ | null;
  readonly aggroSourceId: string | null;
}

export interface RoomPackStepInput {
  readonly playerPos: Vec2XZ | null;
  readonly detectedMemberIds?: readonly string[];
  readonly hasLineOfSight?: (member: RoomPackMemberState, target: Vec2XZ) => boolean;
}

/** Creates an initialized `room_pack` member state. */
export function createRoomPackMemberState(config: RoomPackMemberConfig): RoomPackMemberState {
  return {
    id: config.id,
    behavior: 'room_pack',
    packId: config.packId,
    phase: 'patrol',
    roomCenter: { x: config.roomCenter.x, z: config.roomCenter.z },
    roomRadiusM: Math.max(2, config.roomRadiusM),
    position: { x: config.position.x, z: config.position.z },
    velocity: { x: 0, z: 0 },
    homeOffset: config.homeOffset
      ? { x: config.homeOffset.x, z: config.homeOffset.z }
      : {
          x: config.position.x - config.roomCenter.x,
          z: config.position.z - config.roomCenter.z,
        },
    territorialSpacingM: Math.max(0.8, config.territorialSpacingM ?? ROAMING_TUNING.roomPackDefaultSpacingM),
    detectionRadiusM: Math.max(1, config.detectionRadiusM ?? 8.5),
    moveSpeed: Math.max(0.5, config.moveSpeed ?? 2.8),
    aggroSpeed: Math.max(0.5, config.aggroSpeed ?? 3.8),
    turnRateRadPerSec: Math.max(0.5, config.turnRateRadPerSec ?? 7.0),
    heading: normalizeAngleRad(config.heading ?? 0),
    alerted: false,
    aggroTarget: null,
    aggroSourceId: null,
  };
}

/**
 * Propagates squad aggro across all members of any `room_pack` cluster where at least
 * one member detects the player.
 */
export function propagatePackAggro(
  members: readonly RoomPackMemberState[],
  input: RoomPackStepInput,
): RoomPackMemberState[] {
  const detectedOverride = new Set(input.detectedMemberIds ?? []);
  const aggroByPack = new Map<number, { sourceId: string; target: Vec2XZ | null }>();

  for (const m of members) {
    let detects = m.alerted || detectedOverride.has(m.id);
    if (!detects && input.playerPos !== null) {
      const dist = distXZ(m.position, input.playerPos);
      if (dist <= m.detectionRadiusM) {
        detects = input.hasLineOfSight ? input.hasLineOfSight(m, input.playerPos) : true;
      }
    }
    if (detects && !aggroByPack.has(m.packId)) {
      aggroByPack.set(m.packId, {
        sourceId: m.aggroSourceId ?? m.id,
        target: input.playerPos ?? m.aggroTarget,
      });
    }
  }

  return members.map((m) => {
    const squadAggro = aggroByPack.get(m.packId);
    if (!squadAggro) {
      return m;
    }
    return {
      ...m,
      phase: 'aggro',
      alerted: true,
      aggroTarget: input.playerPos ?? squadAggro.target,
      aggroSourceId: squadAggro.sourceId,
    };
  });
}

/** Steps all `room_pack` members, enforcing territorial spacing and shared squad aggro. */
export function stepRoomPack(
  members: readonly RoomPackMemberState[],
  input: RoomPackStepInput,
  dt = ROAMING_STEP_S,
): RoomPackMemberState[] {
  const propagated = propagatePackAggro(members, input);

  return propagated.map((m) => {
    let sepX = 0;
    let sepZ = 0;

    for (const other of propagated) {
      if (other.id === m.id || other.packId !== m.packId) continue;
      const dx = m.position.x - other.position.x;
      const dz = m.position.z - other.position.z;
      const d = Math.hypot(dx, dz);
      if (d < m.territorialSpacingM) {
        if (d > 1e-5) {
          const push = ((m.territorialSpacingM - d) / m.territorialSpacingM) * 2.2;
          sepX += (dx / d) * push;
          sepZ += (dz / d) * push;
        } else {
          // Deterministic tie-breaker when two packmates occupy identical coordinates.
          const sign = m.id < other.id ? 1 : -1;
          sepX += sign * 1.5;
        }
      }
    }

    let goalX = 0;
    let goalZ = 0;
    const maxSpeed = m.phase === 'aggro' ? m.aggroSpeed : m.moveSpeed;

    if (m.phase === 'aggro' && m.aggroTarget !== null) {
      const dx = m.aggroTarget.x - m.position.x;
      const dz = m.aggroTarget.z - m.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.6) {
        goalX = (dx / d) * m.aggroSpeed;
        goalZ = (dz / d) * m.aggroSpeed;
      }
    } else {
      const homeTarget = {
        x: m.roomCenter.x + m.homeOffset.x,
        z: m.roomCenter.z + m.homeOffset.z,
      };
      const hdx = homeTarget.x - m.position.x;
      const hdz = homeTarget.z - m.position.z;
      const hDist = Math.hypot(hdx, hdz);
      if (hDist > 0.35) {
        const pull = clamp(hDist, 0, 1) * m.moveSpeed * 0.65;
        goalX += (hdx / hDist) * pull;
        goalZ += (hdz / hDist) * pull;
      }

      const centerDx = m.position.x - m.roomCenter.x;
      const centerDz = m.position.z - m.roomCenter.z;
      const centerDist = Math.hypot(centerDx, centerDz);
      if (centerDist > m.roomRadiusM * 0.85 && centerDist > 1e-5) {
        const pull =
          ((centerDist - m.roomRadiusM * 0.85) / m.roomRadiusM) *
          m.moveSpeed *
          ROAMING_TUNING.roomPackBoundaryPull;
        goalX -= (centerDx / centerDist) * pull;
        goalZ -= (centerDz / centerDist) * pull;
      }
    }

    const combined = clampVectorLength(goalX + sepX * maxSpeed, goalZ + sepZ * maxSpeed, maxSpeed);
    const speed = Math.hypot(combined.x, combined.z);
    const nextHeading =
      speed > 0.05
        ? rotateHeadingToward(m.heading, Math.atan2(combined.z, combined.x), m.turnRateRadPerSec * dt)
        : m.heading;
    const nextPos = integrateVelocity(m.position, combined, dt);

    return {
      ...m,
      position: nextPos,
      velocity: combined,
      heading: nextHeading,
    };
  });
}
