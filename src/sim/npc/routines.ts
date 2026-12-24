import { createWanderer, stepWanderer } from '../ai/wander';
import type { Point, Route } from '../level/hubs/npcRoutes';
import { createRng, deriveSeed } from '../rng';
import { createSense } from './perception';

type Walker = Point & { facingYaw: number };
const stride = 1.4 / 60;
export const shiftStep = (tick: number) => tick % 21600;
export function blockAt(role: string, tick: number) {
  const t = shiftStep(tick);
  if (t < 9000) return 'console';
  if (t < 10800) return role === 'quartermaster' ? 'walk' : 'console';
  if (t < 18000) return role === 'optics_tech' ? 'walk' : 'console';
  if (t < 19800) return role === 'telemetry_archivist' ? 'walk' : 'break';
  return role === 'telemetry_archivist' && t < 20700 ? 'break' : 'console';
}
export function face(actor: Walker, yaw: number, from = actor.facingYaw) {
  const d = yaw - from;
  actor.facingYaw = from + Math.max(-0.1, Math.min(0.1, Math.atan2(Math.sin(d), Math.cos(d))));
}
export function move(actor: Walker, p: Point) {
  const dx = p.x - actor.x,
    dz = p.z - actor.z,
    d = Math.hypot(dx, dz);
  if (d > 0) face(actor, Math.atan2(dx, dz));
  if (d <= stride) {
    actor.x = p.x;
    actor.z = p.z;
    return true;
  }
  actor.x += (dx * stride) / d;
  actor.z += (dz * stride) / d;
  return false;
}
export function createRoute(route: Route) {
  return { ...route, cursor: 0, waiting: 0, returning: false, away: false, block: 'console' };
}
export type Routine = ReturnType<typeof createRoute>;
export function advanceOperator(
  op: Walker & { id: string },
  r: Routine,
  tick: number,
  x: number,
  z: number,
  panel?: string | null,
) {
  const block = blockAt(op.id, tick);
  const d = Math.hypot(x - r.station.x, z - r.station.z);
  if (d <= 8 || panel === r.station.kind) r.waiting = 60;
  else if (r.waiting > 0) r.waiting = d > 12 ? r.waiting - 1 : 60;
  if (block !== r.block) {
    r.cursor = 0;
    r.block = block;
  }
  const t = shiftStep(tick);
  const end = op.id === 'quartermaster' ? 10800 : op.id === 'optics_tech' ? 18000 : 19800;
  if (block === 'console' || r.waiting > 0 || (block === 'walk' && t >= end - 220)) r.returning = true;
  if (r.returning) {
    r.away = !move(op, r.home);
    r.cursor = 0;
    r.returning = r.away;
    return;
  }
  r.away = true;
  const target = block === 'break' ? r.rest : r.walk[r.cursor];
  if (target && move(op, target) && block === 'walk') r.cursor++;
}
/** Bystanders stroll around their place at walking speed. */
export const CREW_WANDER = { leash: 1.2, speed: 1.4 } as const;
/**
 * A bystander stands still for a player it sees this close, in metres. Its place lies 4 m from the entrance and it
 * strolls 1.2 m around it, so a player who only stands at the entrance stops nobody.
 */
const TALK_RANGE = 2.5;

export function createCrew(seed: number, start: Point) {
  const roles = ['sweeper', 'courier', 'smoker'] as const;
  return Array.from({ length: 2 + (((seed % 3) + 3) % 3) }, (_, i) => {
    const role = roles[i % 3] ?? 'sweeper';
    const id = `${role}_${i}`;
    const x = start.x + (i % 2 === 0 ? 3.75 : -3.75);
    const z = start.z + (i < 2 ? 1.5 : -1.5);
    return {
      id,
      role,
      x,
      z,
      facingYaw: 0,
      state: 'walk',
      stroll: createWanderer(createRng(deriveSeed(seed, `wander:${id}`)), x, z),
      sense: createSense(),
    };
  });
}
export type Crew = ReturnType<typeof createCrew>[number];
export function advanceCrew(c: Crew, player: Point, isFree: (x: number, z: number) => boolean) {
  if (c.sense.startle) {
    c.state = 'cower';
    face(c, c.sense.targetYaw);
    return;
  }
  c.state = 'walk';
  if (c.sense.seen && Math.hypot(player.x - c.x, player.z - c.z) <= TALK_RANGE) {
    face(c, c.sense.targetYaw);
    return;
  }
  stepWanderer(c.stroll, CREW_WANDER, isFree);
  move(c, c.stroll);
}
