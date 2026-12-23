/** Review jumps to the outposts: money, standing, gear for every service, and the cleared Zones of Sector I. */
import { awardOutpostStanding, STANDING_THRESHOLDS } from '../../sim/economy';
import { addItem, generateItem, type InventoryState, makeGem } from '../../sim/items';
import { SECTOR_01_ZONE_IDS } from '../../sim/npc/hubProgression';
import { createRng } from '../../sim/rng';
import type { Sim } from '../../sim/sim';
import { ensureSector1State, setSector1Progress } from '../../sim/systems/flowState';
import { must, type SimInternal } from '../../sim/systems/internal';
import { addFriction } from '../../sim/systems/rating';
import { markZoneCleared } from '../../sim/systems/sectorProgress';
import type { Review } from '../contracts/reviews';
import { TELEMETRY_WALL_SPOT } from '../contracts/telemetryWall';

/** Friction the player carries in each jump; at zero, Outpost V explains how to earn it. */
const TRADE = {
  'outpost-iii': { hubId: 'hub_gallery', friction: 0 },
  'outpost-v-closed': { hubId: 'hub_collapse', friction: 0 },
  'outpost-v': { hubId: 'hub_collapse', friction: 40 },
} as const;

function stockOutpost(
  sim: Sim,
  inv: InventoryState,
  review: Review,
  { hubId, friction }: (typeof TRADE)[keyof typeof TRADE],
) {
  const rng = createRng(review.seed);
  Object.assign(inv.currencies, { scrip: 20_000, tape: 400, redactions: 60 });
  for (const tier of [5, 6] as const)
    addItem(inv, generateItem(rng, inv, { kind: 'chest', tier, level: review.level, friction: 40 }));
  for (const kind of ['lens', 'cue'] as const) addItem(inv, makeGem(rng, inv, kind, review.level, 3));
  awardOutpostStanding(must((sim as SimInternal).outpostServices), hubId, STANDING_THRESHOLDS[3]);
  addFriction(sim as SimInternal, friction, 'review');
}

function lightTelemetryWall(sim: SimInternal): void {
  const sector = ensureSector1State(sim);
  const cleared = SECTOR_01_ZONE_IDS.reduce((p, id) => markZoneCleared(p, id).state, sector.progress);
  setSector1Progress(sim, sector, cleared);
}

/** Returns where the hero has to stand, if anywhere. Does nothing for a jump that is not about an outpost. */
export function prepareOutpostReview(
  sim: Sim,
  review: Review,
  inv: InventoryState | undefined,
): { x: number; z: number } | null {
  if (review.id === 'telemetry-wall') {
    lightTelemetryWall(sim as SimInternal);
    return { x: TELEMETRY_WALL_SPOT.x, z: TELEMETRY_WALL_SPOT.z + 1 };
  }
  if (Object.hasOwn(TRADE, review.id))
    stockOutpost(sim, must(inv), review, TRADE[review.id as keyof typeof TRADE]);
  return null;
}
