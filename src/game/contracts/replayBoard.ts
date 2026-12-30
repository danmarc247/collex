/** What the replay board of every gate shows: the cleared Zones, their offers and the contract record. */
import { listSectorModules } from '../../sim/content/registry';
import { observeRun } from '../../sim/observations';
import {
  type ContractOffer,
  clearsOf,
  contractRecord,
  gateZones,
  isReplayableZone,
  isZoneRunOpen,
  offerOf,
  offersFor,
  runContracts,
} from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';

export interface BoardOffer extends ContractOffer {
  /** How often exactly this offer was cleared. */
  readonly clears: number;
}

export interface BoardZone {
  readonly id: string;
  readonly label: string;
  readonly floors: number;
  readonly nextFloor: number;
  /** An open run keeps what it began with, so no contract can be signed for it. */
  readonly running: boolean;
  /** Contract of that open run; null for an ordinary one. */
  readonly signed: ContractOffer | null;
  readonly offers: readonly BoardOffer[];
}

export interface ReplayBoardState {
  readonly zones: readonly BoardZone[];
  /** Zone the first button leads to until the player picks another. */
  readonly suggestedZoneId: string;
  readonly record: { readonly stamps: number; readonly total: number; readonly pairs: number };
}

function boardZone(sim: Sim, zone: ReturnType<typeof gateZones>[number]): BoardZone {
  const running = isZoneRunOpen(sim, zone.id);
  const signed = running ? runContracts(sim, zone.id) : [];
  return {
    id: zone.id,
    label: zone.label,
    floors: zone.floors,
    nextFloor: zone.nextFloor,
    running,
    signed: signed.length > 0 ? offerOf(signed) : null,
    offers: offersFor(sim, zone.id).map((offer) => ({ ...offer, clears: clearsOf(sim, offer.id) })),
  };
}

/** Null until all 15 Zones are cleared, and outside the outposts. */
export function buildReplayBoard(sim: Sim): ReplayBoardState | null {
  const run = observeRun(sim);
  if (run?.scene !== 'hub') return null;
  const byDepth = listSectorModules().map((_, depth) =>
    gateZones(sim, depth).filter((zone) => isReplayableZone(sim, zone.id)),
  );
  const zones = byDepth.flat().map((zone) => boardZone(sim, zone));
  const here = byDepth[run.depth]?.[0] ?? zones[0];
  if (!here) return null;
  const open = zones.find((zone) => zone.running);
  return { zones, suggestedZoneId: (open ?? here).id, record: contractRecord(sim) };
}

/** The board changes only between two visits, so it is read once per loaded outpost and player level. */
export function createReplayBoardFeed(): (sim: Sim) => ReplayBoardState | null {
  let level: Sim['level'] | null = null;
  let playerLevel = -1;
  let shown: ReplayBoardState | null = null;
  return (sim) => {
    const now = observeRun(sim)?.level ?? 0;
    if (sim.level !== level || now !== playerLevel) {
      level = sim.level;
      playerLevel = now;
      shown = buildReplayBoard(sim);
    }
    return shown;
  };
}
