/** A sleeping enemy: it guards its post, patrols its corridor or strolls with its pack. */
import type { Entity } from 'koota';
import { advanceCorridorPatrol, ROAMING_TUNING, stepFixedPost, type Vec2XZ } from '../../ai';
import { ENEMY, type EnemyStats } from '../../tuning';
import { Paint } from '../../world/events';
import type { EnemyLiveState } from '../combat';
import { type EnemyExtra, type SimInternal, turnToward } from '../internal';
import { shieldTurn } from '../supportRoles';
import type { EnemyColumns } from './columns';
import { type Ground, moveBody, paintUnder, standsStill } from './moveBody';
import { ensureRoamingEntry, placeAt, type RoamingEntry, roamingHeadingToFacing } from './roaming';
import { type EnemyRec, STEP_S } from './shared';

const NO_TARGET = { target: null } as const;

/* Scratch of one call, used again for every sleeper. */
const pos = { x: 0, z: 0 };
const vel = { x: 0, z: 0 };
const want = { x: 0, z: 0 };

/** Advances the routine and returns where it leads: its velocity and heading. */
function stepRoutine(entry: RoamingEntry): { velocity: Vec2XZ; heading: number } {
  // The pack was led as a whole, in `stepRoomPacks`.
  if (entry.kind === 'room_pack') return entry.state;
  placeAt(entry.state, pos);
  if (entry.kind === 'fixed_post') stepFixedPost(entry.state, NO_TARGET, STEP_S, entry.state);
  else advanceCorridorPatrol(entry.state, STEP_S);
  return entry.state;
}

/** Turns a wish that leads into the entrance area of the floor, where nobody may wait for the player. */
function keepFromEntrance(sim: SimInternal): void {
  const sx = pos.x - sim.level.start.x;
  const sz = pos.z - sim.level.start.z;
  const sd = Math.hypot(sx, sz);
  if (sd > ROAMING_TUNING.entrySafeBufferM + 0.5 || sd <= 1e-5) return;
  const nx = sx / sd;
  const nz = sz / sd;
  const inward = want.x * -nx + want.z * -nz;
  if (inward <= 0) return;
  want.x += nx * inward;
  want.z += nz * inward;
}

/** True when a body that neither moves nor wants to was already found clear of the walls at this place. */
function restsHere(sim: SimInternal, entry: RoamingEntry): boolean {
  const { rest } = entry;
  return (
    rest !== undefined &&
    rest.x === pos.x &&
    rest.z === pos.z &&
    rest.walkRevision === (sim.nav.walkRevision ?? 0)
  );
}

function noteRest(sim: SimInternal, entry: RoamingEntry): void {
  entry.rest ??= { x: 0, z: 0, walkRevision: 0 };
  entry.rest.x = pos.x;
  entry.rest.z = pos.z;
  entry.rest.walkRevision = sim.nav.walkRevision ?? 0;
}

/** Runs one step of a living sleeper and writes it back. */
export function stepAsleep(
  sim: SimInternal,
  e: Entity,
  columns: EnemyColumns,
  row: number,
  E: EnemyRec,
  S: EnemyStats,
  ex: EnemyExtra,
  radius: number,
  live: EnemyLiveState | undefined,
  ground: Ground,
): void {
  const { position, velocity, facing } = columns;
  pos.x = position.x[row] as number;
  pos.z = position.z[row] as number;
  vel.x = velocity.x[row] as number;
  vel.z = velocity.z[row] as number;
  const angle = facing.angle[row] as number;

  const entry = ensureRoamingEntry(sim, e, E, S, ex, pos, angle);
  const way = stepRoutine(entry);
  if (entry.kind === 'room_pack' && entry.quiet) {
    vel.x *= 0.5;
    vel.z *= 0.5;
  }
  const wx = way.velocity.x;
  const wz = way.velocity.z;
  if (wx === 0 && wz === 0) {
    want.x = 0;
    want.z = 0;
  } else {
    const walk = Math.max(0.1, S.speed);
    want.x = wx / walk;
    want.z = wz / walk;
    const wish = Math.hypot(want.x, want.z);
    if (wish > 1) {
      want.x /= wish;
      want.z /= wish;
    }
    if (entry.entrySafe) keepFromEntrance(sim);
  }
  let still = want.x === 0 && want.z === 0 && vel.x === 0 && vel.z === 0;
  if (!still && standsStill(sim, e, E.state, E.kind)) {
    want.x = 0;
    want.z = 0;
    vel.x *= 0.5;
    vel.z *= 0.5;
    still = vel.x === 0 && vel.z === 0;
  }

  const resting = still && restsHere(sim, entry);
  const targetFacing = roamingHeadingToFacing(way.heading);
  if (resting && angle === targetFacing) {
    columns.enemy.speed[row] = 0;
    return;
  }

  const paint = paintUnder(ground, S, pos);
  if (resting) columns.enemy.speed[row] = 0;
  else {
    const top = S.speed * (live?.affixSpeedMult ?? 1);
    const speed = moveBody(sim, ground, paint, E.kind, radius, pos, vel, want.x, want.z, top);
    if (still && speed === 0) noteRest(sim, entry);
    columns.enemy.speed[row] = speed;
    position.x[row] = pos.x;
    position.z[row] = pos.z;
    velocity.x[row] = vel.x;
    velocity.z[row] = vel.z;
  }

  if (angle !== targetFacing) {
    const shield = shieldTurn(sim, e, E.state);
    const turn = ENEMY.turnRate * (paint === Paint.CYAN ? ENEMY.cyanTurn : 1) * (shield ?? 1);
    facing.angle[row] = turnToward(angle, targetFacing, turn * 0.35);
  }
}
