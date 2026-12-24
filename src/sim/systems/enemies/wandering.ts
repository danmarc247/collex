/** Sleeping packs stroll around their places. Spec: seeded-wander-steering. */
import type { Entity } from 'koota';
import type { RoomPackMemberState } from '../../ai/enemyRoaming';
import { createWanderer, holdWanderer, stepWanderer, type Wanderer } from '../../ai/wander';
import { roomAt, roomInMetres } from '../../level';
import { walkable } from '../../nav';
import { createRng, deriveSeed } from '../../rng';
import { ENEMY } from '../../tuning';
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

/** Near the player nobody strolls. */
const isQuiet = (at: Spot, player: Spot | null): boolean =>
  player !== null && Math.hypot(player.x - at.x, player.z - at.z) < ENEMY.wakeRange + PACK_WANDER.quiet;

/** Moves the place in the room a sleeping member goes to; `stepRoomPack` leads it there. */
export function wanderHome(
  sim: SimInternal,
  e: Entity,
  m: RoomPackMemberState,
  player: Spot | null,
): RoomPackMemberState {
  const map = wanderers.ensure(sim.world);
  let own = map.get(e);
  if (own === undefined) {
    own = createPackWanderer(sim, e, m);
    map.set(e, own);
  }
  const { x, z } = m.position;
  if (!own || isQuiet(m.position, player)) return m;
  const { point, isFree } = own;
  if (point.walking && Math.hypot(point.x - x, point.z - z) > PACK_WANDER.heldUp) {
    holdWanderer(point, x, z);
  } else {
    const speed = Math.min(PACK_WANDER.maxSpeed, m.moveSpeed * PACK_WANDER.speedShare);
    stepWanderer(point, { leash: PACK_WANDER.leash, speed }, isFree);
  }
  const homeX = point.x - m.roomCenter.x;
  const homeZ = point.z - m.roomCenter.z;
  if (homeX === m.homeOffset.x && homeZ === m.homeOffset.z) return m;
  return { ...m, homeOffset: { x: homeX, z: homeZ } };
}

/** A member near the player stands still, whatever the spacing of its pack asks for. */
export function standQuiet(m: RoomPackMemberState, player: Spot | null): RoomPackMemberState {
  return isQuiet(m.position, player) ? { ...m, velocity: { x: 0, z: 0 } } : m;
}
