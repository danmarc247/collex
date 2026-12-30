/** Debug → REVIEW: the replay board, one replay with each contract, and a side room. */
import { getSectorModule, getZoneModule } from './content/registry';
import { createFloorCells } from './level';
import { step } from './step';
import {
  deployRegisteredZone,
  getEnemyLiveState,
  isContractId,
  readPowerCuts,
  type SimInternal,
  setRunContracts,
  spawnEnemy,
} from './systems';
import { noActions } from './world/actions';
import type { Sim } from './world/sim';
import { Enemy, Position } from './world/traits';

type Spot = { readonly x: number; readonly z: number };
type SimWithReplays = Sim & {
  finaleBossDefeated?: boolean;
  replayContracts?: { finished: number; cleared: Record<string, number> };
};

/** Steps on foot between the hero and what the jump is about: in the picture, not yet awake. */
const BEFORE = 11;
/** The same for a circle, whose edge is four metres from its middle. */
const BESIDE_CIRCLE = 5;
/** Metres of floor towards the camera (+x, +z), so that no wall stands in front of the hero. */
const IN_VIEW = [1.5, 3, 4.5, 6] as const;

/** Before travelling: the campaign counts as cleared, and the next Zone runs under the jump's contract. */
export function signReviewReplay(sim: Sim, reviewId: string, zoneId: string | null): void {
  const s = sim as SimWithReplays;
  s.finaleBossDefeated = true;
  // Two stamps, so that the board also shows a pair.
  s.replayContracts = { finished: 2, cleared: { overpopulation: 1, blackout: 1 } };
  const id = reviewId.replace('contract-', '');
  if (zoneId && isContractId(id)) setRunContracts(sim, zoneId, [id]);
}

/** Metres from a place to the next enemy. */
function quiet(sim: Sim, at: Spot): number {
  const enemies = [...sim.world.query(Enemy, Position)].flatMap((e) => e.get(Position) ?? []);
  return Math.min(99, ...enemies.map((e) => Math.hypot(e.x - at.x, e.z - at.z)));
}
const quietest = <P extends Spot>(sim: Sim, places: readonly P[]): P | undefined =>
  places.map((place) => ({ place, d: quiet(sim, place) })).sort((a, b) => b.d - a.d)[0]?.place;

/** Open floor so many steps from `at`, as far from the next enemy as there is a choice. */
function spotBefore(sim: Sim, at: Spot, before: number = BEFORE): Spot {
  const grid = createFloorCells(sim.level);
  const cells = [...grid.walk([grid.cellOf(at)], before)]
    .filter(([cell, steps]) => steps === before && grid.free(cell))
    .map(([cell]) => grid.at(cell));
  const seen = cells.filter(({ x, z }) =>
    IN_VIEW.every((d) => grid.open(grid.cellOf({ x: x + d * Math.SQRT1_2, z: z + d * Math.SQRT1_2 }))),
  );
  return quietest(sim, seen.length > 0 ? seen : cells) ?? at;
}

/** In place: where the hero has to stand to see what the jump is about. */
export function stageReplayReview(simIn: Sim, reviewId: string): Spot | null {
  const sim = simIn as SimInternal;
  const enemies = () => [...sim.world.query(Enemy, Position)];
  const placeOf = (wanted: (e: ReturnType<typeof enemies>[number]) => boolean) => {
    const found = enemies().find(wanted)?.get(Position);
    if (!found) throw Error(`Missing review enemy for ${reviewId}`);
    return spotBefore(sim, found);
  };
  if (reviewId === 'replay-board') {
    const gate = sim.level.stations.find((s) => s.kind === 'gate');
    if (!gate) throw Error('Missing review gate');
    return spotBefore(sim, gate);
  }
  // The jump travelled before the hero had their level; entered again, the floor has enemies to match.
  const zoneId = sim.level.tilesetId ?? '';
  const travel = getSectorModule(getZoneModule(zoneId)?.sectorId ?? '')?.travel;
  const floorIndex = reviewId === 'side-room' ? (travel?.status(sim, zoneId)?.floors ?? 1) : 1;
  deployRegisteredZone(sim, zoneId, { floorIndex, ignoreZoneLocks: true });
  // Circles and modifiers are set up in the first step of a floor.
  step(sim, noActions());
  if (reviewId === 'side-room') {
    if (!sim.level.point) throw Error('Missing review side room');
    return spotBefore(sim, sim.level.point);
  }
  if (reviewId === 'contract-blackout') {
    const cut = quietest(sim, readPowerCuts(sim)?.hazards ?? []);
    if (!cut) throw Error('Missing review power cut');
    return spotBefore(sim, cut, BESIDE_CIRCLE);
  }
  if (reviewId === 'contract-overpopulation') {
    const packs = new Map<number, number>();
    for (const e of enemies()) {
      const pack = e.get(Enemy)?.pack ?? -1;
      packs.set(pack, (packs.get(pack) ?? 0) + 1);
    }
    const largest = [...packs].sort((a, b) => b[1] - a[1])[0]?.[0];
    return placeOf((e) => e.get(Enemy)?.pack === largest);
  }
  if (reviewId === 'contract-hierarchy')
    return placeOf((e) => e.get(Enemy)?.elite === true && e.get(Enemy)?.kind !== 'understudy');
  if (reviewId === 'contract-recursion') {
    for (const e of enemies()) e.destroy();
    const { start } = sim.level;
    spawnEnemy(sim, 'understudy', start.x, start.z, { level: 27, elite: false, awake: true, pack: 800 });
    return spotBefore(sim, start);
  }
  if (reviewId === 'contract-corruption')
    return placeOf((e) => (getEnemyLiveState(sim.world, e)?.affixes.length ?? 0) > 1);
  return null;
}
