/** Returning Shot Visor: a shot that would end turns round once and flies back to the player. */
import type { Entity } from 'koota';
import { cellAt } from '../../../world/nav';
import { Body, Position, type ProjectileKind } from '../../../world/traits';
import { emit, must, type ProjectileExtra, type SimInternal } from '../../internal';
import { TRADEOFF_RULES } from './tuning.data';

const RULE = TRADEOFF_RULES.channel;
const STEPS_PER_SECOND = 60;

interface Flight {
  readonly damage: number;
  readonly pierce: number;
  back: boolean;
}
interface Point {
  x: number;
  z: number;
}

/** Shots the relic took hold of. A shot without an entry flies as usual. */
const flights = new WeakMap<ProjectileExtra, Flight>();

/** Damage of the running pass. Takes hold of a new weapon shot while the relic is worn. */
export function passDamage(
  sim: SimInternal,
  ex: ProjectileExtra | undefined,
  kind: ProjectileKind,
  damage: number,
): number {
  if (!ex || !sim.p.effects.has('dead_channel') || flights.has(ex)) return damage;
  // Enemy shots that a skill sent back are no shots of the weapon.
  if (kind !== 'round' && kind !== 'pellet') return damage;
  const share = damage * RULE.share;
  flights.set(ex, { damage: share, pierce: ex.pierce, back: false });
  return share;
}

export const isReturning = (ex: ProjectileExtra | undefined): boolean =>
  ex !== undefined && flights.get(ex)?.back === true;

/** Points `vel` from `pos` at the player and returns the distance to them. */
function headHome(sim: SimInternal, pos: Point, vel: Point): number {
  const home = must(must(sim.player).get(Position));
  const dx = home.x - pos.x;
  const dz = home.z - pos.z;
  const d = Math.hypot(dx, dz);
  const speed = Math.hypot(vel.x, vel.z);
  if (d > 1e-6) {
    vel.x = (dx / d) * speed;
    vel.z = (dz / d) * speed;
  }
  return d;
}

/** One step of the way back: keeps to the player. True when the shot has arrived. */
export function steerBack(sim: SimInternal, pos: Point, vel: Point): boolean {
  return headHome(sim, pos, vel) <= RULE.arrive;
}

/** A shot of the player ends here. Returns the way back, or null when it has none. Changes `pos` and `vel`. */
export function turnBack(
  sim: SimInternal,
  ex: ProjectileExtra | undefined,
  pos: Point,
  vel: Point,
): { damage: number; ttl: number } | null {
  const flight = ex && flights.get(ex);
  if (!ex || !flight || flight.back || !sim.player) return null;
  const far = headHome(sim, pos, vel);
  if (far <= RULE.arrive) return null;
  const speed = Math.hypot(vel.x, vel.z) || 1;
  // Out of the wall or the crate it ended in.
  for (let i = 0; i < 4 && sim.nav.walk[cellAt(sim.nav, pos.x, pos.z)] !== 1; i++) {
    pos.x += (vel.x / speed) * 0.25;
    pos.z += (vel.z / speed) * 0.25;
  }
  flight.back = true;
  ex.pierce = flight.pierce;
  // The enemy it was spent on is not struck a second time from the inside.
  const last = ex.hits.at(-1);
  ex.hits = last !== undefined && touches(sim, last, pos) ? [last] : [];
  ex.provingHits = ex.provingHits?.slice(-1);
  if (!sim.events.some((ev) => ev.type === 'relic' && ev.effect === 'dead_channel')) {
    const home = must(sim.player.get(Position));
    const line = { x: home.x, z: home.z };
    emit(sim, { type: 'relic', effect: 'dead_channel', x: pos.x, z: pos.z, radius: 0.5, line });
  }
  return { damage: flight.damage, ttl: Math.ceil((far / speed) * STEPS_PER_SECOND) + RULE.spareSteps };
}

function touches(sim: SimInternal, e: Entity, pos: Point): boolean {
  const p = sim.world.has(e) ? e.get(Position) : undefined;
  return p !== undefined && Math.hypot(p.x - pos.x, p.z - pos.z) <= (e.get(Body)?.radius ?? 0) + 0.8;
}
