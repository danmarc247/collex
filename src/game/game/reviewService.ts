/** Review jumps for stations, lamps, furniture and centrepieces: beside the one that the camera can look at without a wall in between. */

import type { LevelLight, PropKind, StationKind } from '../../sim/level';
import { getWorldFloorHazardsState } from '../../sim/systems';
import { lineOfSight, walkable } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';
import { CAMERA } from '../camera';
import type { Review } from '../contracts/reviews';
import { HUB_WEAPON_RACK_POSITION } from '../view/level/hubWeaponRack/layout.data';
import { resolveLandmarkPlacement } from '../view/level/stations/landmarkAnchor';
import { type Device, placesOfDevice } from './reviewDevices';

type LightKind = LevelLight['kind'];

type Spot = { x: number; z: number };
type Trap = 'vent' | 'wire' | 'canister' | 'pipe';
/** What a jump shows, and how many metres from its middle the hero stands. */
interface Target {
  readonly station?: StationKind;
  readonly light?: LightKind;
  readonly at?: Spot;
  readonly trap?: Trap;
  /** The large piece in the middle of the Zone. */
  readonly centre?: true;
  readonly prop?: PropKind;
  readonly device?: Device;
  readonly away: number;
  /** Where the camera stands, in radians, when the play view would look at the back of it. */
  readonly from?: number;
}
/** The rack stands with its back to the wall that the play view looks over. */
const RACK_VIEW = (175 / 180) * Math.PI;
const TARGETS: readonly (readonly [prefix: string, target: Target])[] = [
  ['service-exit', { station: 'exit', away: 2.6 }],
  ['service-gate', { station: 'gate', away: 2.6 }],
  ['service-press', { station: 'dubbing', away: 1.9 }],
  ['service-stores', { station: 'merchant', away: 1.9 }],
  ['service-telemetry', { station: 'supervisor', away: 1.9 }],
  ['service-bench', { station: 'gaffer', away: 1.9 }],
  ['service-rack', { at: HUB_WEAPON_RACK_POSITION, away: 1.7, from: RACK_VIEW }],
  ['service-sign', { light: 'sign', away: 1.6 }],
  ['service-monitor', { light: 'crt', away: 1.5 }],
  ['service-fire', { light: 'barrel_fire', away: 1.5 }],
  ['service-trap-vent', { trap: 'vent', away: 1.9 }],
  ['service-trap-wire', { trap: 'wire', away: 1.6 }],
  ['service-trap-canister', { trap: 'canister', away: 1.5 }],
  ['service-trap-pipe', { trap: 'pipe', away: 1.5 }],
  ['service-centre', { centre: true, away: 2.9 }],
  ['service-locker', { prop: 'locker', away: 1.9 }],
  ['service-cart', { prop: 'cart', away: 1.8 }],
  ['service-device-post', { device: 'post', away: 1.4 }],
  ['service-device-portal', { device: 'portal', away: 2.9 }],
  ['service-device-arch', { device: 'arch', away: 1.6 }],
  ['service-device-gate', { device: 'gate', away: 2.6 }],
  ['service-device-plinth', { device: 'plinth', away: 2.3 }],
  ['service-device-prism', { device: 'prism', away: 1.9 }],
  ['service-device-console', { station: 'gate', away: 1.8 }],
  ['service-device-map-two', { device: 'mapTwo', away: 2.1 }],
  ['service-device-map', { device: 'map', away: 2.1 }],
  ['device-bench', { prop: 'table', away: 1.6 }],
  ['service-lamp', { light: 'flood', away: 1.5 }],
];
/** Metres of open floor towards the camera: what a wall 3.2 m high hides at its angle. */
const OPEN = 2.7;
const TURNS = 16;

/** The traps of the running level; it has taken its first step by now. */
function traps(sim: Sim, kind: Trap): readonly Spot[] {
  const state = getWorldFloorHazardsState(sim);
  if (!state) return [];
  if (kind === 'vent') return state.pressureVents;
  if (kind === 'canister') return state.slagCanisters;
  if (kind === 'pipe') return state.coolantConduits;
  return state.arcPylons.map((p) => ({ x: p.ax, z: p.az }));
}

function placesOf(sim: Sim, target: Target): readonly Spot[] {
  if (target.at) return [target.at];
  if (target.trap) return traps(sim, target.trap);
  if (target.centre) {
    const at = resolveLandmarkPlacement(sim.level);
    return at ? [at] : [];
  }
  if (target.device) return placesOfDevice(sim, target.device);
  if (target.prop) return sim.level.props.filter((p) => p.kind === target.prop);
  if (target.station) return sim.level.stations.filter((s) => s.kind === target.station);
  return sim.level.lights.filter((l) => l.kind === target.light);
}

const targetOf = (id: Review['id']) => TARGETS.find(([prefix]) => id.startsWith(prefix))?.[1];

/** Radians by which the camera turns when a jump opens. */
export function turnForReview(review: Review | undefined): number {
  const from = review && targetOf(review.id)?.from;
  return from === undefined ? 0 : from - CAMERA.azimuth;
}

export function spotBesideService(sim: Sim, id: Review['id']): Spot | undefined {
  const target = targetOf(id);
  if (!target) return;
  const { away, from: azimuth = CAMERA.azimuth } = target;
  const all = placesOf(sim, target);
  const { level, nav } = sim;
  const open = { x: Math.sin(azimuth) * OPEN, z: Math.cos(azimuth) * OPEN };
  const clear = (p: Spot) => lineOfSight(nav, level, p.x, p.z, p.x + open.x, p.z + open.z);
  const spots = (from: readonly Spot[], seen: boolean) =>
    from.flatMap((p) =>
      Array.from({ length: TURNS }, (_, turn) => {
        // Sideways first, so that the hero does not cover what he stands beside.
        const angle = azimuth + Math.PI / 2 + (turn / TURNS) * Math.PI * 2;
        return { x: p.x + Math.sin(angle) * away, z: p.z + Math.cos(angle) * away };
      }).filter((spot) => walkable(nav, spot.x, spot.z) && (!seen || clear(spot))),
    );
  return spots(all.filter(clear), true)[0] ?? spots(all, false)[0];
}
