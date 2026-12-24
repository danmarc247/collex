/**
 * What the campaign progress of the character opens, read from the simulation in every place.
 * The gate panel of Outpost-04 and the sector overview both use it.
 */
import type { Sector2ProgressContract, Sector2ProgressionOps } from '../../sim/content/contracts';
import { getSectorModule, getSectorOps } from '../../sim/content/registry';
import type { Sector3ProgressContract, Sector3ProgressionOps } from '../../sim/content/sector3Contracts';
import type { SignatureState } from '../../sim/items/signatureDrops';
import { observeRun } from '../../sim/observations';
import type { Sim } from '../../sim/sim';
import { isPostFinaleFreeroam } from '../../sim/systems/campaignOver';
import { getSector1Progress, isOutpost2Open, isPrologueZone1Unlocked } from '../../sim/systems/flow';
import { isLateZoneOpen, LATE_ZONES, type LateSectorProgress } from '../../sim/systems/lateSectorProgress';
import { isZoneUnlocked } from '../../sim/systems/sectorProgress';
import { buildSector1GateState, type Sector1GateState, sameSector1Gate } from './sector1Gate';

export interface CampaignProgress {
  /** Campaign Zones whose lock is open. */
  readonly openZones: readonly string[];
  readonly signatures?: Readonly<SignatureState>;
  readonly outpost2Open: boolean;
  readonly outpost3Open: boolean;
  readonly outpost4Open?: boolean;
  readonly outpost5Open?: boolean;
  readonly freeRoam?: boolean;
  /** Tileset of the zone the player stands in; `null` in an outpost and in the tutorial. */
  readonly currentZone: string | null;
}

export function buildCampaignProgress(sim: Sim): CampaignProgress {
  const sector1 = getSector1Progress(sim);
  const run = observeRun(sim);
  const hubDepth = run?.scene === 'hub' ? run.depth : -1;
  const reached = Math.max(run?.outpost ?? 0, hubDepth);
  const freeRoam = isPostFinaleFreeroam(sim);
  const ops2 = getSectorOps<Sector2ProgressionOps>('sector2');
  const ops3 = getSectorOps<Sector3ProgressionOps>('sector3');
  const progress = sim as Sim & {
    sector2Progress?: Sector2ProgressContract;
    sector3Progress?: Sector3ProgressContract;
  };
  const p2 = progress.sector2Progress;
  const p3 = progress.sector3Progress;
  const p4 = getSectorModule('sector4')?.readFromSim?.(sim) as LateSectorProgress | undefined;
  const outpost2Open = freeRoam || reached >= 1 || isOutpost2Open(sim);
  const outpost3Open =
    freeRoam || reached >= 2 || Boolean(p2 && ops2?.canTravelToHub(p2, 'hub_gallery').allowed);
  const outpost4Open =
    freeRoam || reached >= 3 || Boolean(p3 && ops3?.canTravelToHub(p3, 'hub_bleach').allowed);
  const outpost5Open = freeRoam || reached >= 4 || p4?.canAccessOutpost5 === true;
  const openZones: string[] = [];
  if (isPrologueZone1Unlocked(sim)) {
    if (isZoneUnlocked(sector1, 'corroded_noir')) openZones.push('corroded_noir');
    if (isZoneUnlocked(sector1, 'subdeck_media')) openZones.push('subdeck_media');
    if (isZoneUnlocked(sector1, 'cyanotype_vault')) openZones.push('cyanotype_vault');
  }
  if (outpost2Open) {
    openZones.push('sodium_lightbox');
    if (p2 && ops2?.isZoneUnlocked(p2, 'ferrofluid_forge')) openZones.push('ferrofluid_forge');
    if (p2 && ops2?.isZoneUnlocked(p2, 'amber_dew')) openZones.push('amber_dew');
  }
  if (outpost3Open && p3 && ops3) {
    for (const id of ['bloom_gallery', 'triptych_monolith', 'polarized_prism'] as const)
      if (ops3.isZoneUnlocked(p3, id)) openZones.push(id);
  }
  for (const id of ['sector4', 'sector5'] as const) {
    if (!(id === 'sector4' ? outpost4Open : outpost5Open)) continue;
    const state =
      id === 'sector4' ? p4 : (getSectorModule(id)?.readFromSim?.(sim) as LateSectorProgress | undefined);
    for (const z of LATE_ZONES[id])
      if (state ? isLateZoneOpen(state, z) : z === LATE_ZONES[id][0]) openZones.push(z.id);
  }
  const inTutorial = sim.prologue?.prologueCompleted === false;
  return {
    openZones,
    signatures: sim.rarityPacing?.signatures,
    outpost2Open,
    outpost3Open,
    outpost4Open,
    outpost5Open,
    freeRoam,
    currentZone: hubDepth >= 0 || inTutorial ? null : (sim.level.tilesetId ?? null),
  };
}

function sameProgress(a: CampaignProgress, b: CampaignProgress): boolean {
  return (
    a.signatures === b.signatures &&
    a.outpost2Open === b.outpost2Open &&
    a.outpost3Open === b.outpost3Open &&
    a.outpost4Open === b.outpost4Open &&
    a.outpost5Open === b.outpost5Open &&
    a.freeRoam === b.freeRoam &&
    a.currentZone === b.currentZone &&
    a.openZones.length === b.openZones.length &&
    a.openZones.every((id, i) => id === b.openZones[i])
  );
}

export interface CampaignFeed {
  /** Current progress and gate report; both keep their object while nothing changes. */
  read(sim: Sim): { campaign: CampaignProgress; sector1Gate: Sector1GateState | null };
}

export function createCampaignFeed(): CampaignFeed {
  let campaign: CampaignProgress | null = null;
  let sector1Gate: Sector1GateState | null = null;
  return {
    read(sim) {
      const next = buildCampaignProgress(sim);
      if (!campaign || !sameProgress(campaign, next)) campaign = next;
      const run = observeRun(sim);
      const gate = run?.scene === 'hub' && run.depth === 0 ? buildSector1GateState(sim) : null;
      if (!sameSector1Gate(sector1Gate, gate)) sector1Gate = gate;
      return { campaign, sector1Gate };
    },
  };
}
