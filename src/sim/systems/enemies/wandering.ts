/** Sleeping packs stroll around their places. Spec: seeded-wander-steering. */
import type { Entity } from 'koota';
import {
  createWanderer,
  holdWanderer,
  type RoomPackMemberState,
  stepWanderer,
  type Wanderer,
} from '../../ai';
import { createRng, deriveSeed } from '../../core';
import { roomAt, roomInMetres } from '../../level';
import { ENEMY } from '../../tuning';
import { walkable } from '../../world/nav';
import { createEnemyMap } from '../enemyMap';
import type { SimInternal } from '../internal';
import { isFixed } from '../supportRoles';
import { ID_MASK } from './shared';

export const PACK_WANDER = {
  leash: 1.5,
  /** Strolling speed as a share of the member's walking speed, and its limit in m/s. */
  speedShare: 0.4,
  maxSpeed: 0.7,
  /** Doors lie at the edge of a room. */
  edge: 1.5,
  /** Free ground around the point, for the widest body of a pack. */
  clearance: 0.8,
  /** Farther from the point than this, the member is held up and starts again where it stands. */
  heldUp: 1.2,
  /** Metres beyond the wake range in which nobody strolls: only the player's own steps wake a pack. */
  quiet: 2,
} as const;

/** The room a member may stroll in, already without its edges. */
interface Ground {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}
interface PackWanderer {
  readonly point: Wanderer;
  readonly isFree: (x: number, z: number) => boolean;
}

const wanderers = createEnemyMap<PackWanderer | null>();

/** Null: this member stays where the level put it. */
export const wanderPointOf = (sim: SimInternal, e: Entity): Wanderer | null =>
  wanderers.get(sim.world)?.get(e)?.point ?? null;

function createPackWanderer(sim: SimInternal, e: Entity, m: RoomPackMemberState): PackWanderer | null {
  if (isFixed(sim.world, e) || m.packId === sim.level.point?.pack) return null;
  const x = m.roomCenter.x + m.homeOffset.x;
  const z = m.roomCenter.z + m.homeOffset.z;
  const room = roomAt(sim.level.rooms, x, z);
  if (!room) return null;
  const area = roomInMetres(room);
  const { edge, clearance: c } = PACK_WANDER;
  const ground: Ground = {
    minX: area.x - area.w / 2 + edge,
    maxX: area.x + area.w / 2 - edge,
    minZ: area.z - area.h / 2 + edge,
    maxZ: area.z + area.h / 2 - edge,
  };
  const isFree = (px: number, pz: number) =>
    px >= ground.minX &&
    px <= ground.maxX &&
    pz >= ground.minZ &&
    pz <= ground.maxZ &&
    // Read from the sim each time: a broken prop opens its cell.
    walkable(sim.nav, px, pz) &&
    walkable(sim.nav, px + c, pz) &&
    walkable(sim.nav, px - c, pz) &&
    walkable(sim.nav, px, pz + c) &&
    walkable(sim.nav, px, pz - c);
  const rng = createRng(deriveSeed(sim.level.seed, `wander:${(e as number) & ID_MASK}`));
  return { point: createWanderer(rng, x, z), isFree };
}

type Spot = { readonly x: number; readonly z: number };
type MutableSpot = { x: number; z: number };

const QUIET_LIMIT = ENEMY.wakeRange + PACK_WANDER.quiet;
const QUIET_LIMIT_SQ = QUIET_LIMIT * QUIET_LIMIT;
const QUIET_BRAKE_LIMIT = QUIET_LIMIT + 0.1;
const QUIET_BRAKE_LIMIT_SQ = QUIET_BRAKE_LIMIT * QUIET_BRAKE_LIMIT;
const wanderLimits = { leash: PACK_WANDER.leash, speed: 0 };

/** Allow 10 cm of braking travel before a quiet member can start strolling again. */
export const isQuiet = (at: Spot, player: Spot | null, braking = false): boolean => {
  if (player === null) return false;
  const dx = player.x - at.x;
  const dz = player.z - at.z;
  return dx * dx + dz * dz < (braking ? QUIET_BRAKE_LIMIT_SQ : QUIET_LIMIT_SQ);
};

/** Moves the place in the room a sleeping member goes to, in `m` itself; `stepRoomPack` leads it there. */
export function wanderHome(
  sim: SimInternal,
  e: Entity,
  m: RoomPackMemberState & { homeOffset: Spot },
  player: Spot | null,
  quiet = isQuiet(m.position, player),
): RoomPackMemberState {
  const map = wanderers.ensure(sim.world);
  let own = map.get(e);
  if (own === undefined) {
    own = createPackWanderer(sim, e, m);
    map.set(e, own);
  }
  const { x, z } = m.position;
  if (!own || quiet) return m;
  const { point, isFree } = own;
  if (point.walking && Math.hypot(point.x - x, point.z - z) > PACK_WANDER.heldUp) {
    holdWanderer(point, x, z);
  } else {
    wanderLimits.speed = Math.min(PACK_WANDER.maxSpeed, m.moveSpeed * PACK_WANDER.speedShare);
    stepWanderer(point, wanderLimits, isFree);
  }
  const homeX = point.x - m.roomCenter.x;
  const homeZ = point.z - m.roomCenter.z;
  const offset = m.homeOffset as MutableSpot;
  if (homeX === offset.x && homeZ === offset.z) return m;
  offset.x = homeX;
  offset.z = homeZ;
  return m;
}
