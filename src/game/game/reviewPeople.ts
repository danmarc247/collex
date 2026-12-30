/** Review jumps for the people of the Outposts: where the hero stands to look at one of them. */
import type { StationKind } from '../../sim/level';
import { lineOfSight, walkable } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';
import type { Review } from '../contracts/reviews';
import { HUB_STATION_ASSETS } from '../view/level/stations/stationModels';
import type { Spot } from './reviewScenes';

/** Whose station the hero stands before, one jump per Outpost. */
const PEOPLE: Partial<Record<Review['id'], StationKind>> = {
  'people-outpost-one': 'merchant',
  'people-outpost-two': 'gaffer',
  'people-outpost-three': 'gaffer',
  'people-outpost-four': 'supervisor',
  'people-outpost-five': 'merchant',
};

/** Beyond the reach in which an operator looks up from the work, in metres. */
const DISTANCES = [5, 5.5, 6, 4.7, 6.5] as const;
/** The way from the picture's middle to the camera, on the ground (CAMERA.azimuth). */
const TO_CAMERA = Math.PI / 4;
/**
 * From the entrance, around which the crew strolls (createCrew), towards the runner: a terminal stands behind that place,
 * and only near the middle of the picture it does not lean over the runner. Far enough from all of them that they go on
 * walking and working.
 */
const AMONG_CREW = { x: 1.25, z: 0.35 } as const;
/** How far the hero may stand to the side of the straight line, the smallest first. */
const TURNS = Array.from({ length: 32 }, (_, i) => (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI) / 16);
/** How far a wall between hero and camera reaches over the floor behind it, in metres. */
const WALL_SHADE = 5;

/** Where the operator of a station stands. null: the outpost has no such post. */
export function operatorPlace(sim: Sim, kind: StationKind): Spot | null {
  const station = sim.level.stations.find((s) => s.kind === kind);
  const operator = HUB_STATION_ASSETS[kind]?.operator;
  if (!station || !operator) return null;
  const a = (station.rot * Math.PI) / 2;
  return {
    x: station.x + Math.sin(a) * operator.z + Math.cos(a) * operator.x,
    z: station.z + Math.cos(a) * operator.z - Math.sin(a) * operator.x,
  };
}

/** How many steps of the floor between two places are taken by something that stands there. */
function taken(sim: Sim, from: Spot, to: Spot): number {
  let n = 0;
  for (let i = 2; i <= 20; i++) {
    const t = i / 20;
    if (!walkable(sim.nav, from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t)) n++;
  }
  return n;
}

/** Below the operator in the picture where there is room, and never behind a wall. null for other reviews. */
export function spotBeforePeople(sim: Sim, id: Review['id']): Spot | null {
  if (id === 'people-crew')
    return { x: sim.level.start.x + AMONG_CREW.x, z: sim.level.start.z + AMONG_CREW.z };
  const kind = PEOPLE[id];
  if (!kind) return null;
  const who = operatorPlace(sim, kind);
  if (!who) throw Error('Missing review station');
  let best: Spot | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const turn of TURNS)
    for (const far of DISTANCES) {
      const a = TO_CAMERA + turn;
      const at = { x: who.x + Math.sin(a) * far, z: who.z + Math.cos(a) * far };
      if (!walkable(sim.nav, at.x, at.z)) continue;
      if (!lineOfSight(sim.nav, sim.level, at.x, at.z, who.x, who.z)) continue;
      const front = {
        x: at.x + Math.sin(TO_CAMERA) * WALL_SHADE,
        z: at.z + Math.cos(TO_CAMERA) * WALL_SHADE,
      };
      const cost = taken(sim, who, at) + 4 * taken(sim, at, front) + Math.abs(turn);
      if (cost >= least) continue;
      least = cost;
      best = at;
    }
  if (!best) throw Error('Missing review place');
  return best;
}
