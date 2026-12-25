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
import type { Mutable, Vec2XZ } from './types';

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

/** Where the packmates of `m` push it, into `push`. The order of `pack` decides how the sum rounds. */
function territorialPush(m: RoomPackMemberState, pack: readonly RoomPackMemberState[]): void {
  const { territorialSpacingM: spacing } = m;
  // `hypot` is slow and most packmates are far: rule those out first, with room for rounding.
  const far = spacing * spacing * (1 + 1e-9);
  let sepX = 0;
  let sepZ = 0;
  for (const other of pack) {
    const dx = m.position.x - other.position.x;
    const dz = m.position.z - other.position.z;
    if (dx * dx + dz * dz > far || other.id === m.id || other.packId !== m.packId) continue;
    const d = Math.hypot(dx, dz);
    if (d >= spacing) continue;
    if (d > 1e-5) {
      const strength = ((spacing - d) / spacing) * 2.2;
      sepX += (dx / d) * strength;
      sepZ += (dz / d) * strength;
    } else {
      // Deterministic tie-breaker when two packmates occupy identical coordinates.
      const sign = m.id < other.id ? 1 : -1;
      sepX += sign * 1.5;
    }
  }
  push.x = sepX;
  push.z = sepZ;
}

const push = { x: 0, z: 0 };

/** Sets the velocity and the heading of one member; the positions of the pack stay as they are. */
function steerMember(
  m: Mutable<RoomPackMemberState>,
  pack: readonly RoomPackMemberState[],
  dt: number,
  inPlace: boolean,
): void {
  territorialPush(m, pack);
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
    const hdx = m.roomCenter.x + m.homeOffset.x - m.position.x;
    const hdz = m.roomCenter.z + m.homeOffset.z - m.position.z;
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

  const rawVx = goalX + push.x * maxSpeed;
  const rawVz = goalZ + push.z * maxSpeed;
  if (inPlace) {
    const len = Math.hypot(rawVx, rawVz);
    const vel = m.velocity as Mutable<Vec2XZ>;
    if (len <= maxSpeed || len <= 1e-6) {
      vel.x = rawVx;
      vel.z = rawVz;
    } else {
      const scale = maxSpeed / len;
      vel.x = rawVx * scale;
      vel.z = rawVz * scale;
    }
    if (Math.hypot(vel.x, vel.z) > 0.05)
      m.heading = rotateHeadingToward(m.heading, Math.atan2(vel.z, vel.x), m.turnRateRadPerSec * dt);
  } else {
    const velocity = clampVectorLength(rawVx, rawVz, maxSpeed);
    if (Math.hypot(velocity.x, velocity.z) > 0.05)
      m.heading = rotateHeadingToward(
        m.heading,
        Math.atan2(velocity.z, velocity.x),
        m.turnRateRadPerSec * dt,
      );
    m.velocity = velocity;
  }
}

/**
 * Steps all `room_pack` members, enforcing territorial spacing and shared squad aggro. With `reuse` the
 * caller owns `members`: they are advanced in place and returned, which saves the copies.
 */
export function stepRoomPack(
  members: readonly RoomPackMemberState[],
  input: RoomPackStepInput,
  dt = ROAMING_STEP_S,
  reuse = false,
): RoomPackMemberState[] {
  // Without a player and without an alerted member there is no aggro to share.
  const calm =
    input.playerPos === null && !input.detectedMemberIds?.length && !members.some((m) => m.alerted);
  const pack = calm ? members : propagatePackAggro(members, input);
  const own = members as RoomPackMemberState[];
  const next: Mutable<RoomPackMemberState>[] = reuse && calm ? own : pack.map((m) => ({ ...m }));
  for (const m of next) steerMember(m, next, dt, reuse);
  if (reuse) {
    for (const m of next) {
      const pos = m.position as Mutable<Vec2XZ>;
      pos.x = pos.x + m.velocity.x * dt;
      pos.z = pos.z + m.velocity.z * dt;
    }
  } else {
    for (const m of next) m.position = integrateVelocity(m.position, m.velocity, dt);
  }
  if (!reuse || calm) return next;
  for (const [i, m] of members.entries()) Object.assign(m, next[i]);
  return own;
}
