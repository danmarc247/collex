/**
 * Floor hazards of the six zones of Sectors IV and V. All share one pattern: a circle along the route
 * that is idle, warns, then takes effect; each zone has its own effect. The floor always stays
 * walkable. Design: `openspec/changes/sector4-hub-and-bleached-space/design.md`, "Zone hazards".
 */
import { hexToWorld, worldToHex } from '../core';
import { routeRooms } from '../level';
import { lineOfSight, walkable } from '../world/nav';
import type { Sim } from '../world/sim';
import { Body, Health, Player, Position } from '../world/traits';
import { applyAilmentBuildup } from './ailments';
import { hurtPlayer } from './combat';
import { registerCombatHooks } from './combatHooks';
import { hazardCause } from './damageCause';
import { must, run, type SimInternal } from './internal';

/**
 * Active in regular campaign play across all six Sector IV–V zones (Collex-c0zf.3).
 * Reviews and tests can still switch hazards on or off per world with `setLateZoneHazards`.
 */
export const LATE_ZONE_HAZARDS_IN_PLAY = true;

export type LateHazardKind =
  | 'glare_flash'
  | 'drafting_grid'
  | 'cryo_field'
  | 'overloaded_floor'
  | 'ring_beam'
  | 'synaptic_surge'
  | 'power_cut';

export interface LateHazardSpec {
  readonly kind: LateHazardKind;
  readonly radius: number;
  readonly idleSteps: number;
  /** At least 45 steps, so the player can always leave. */
  readonly warnSteps: number;
  readonly activeSteps: number;
  /** Damage of one hit as a share of the player's maximum health, before armour. */
  readonly damageShare: number;
}

export const LATE_HAZARDS: Readonly<Record<string, LateHazardSpec>> = {
  white_void: spec('glare_flash', 4.5, 210, 60, 1, 0.14),
  schematic_vellum: spec('drafting_grid', 5, 180, 75, 1, 0.14),
  frost_monolith: spec('cryo_field', 4.5, 180, 60, 120, 0),
  splintered_web: spec('overloaded_floor', 3, 120, 45, 180, 0.14),
  astrolabe_abyss: spec('ring_beam', 6, 180, 60, 60, 0.12),
  synaptic_cortex: spec('synaptic_surge', 4, 210, 50, 45, 0.04),
};

function spec(
  kind: LateHazardKind,
  radius: number,
  idleSteps: number,
  warnSteps: number,
  activeSteps: number,
  damageShare: number,
): LateHazardSpec {
  return { kind, radius, idleSteps, warnSteps, activeSteps, damageShare };
}

export const LATE_HAZARD_TUNING = {
  max: 10,
  /** Metres kept free between a circle's edge and the start, the exit and every station. */
  clearance: 5,
  /** Smallest share of a circle that has to be floor. */
  minFloorShare: 0.75,
  /** Side of a square of the drafting grid. */
  gridSquare: 2,
  glareBurn: 35,
  surgePulses: 3,
  surgeShock: 25,
  /** Chill per step in a cryo field; a full meter takes about 1.3 s. */
  chillPerStep: 1.6,
  brokenFloorSlow: 0.45,
  /** Half width of the ring beam. */
  ringHalfWidth: 0.35,
} as const;

export interface LateHazard {
  readonly x: number;
  readonly z: number;
  readonly room: number;
  phase: 'idle' | 'warning' | 'active';
  /** Steps since the phase began. */
  steps: number;
  /** Cycles finished; the drafting grid swaps its squares with it. */
  cycle: number;
  /** The hazard already hit in this cycle. */
  hit: boolean;
}

export interface LateZoneHazards {
  readonly level: Sim['level'];
  readonly spec: LateHazardSpec;
  readonly hazards: LateHazard[];
}

const byWorld = new WeakMap<object, LateZoneHazards>();
const switched = new WeakMap<object, boolean>();

/** Switches the hazards of one world on or off, whatever the game's setting is. */
export function setLateZoneHazards(sim: Sim, on: boolean): void {
  switched.set(sim.world, on);
}

/** Hazards of the current zone, or undefined when there are none. For the view, the HUD and tests. */
export function readLateZoneHazards(sim: Sim): LateZoneHazards | undefined {
  const s = byWorld.get(sim.world);
  return s?.level === sim.level ? s : undefined;
}

/** True on the squares of a drafting grid that hit in this cycle; the others are cover. */
export function isMarkedSquare(h: LateHazard, x: number, z: number): boolean {
  const size = LATE_HAZARD_TUNING.gridSquare;
  const n = Math.floor((x - h.x) / size) + Math.floor((z - h.z) / size) + h.cycle;
  return Math.abs(n) % 2 === 1;
}

/** Radius of a ring beam in its current step. */
export function ringRadius(spec: LateHazardSpec, h: LateHazard): number {
  return (spec.radius * (h.steps + 1)) / spec.activeSteps;
}

/** Share of a circle that is floor, 0 to 1. */
export function floorShare(sim: SimInternal, x: number, z: number, radius: number): number {
  let floor = 0;
  let all = 0;
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dz = -radius; dz <= radius; dz++) {
      if (Math.hypot(dx, dz) > radius) continue;
      all++;
      if (walkable(sim.nav, x + dx, z + dz)) floor++;
    }
  }
  return all === 0 ? 0 : floor / all;
}

/** One circle per room of the route, where the room has space for it. No random draw. */
export function placeLateHazards(sim: Sim, radius: number): { x: number; z: number; room: number }[] {
  const s = sim as SimInternal;
  const { level } = s;
  const roomAt = (p: { x: number; z: number }) => {
    const { col, row } = worldToHex(p.x, p.z);
    return level.rooms.findIndex((r) => col >= r.x && col < r.x + r.w && row >= r.y && row < r.y + r.h);
  };
  const from = roomAt(level.start);
  // Clearing can move the gate before this system runs. The route still ends in the original room.
  const end = level.rooms.findIndex((r) => r.kind === 'exit');
  const to = end >= 0 ? end : roomAt(level.exit);
  if (from < 0 || to < 0) return [];
  const ids = level.rooms.map((r) => r.id);
  const route = routeRooms(Math.max(...ids) + 1, level.links, ids[from] ?? 0, ids[to] ?? 0);
  const free = [level.start, level.exit, ...level.stations, ...(level.point ? [level.point] : [])];
  const spots: { x: number; z: number; room: number }[] = [];
  for (const id of route) {
    const room = level.rooms[ids.indexOf(id)];
    if (!room || id === ids[from] || id === ids[to]) continue;
    let best: { x: number; z: number; score: number } | null = null;
    // The best of a few spots around the middle; the first wins a tie.
    const mid = hexToWorld(room.x + (room.w >> 1), room.y + (room.h >> 1));
    for (const [dx, dz] of [
      [0, 0],
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ] as const) {
      const x = mid.x + dx;
      const z = mid.z + dz;
      if (!walkable(s.nav, x, z)) continue;
      const clear = radius + LATE_HAZARD_TUNING.clearance;
      if (free.some((p) => Math.hypot(p.x - x, p.z - z) < clear)) continue;
      const score = floorShare(s, x, z, radius);
      if (score >= LATE_HAZARD_TUNING.minFloorShare && (!best || score > best.score)) best = { x, z, score };
    }
    if (best) spots.push({ x: best.x, z: best.z, room: id });
  }
  // A long route keeps circles over its whole length.
  const n = Math.min(spots.length, LATE_HAZARD_TUNING.max);
  return Array.from({ length: n }, (_, i) => must(spots[Math.floor((i * spots.length) / n)]));
}

/** `addChill` fills the zone's chill meter; only Sector IV has one. */
export function stepLateZoneHazards(simIn: Sim, addChill?: (amount: number) => void): void {
  const sim = simIn as SimInternal;
  const spec = LATE_HAZARDS[sim.level.tilesetId ?? ''];
  if (!spec || !(switched.get(sim.world) ?? LATE_ZONE_HAZARDS_IN_PLAY)) {
    byWorld.delete(sim.world);
    return;
  }
  let s = readLateZoneHazards(sim);
  if (!s) {
    s = {
      level: sim.level,
      spec,
      hazards: placeLateHazards(sim, spec.radius).map((spot, i) => ({
        ...spot,
        phase: 'idle',
        // neighbours do not go off together
        steps: (i * 67) % spec.idleSteps,
        cycle: 0,
        hit: false,
      })),
    };
    byWorld.set(sim.world, s);
  }
  if (run(sim.world).flow === 'dead') return;
  for (const h of s.hazards) stepHazard(sim, spec, h, addChill);
}

function stepHazard(
  sim: SimInternal,
  spec: LateHazardSpec,
  h: LateHazard,
  addChill: ((amount: number) => void) | undefined,
): void {
  const pp = sim.player?.get(Position);
  const inside = pp !== undefined && Math.hypot(pp.x - h.x, pp.z - h.z) <= spec.radius;
  if (h.phase === 'idle') {
    h.steps++;
    if (h.steps < spec.idleSteps) return;
    // An overloaded floor waits for somebody to step on it.
    if (spec.kind === 'overloaded_floor' && !inside) return;
    enter(h, 'warning');
    return;
  }
  if (h.phase === 'warning') {
    if (++h.steps < spec.warnSteps) return;
    enter(h, 'active');
  }
  if (pp) applyEffect(sim, spec, h, pp, inside, addChill);
  if (++h.steps < spec.activeSteps) return;
  enter(h, 'idle');
  h.cycle++;
  h.hit = false;
}

function enter(h: LateHazard, phase: LateHazard['phase']): void {
  h.phase = phase;
  h.steps = 0;
}

function applyEffect(
  sim: SimInternal,
  spec: LateHazardSpec,
  h: LateHazard,
  pp: { x: number; z: number },
  inside: boolean,
  addChill: ((amount: number) => void) | undefined,
): void {
  if (!inside && spec.kind !== 'ring_beam') return;
  const T = LATE_HAZARD_TUNING;
  const dodging = (sim.player?.get(Player)?.iframes ?? 0) > 0;
  const hurt = () =>
    hurtPlayer(sim, must(sim.player?.get(Health)).max * spec.damageShare, h.x, h.z, 0, null, {
      cause: hazardCause(spec.kind),
    });
  switch (spec.kind) {
    case 'glare_flash':
      if (!lineOfSight(sim.nav, sim.level, h.x, h.z, pp.x, pp.z)) return;
      if (hurt()) applyAilmentBuildup(sim, 'burn', T.glareBurn, spec.kind);
      return;
    case 'drafting_grid':
      if (isMarkedSquare(h, pp.x, pp.z)) hurt();
      return;
    case 'cryo_field':
      if (!dodging) addChill?.(T.chillPerStep);
      return;
    case 'overloaded_floor':
      // the break itself hits; afterwards the ground is only slow
      if (h.steps === 0) hurt();
      return;
    case 'ring_beam': {
      const radius = sim.player?.get(Body)?.radius ?? 0.4;
      const gap = Math.abs(Math.hypot(pp.x - h.x, pp.z - h.z) - ringRadius(spec, h));
      if (!h.hit && gap <= T.ringHalfWidth + radius) h.hit = hurt();
      return;
    }
    // Not a hazard of a Zone: replayContracts/blackout.ts runs it.
    case 'power_cut':
      return;
    case 'synaptic_surge':
      if (h.steps % Math.ceil(spec.activeSteps / T.surgePulses) !== 0) return;
      if (hurt()) applyAilmentBuildup(sim, 'shock', T.surgeShock, spec.kind);
      return;
  }
}

registerCombatHooks({
  playerMoveMult(sim) {
    const s = readLateZoneHazards(sim);
    const pp = sim.player?.get(Position);
    if (!s || !pp || s.spec.kind !== 'overloaded_floor') return 1;
    const slow = s.hazards.some(
      (h) => h.phase === 'active' && Math.hypot(pp.x - h.x, pp.z - h.z) <= s.spec.radius,
    );
    return slow ? 1 - LATE_HAZARD_TUNING.brokenFloorSlow : 1;
  },
});
