/** Review jumps for stations and lamps: beside the one that the camera can look at without a wall in between. */

import type { LevelLight, StationKind } from '../../sim/level';
import { observeRun } from '../../sim/observations';
import { buildWorldFloorHazardsState } from '../../sim/systems';
import { lineOfSight, walkable } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';
import { CAMERA } from '../camera';
import type { Review } from '../contracts/reviews';
import { HUB_WEAPON_RACK_POSITION } from '../view/level/hubWeaponRack/layout.data';

type LightKind = LevelLight['kind'];

type Spot = { x: number; z: number };
type Trap = 'vent' | 'wire' | 'canister' | 'pipe';
/** What a jump shows, and how many metres from its middle the hero stands. */
interface Target {
  readonly station?: StationKind;
  readonly light?: LightKind;
  readonly at?: Spot;
  readonly trap?: Trap;
  readonly away: number;
}
const TARGETS: readonly (readonly [prefix: string, target: Target])[] = [
  ['service-exit', { station: 'exit', away: 2.6 }],
  ['service-gate', { station: 'gate', away: 2.6 }],
  ['service-press', { station: 'dubbing', away: 1.9 }],
  ['service-stores', { station: 'merchant', away: 1.9 }],
  ['service-telemetry', { station: 'supervisor', away: 1.9 }],
  ['service-bench', { station: 'gaffer', away: 1.9 }],
  ['service-rack', { at: HUB_WEAPON_RACK_POSITION, away: 1.7 }],
  ['service-sign', { light: 'sign', away: 1.6 }],
  ['service-monitor', { light: 'crt', away: 1.5 }],
  ['service-fire', { light: 'barrel_fire', away: 1.5 }],
  ['service-trap-vent', { trap: 'vent', away: 1.9 }],
  ['service-trap-wire', { trap: 'wire', away: 1.6 }],
  ['service-trap-canister', { trap: 'canister', away: 1.5 }],
  ['service-trap-pipe', { trap: 'pipe', away: 1.5 }],
  ['service-lamp', { light: 'flood', away: 1.5 }],
];
/** Metres of open floor towards the camera: what a wall 3.2 m high hides at its angle. */
const OPEN = 2.7;
const TURNS = 16;

/** Built anew from the seed, because the running level places its traps in its first step. */
function traps(sim: Sim, kind: Trap): readonly Spot[] {
  const { level } = sim;
  const scene = observeRun(sim)?.scene ?? '';
  const state = buildWorldFloorHazardsState(level, scene, level.tilesetId ?? '');
  if (kind === 'vent') return state.pressureVents;
  if (kind === 'canister') return state.slagCanisters;
  if (kind === 'pipe') return state.coolantConduits;
  return state.arcPylons.map((p) => ({ x: p.ax, z: p.az }));
}

function placesOf(sim: Sim, target: Target): readonly Spot[] {
  if (target.at) return [target.at];
  if (target.trap) return traps(sim, target.trap);
  if (target.station) return sim.level.stations.filter((s) => s.kind === target.station);
  return sim.level.lights.filter((l) => l.kind === target.light);
}

export function spotBesideService(sim: Sim, id: Review['id']): Spot | undefined {
  const target = TARGETS.find(([prefix]) => id.startsWith(prefix))?.[1];
  if (!target) return;
  const { away } = target;
  const all = placesOf(sim, target);
  const { level, nav } = sim;
  const open = { x: Math.sin(CAMERA.azimuth) * OPEN, z: Math.cos(CAMERA.azimuth) * OPEN };
  const clear = (p: Spot) => lineOfSight(nav, level, p.x, p.z, p.x + open.x, p.z + open.z);
  const spots = (from: readonly Spot[], seen: boolean) =>
    from.flatMap((p) =>
      Array.from({ length: TURNS }, (_, turn) => {
        // Sideways first, so that the hero does not cover what he stands beside.
        const angle = CAMERA.azimuth + Math.PI / 2 + (turn / TURNS) * Math.PI * 2;
        return { x: p.x + Math.sin(angle) * away, z: p.z + Math.cos(angle) * away };
      }).filter((spot) => walkable(nav, spot.x, spot.z) && (!seen || clear(spot))),
    );
  return spots(all.filter(clear), true)[0] ?? spots(all, false)[0];
}
