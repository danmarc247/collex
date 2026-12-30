/**
 * Blackout: circles beside and on the route where the power fails now and then. Each is idle, warns with
 * sixteen lamps lighting up one after another, then surges once. The floor stays walkable, so no circle
 * can close the way, and the warning is long enough to walk out from its middle.
 */
import { createRng, deriveSeed, hexToWorld } from '../../core';
import type { Level } from '../../level';
import { walkable } from '../../world/nav';
import type { Sim } from '../../world/sim';
import { Health, Position } from '../../world/traits';
import { applyAilmentBuildup } from '../ailments';
import { hurtPlayer } from '../combat';
import { hazardCause } from '../damageCause';
import { emit, must, run, type SimInternal } from '../internal';
import {
  floorShare,
  LATE_HAZARD_TUNING,
  LATE_HAZARDS,
  type LateHazard,
  type LateHazardSpec,
  type LateZoneHazards,
  placeLateHazards,
} from '../lateZoneHazards';
import { hasContract } from './active';

export const POWER_CUT: LateHazardSpec = {
  kind: 'power_cut',
  radius: 4,
  idleSteps: 240,
  warnSteps: 75,
  activeSteps: 1,
  damageShare: 0.14,
};

const TUNING = {
  max: 16,
  /** Metres between the edges of two circles, those of the Zone included. */
  gap: 3,
  /** Spots tried in every room. */
  tries: 8,
  shock: 20,
  /** A warning is heard within this many metres. */
  heard: 16,
} as const;

const byWorld = new WeakMap<object, LateZoneHazards>();

/** The circles of the loaded floor, or undefined without this contract. For the view and tests. */
export function readPowerCuts(sim: Sim): LateZoneHazards | undefined {
  const state = byWorld.get(sim.world);
  return state?.level === sim.level ? state : undefined;
}

/** Every circle that is already on the floor: the Zone's own hazards and the slag vents. */
function taken(sim: SimInternal, level: Level): { x: number; z: number; radius: number }[] {
  const zone = LATE_HAZARDS[level.tilesetId ?? ''];
  const own = zone ? placeLateHazards(sim, zone.radius).map((at) => ({ ...at, radius: zone.radius })) : [];
  const vents =
    sim.act2Hazards?.vents.map(({ spec }) => ({ x: spec.x, z: spec.z, radius: spec.radius })) ?? [];
  return [...own, ...vents];
}

function place(sim: SimInternal): LateHazard[] {
  const { level } = sim;
  const { radius } = POWER_CUT;
  const rng = createRng(deriveSeed(level.seed, 'contract:blackout'));
  const calm = [level.start, level.exit, ...level.stations, ...(level.point ? [level.point] : [])];
  const circles = taken(sim, level);
  const out: LateHazard[] = [];
  const rooms = level.rooms.filter((r) => r.kind !== 'start' && r.kind !== 'exit' && r.kind !== 'vendor');
  for (const room of rng.shuffle([...rooms])) {
    if (out.length >= TUNING.max) break;
    for (let i = 0; i < TUNING.tries; i++) {
      const at = hexToWorld(room.x + rng.int(0, room.w - 1), room.y + rng.int(0, room.h - 1));
      if (!walkable(sim.nav, at.x, at.z)) continue;
      const near = (p: { x: number; z: number }, d: number) => Math.hypot(p.x - at.x, p.z - at.z) < d;
      if (calm.some((p) => near(p, radius + LATE_HAZARD_TUNING.clearance))) continue;
      if (circles.some((c) => near(c, radius + c.radius + TUNING.gap))) continue;
      if (floorShare(sim, at.x, at.z, radius) < LATE_HAZARD_TUNING.minFloorShare) continue;
      circles.push({ ...at, radius });
      const steps = rng.int(0, POWER_CUT.idleSteps - 1);
      out.push({ x: at.x, z: at.z, room: room.id, phase: 'idle', steps, cycle: 0, hit: false });
      break;
    }
  }
  return out;
}

function strike(sim: SimInternal, h: LateHazard, at: { x: number; z: number } | undefined): void {
  emit(sim, { type: 'hazard', kind: 'power_surge', x: h.x, z: h.z, radius: POWER_CUT.radius });
  if (!at || Math.hypot(at.x - h.x, at.z - h.z) > POWER_CUT.radius) return;
  const damage = must(sim.player?.get(Health)).max * POWER_CUT.damageShare;
  if (hurtPlayer(sim, damage, h.x, h.z, 0, null, { cause: hazardCause(POWER_CUT.kind) }))
    applyAilmentBuildup(sim, 'shock', TUNING.shock, POWER_CUT.kind);
}

/** Once per step, on every floor; does nothing without the contract. */
export function blackoutStep(sim: SimInternal): void {
  if (!hasContract(sim, 'blackout')) return;
  let state = readPowerCuts(sim);
  if (!state) {
    state = { level: sim.level, spec: POWER_CUT, hazards: place(sim) };
    byWorld.set(sim.world, state);
  }
  if (run(sim.world).flow === 'dead') return;
  const at = sim.player?.get(Position);
  for (const h of state.hazards) {
    h.steps++;
    if (h.phase === 'idle') {
      if (h.steps < POWER_CUT.idleSteps) continue;
      h.phase = 'warning';
      h.steps = 0;
      if (at && Math.hypot(at.x - h.x, at.z - h.z) <= TUNING.heard)
        emit(sim, { type: 'hazard', kind: 'power_warning', x: h.x, z: h.z, radius: POWER_CUT.radius });
    } else if (h.steps >= POWER_CUT.warnSteps) {
      strike(sim, h, at);
      h.phase = 'idle';
      h.steps = 0;
      h.cycle++;
    }
  }
}
