/** Review jumps to the outposts: money, standing, gear for every service, and the cleared Zones of Sector I. */

import { createRng } from '../../sim/core';
import { awardOutpostStanding, STANDING_THRESHOLDS } from '../../sim/economy';
import { addItem, generateItem, type InventoryState, makeGem } from '../../sim/items';
import { SECTOR_01_ZONE_IDS } from '../../sim/npc/hubProgression';
import {
  addFriction,
  CLEATS,
  CLEATS_ID,
  COOLANT_ID,
  calibrateOutpost2HeatShield,
  ensureSector1State,
  markZoneCleared,
  must,
  type SimInternal,
  setSector1Progress,
} from '../../sim/systems';
import { cellAt } from '../../sim/world/nav';
import { createShiftIntro, shiftTravel } from '../../sim/world/shiftIntro';
import type { Sim } from '../../sim/world/sim';
import { INSPECTION_PAD_SPOT } from '../contracts/inspectionPad';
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
  Object.assign(must(sim.sector1Record), { rares: 27, fastestTicks: 48_330 });
}

/** On a walkable ferrofluid pool, hot, with both supplies and a heat shield: the cleats strap on, then a vial breaks. */
function prepareFieldSupplies(sim: SimInternal): { x: number; z: number } {
  const hazards = must(sim.act2Hazards);
  hazards.hub.consumableInventory = { [COOLANT_ID]: 4, [CLEATS_ID]: 3 };
  calibrateOutpost2HeatShield(hazards.hub, 2, Number.MAX_SAFE_INTEGER, { bypassTierGate: true });
  hazards.thermalMeter = 80;
  const pool = hazards.pools.find(
    (p) => p.slipCoeff >= CLEATS.fromSlip && sim.nav.walk[cellAt(sim.nav, p.x, p.z)] === 1,
  );
  if (!pool) throw Error('Missing review pool');
  return { x: pool.x, z: pool.z };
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
  if (review.id === 'contact-light') {
    sim.shiftIntro = shiftTravel(createShiftIntro(), true, true);
    // On the way from the lift to Kroll, close enough to see the light at once.
    const { start, stations } = sim.level;
    const kroll = must(stations.find((s) => s.kind === 'supervisor'));
    const share = 1 - 5 / Math.hypot(start.x - kroll.x, start.z - kroll.z);
    const spot = { x: start.x + (kroll.x - start.x) * share, z: start.z + (kroll.z - start.z) * share };
    return sim.nav.walk[cellAt(sim.nav, spot.x, spot.z)] === 1 ? spot : null;
  }
  if (review.id === 'field-supplies') return prepareFieldSupplies(sim as SimInternal);
  if (review.id === 'heat-warning') {
    must((sim as SimInternal).act2Hazards).thermalMeter = 66;
    return null;
  }
  if (review.id === 'gear-bench') {
    must(inv).currencies.tape = 400;
    return INSPECTION_PAD_SPOT;
  }
  if (Object.hasOwn(TRADE, review.id))
    stockOutpost(sim, must(inv), review, TRADE[review.id as keyof typeof TRADE]);
  return null;
}
