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
import { cellAt } from '../../world/nav';
import { Facing, Position } from '../../world/traits';
import { getEnemyLiveState } from '../combat';
import { createEnemyMap } from '../enemyMap';
import { type EnemyExtra, must, type SimInternal } from '../internal';
import { enemyColumns, readEnemy, rowOf } from './columns';
import { type EnemyRec, ID_MASK, STEP_S } from './shared';
import { enemyStatsOf } from './species';
import { isQuiet, wanderHome } from './wandering';

type RoamingEntry =
  | { kind: 'fixed_post'; state: FixedPostState; entrySafe: boolean }
  | { kind: 'small_corridor'; state: SmallCorridorState; entrySafe: boolean }
  | { kind: 'room_pack'; quiet?: boolean; state: RoomPackMemberState; entrySafe: boolean };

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
  fac: { angle: number },
): RoamingEntry {
  const map = getRoamingMap(sim.world);
  const existing = map.get(e);
  if (existing) return existing;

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
        baseHeading: facingToRoamingHeading(fac.angle),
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
          heading: facingToRoamingHeading(fac.angle),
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
          baseHeading: facingToRoamingHeading(fac.angle),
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
        heading: facingToRoamingHeading(fac.angle),
      }),
    };
  }

  map.set(e, created);
  return created;
}

export function stepRoomPacks(sim: SimInternal, list: readonly Entity[], n: number): void {
  const player = sim.player?.get(Position) ?? null;
  const roomPackGroups = new Map<number, Extract<RoamingEntry, { kind: 'room_pack' }>[]>();
  if (n === 0) return;
  const columns = enemyColumns(sim.world);
  const { enemy } = columns;
  for (let i = 0; i < n; i++) {
    const e = list[i] as Entity;
    const row = rowOf(e);
    if (enemy.awake[row] || enemy.state[row] === 'dead') continue;
    const E = readEnemy(columns, row);
    const ex = sim.enemyExtra.get(e);
    if (!ex) continue;
    const pos = must(e.get(Position));
    const fac = must(e.get(Facing));
    const stats = enemyStatsOf(sim, e, E, getEnemyLiveState(sim.world, e));
    const entry = ensureRoamingEntry(sim, e, E, stats, ex, pos, fac);
    if (entry.kind === 'room_pack') {
      const here = { ...entry.state, position: { x: pos.x, z: pos.z } };
      entry.quiet = isQuiet(pos, player, entry.quiet);
      entry.state = wanderHome(sim, e, here, player, entry.quiet);
      let group = roomPackGroups.get(E.pack);
      if (!group) {
        group = [];
        roomPackGroups.set(E.pack, group);
      }
      group.push(entry);
    }
  }
  for (const group of roomPackGroups.values()) {
    const stepped = stepRoomPack(
      group.map((g) => g.state),
      { playerPos: null },
      STEP_S,
    );
    for (let k = 0; k < group.length; k++) {
      const g = group[k];
      const st = stepped[k];
      if (!g || !st) continue;
      g.state = g.quiet ? { ...st, velocity: { x: 0, z: 0 } } : st;
    }
  }
}
