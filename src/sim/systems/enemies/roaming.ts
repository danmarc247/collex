import type { Entity } from 'koota';
import {
  createFixedPostState,
  createRoomPackMemberState,
  createSmallCorridorState,
  type FixedPostState,
  ROAMING_TUNING,
  type RoomPackMemberState,
  type SmallCorridorState,
  stepRoomPack,
  type Vec2XZ,
} from '../../ai';
import { type Room, roomAt, roomInMetres } from '../../level';
import type { EnemyStats } from '../../tuning';
import { cellAt, isLineClear } from '../../world/nav';
import { Position } from '../../world/traits';
import { getEnemyLiveState } from '../combat';
import { createEnemyMap } from '../enemyMap';
import type { EnemyExtra, SimInternal } from '../internal';
import { enemyColumns, readEnemy, rowOf } from './columns';
import { type EnemyRec, ID_MASK, STEP_S } from './shared';
import { enemyStatsOf } from './species';
import { isQuiet, wanderHome } from './wandering';

/** Where a body stood free of walls without a push; it need not be asked again while it stays there. */
interface Rest {
  x: number;
  z: number;
  walkRevision: number;
}
interface EntryBase {
  readonly entrySafe: boolean;
  rest?: Rest;
}
export type RoamingEntry =
  | (EntryBase & { kind: 'fixed_post'; state: FixedPostState })
  | (EntryBase & { kind: 'small_corridor'; state: SmallCorridorState })
  | (EntryBase & { kind: 'room_pack'; quiet?: boolean; state: RoomPackMemberState });

const getRoamingMap = createEnemyMap<RoamingEntry>().ensure;

export function roamingHeadingToFacing(heading: number): number {
  return Math.atan2(Math.cos(heading), Math.sin(heading));
}

function facingToRoamingHeading(angle: number): number {
  return Math.atan2(Math.cos(angle), Math.sin(angle));
}

function isWalkableCell(sim: SimInternal, x: number, z: number): boolean {
  const c = cellAt(sim.nav, x, z);
  return c >= 0 && sim.nav.walk[c] === 1;
}

function buildCorridorWaypoints(sim: SimInternal, room: Room, pos: Vec2XZ): Vec2XZ[] | null {
  const { x: cx, z: cz, w, h } = roomInMetres(room);
  const horizontal = w >= h;
  const halfSpan = Math.max(2.5, Math.min(6.0, (horizontal ? w : h) * 0.4));
  const a: Vec2XZ = horizontal ? { x: cx - halfSpan, z: cz } : { x: cx, z: cz - halfSpan };
  const b: Vec2XZ = horizontal ? { x: cx + halfSpan, z: cz } : { x: cx, z: cz + halfSpan };
  const start = sim.level.start;
  const safeDist = ROAMING_TUNING.entrySafeBufferM;
  if (
    !isWalkableCell(sim, a.x, a.z) ||
    !isWalkableCell(sim, b.x, b.z) ||
    !isLineClear(sim.nav, a.x, a.z, b.x, b.z) ||
    Math.hypot(a.x - start.x, a.z - start.z) < safeDist ||
    Math.hypot(b.x - start.x, b.z - start.z) < safeDist ||
    Math.hypot(b.x - a.x, b.z - a.z) < 4
  ) {
    return null;
  }
  const dA = Math.hypot(pos.x - a.x, pos.z - a.z);
  const dB = Math.hypot(pos.x - b.x, pos.z - b.z);
  return dA <= dB ? [a, b] : [b, a];
}

export function ensureRoamingEntry(
  sim: SimInternal,
  e: Entity,
  E: EnemyRec,
  S: EnemyStats,
  ex: EnemyExtra,
  pos: { x: number; z: number },
  fac: number | { angle: number },
): RoamingEntry {
  const map = getRoamingMap(sim.world);
  const existing = map.get(e);
  if (existing) return existing;

  const angle = typeof fac === 'number' ? fac : fac.angle;
  const start = sim.level.start;
  const entrySafe = Math.hypot(pos.x - start.x, pos.z - start.z) >= ROAMING_TUNING.entrySafeBufferM;
  const room = roomAt(sim.level.rooms, pos.x, pos.z);

  let created: RoamingEntry;
  if (
    ex.guard ||
    E.kind === 'understudy' ||
    !room ||
    room.kind === 'elite' ||
    room.kind === 'boss' ||
    room.kind === 'start' ||
    room.kind === 'exit' ||
    room.kind === 'vendor'
  ) {
    created = {
      kind: 'fixed_post',
      entrySafe,
      state: createFixedPostState({
        anchor: { x: pos.x, z: pos.z },
        baseHeading: facingToRoamingHeading(angle),
        moveSpeed: Math.max(0.5, S.speed * 0.5),
        returnSpeed: Math.max(0.5, S.speed * 0.45),
      }),
    };
  } else if (room.kind === 'corridor') {
    const waypoints = buildCorridorWaypoints(sim, room, pos);
    if (waypoints) {
      created = {
        kind: 'small_corridor',
        entrySafe,
        state: createSmallCorridorState({
          waypoints,
          position: { x: pos.x, z: pos.z },
          heading: facingToRoamingHeading(angle),
          moveSpeed: Math.max(0.5, S.speed * 0.55),
          validateSpan: false,
        }),
      };
    } else {
      created = {
        kind: 'fixed_post',
        entrySafe,
        state: createFixedPostState({
          anchor: { x: pos.x, z: pos.z },
          baseHeading: facingToRoamingHeading(angle),
          moveSpeed: Math.max(0.5, S.speed * 0.5),
          returnSpeed: Math.max(0.5, S.speed * 0.45),
        }),
      };
    }
  } else {
    const area = roomInMetres(room);
    const roomRadiusM = Math.max(2, Math.min(area.w, area.h) * 0.42);
    created = {
      kind: 'room_pack',
      entrySafe,
      state: createRoomPackMemberState({
        id: String((e as number) & ID_MASK),
        packId: E.pack,
        roomCenter: { x: area.x, z: area.z },
        roomRadiusM,
        position: { x: pos.x, z: pos.z },
        territorialSpacingM: Math.min(
          ROAMING_TUNING.roomPackDefaultSpacingM,
          Math.max(1.2, roomRadiusM * 0.6),
        ),
        moveSpeed: Math.max(0.5, S.speed * 0.45),
        aggroSpeed: Math.max(0.5, S.speed),
        heading: facingToRoamingHeading(angle),
      }),
    };
  }

  map.set(e, created);
  return created;
}

type RoomPackEntry = Extract<RoamingEntry, { kind: 'room_pack' }>;
interface PackGroup {
  readonly entries: RoomPackEntry[];
  readonly states: RoomPackMemberState[];
}

/* Groups of the current step. The lists are used again; `groupOf` says which of them are in use. */
const groupOf = new Map<number, PackGroup>();
const spareGroups: PackGroup[] = [];

function join(pack: number, entry: RoomPackEntry): void {
  let group = groupOf.get(pack);
  if (!group) {
    group = spareGroups.pop() ?? { entries: [], states: [] };
    groupOf.set(pack, group);
  }
  group.entries.push(entry);
  group.states.push(entry.state);
}

const at = { x: 0, z: 0 };

/** Leads the sleeping room packs of this step. Their members move in `stepAsleep`. */
export function stepRoomPacks(
  sim: SimInternal,
  list: readonly Entity[],
  n: number,
  awakeCount?: number,
): void {
  if (n === 0 || (awakeCount !== undefined && awakeCount >= n)) return;
  const columns = enemyColumns(sim.world);
  const { enemy, position, facing } = columns;
  let firstSleeper = -1;
  for (let i = 0; i < n; i++) {
    const row = rowOf(list[i] as Entity);
    if (!enemy.awake[row] && enemy.state[row] !== 'dead') {
      firstSleeper = i;
      break;
    }
  }
  if (firstSleeper < 0) return;
  const player = sim.player?.get(Position) ?? null;
  const map = getRoamingMap(sim.world);
  for (let i = firstSleeper; i < n; i++) {
    const e = list[i] as Entity;
    const row = rowOf(e);
    if (enemy.awake[row] || enemy.state[row] === 'dead') continue;
    const ex = sim.enemyExtra.get(e);
    if (!ex) continue;
    at.x = position.x[row] as number;
    at.z = position.z[row] as number;
    let entry = map.get(e);
    if (!entry) {
      const E = readEnemy(columns, row);
      const stats = enemyStatsOf(sim, e, E, getEnemyLiveState(sim.world, e));
      entry = ensureRoamingEntry(sim, e, E, stats, ex, at, facing.angle[row] as number);
    }
    if (entry.kind !== 'room_pack') continue;
    placeAt(entry.state, at);
    entry.quiet = isQuiet(at, player, entry.quiet);
    entry.state = wanderHome(sim, e, entry.state, player, entry.quiet);
    join(enemy.pack[row] as number, entry);
  }
  if (groupOf.size === 0) return;
  for (const group of groupOf.values()) {
    stepRoomPack(group.states, NOBODY, STEP_S, true);
    // A quiet member only turns.
    for (const { quiet, state } of group.entries) if (quiet) stop(state);
    group.entries.length = 0;
    group.states.length = 0;
    spareGroups.push(group);
  }
  groupOf.clear();
}

const NOBODY = { playerPos: null } as const;

/** Entries own their states, so the position of the body is written into them. */
export function placeAt(state: { readonly position: { x: number; z: number } }, at: Vec2XZ): void {
  state.position.x = at.x;
  state.position.z = at.z;
}

function stop(state: { readonly velocity: { x: number; z: number } }): void {
  state.velocity.x = 0;
  state.velocity.z = 0;
}
