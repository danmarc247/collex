/**
 * What the campaign progress of the character opens, read from the simulation in every place.
 * The gate panel of Outpost-04 and the sector overview both use it.
 */
import type { Sector2ProgressContract } from '../../sim/content/contracts';
import type { SignatureState } from '../../sim/items/signatureDrops';
import type { Sim } from '../../sim/sim';
import { getSector1Progress, isOutpost2Open, isPrologueZone1Unlocked } from '../../sim/systems/flow';
import { isZoneUnlocked } from '../../sim/systems/sectorProgress';
import { Run } from '../../sim/traits';
import { buildSector1GateState, type Sector1GateState, sameSector1Gate } from './sector1Gate';

export interface CampaignProgress {
  /** Zones of Sector I and II whose lock is open. */
  readonly openZones: readonly string[];
  readonly signatures?: Readonly<SignatureState>;
  readonly outpost2Open: boolean;
  readonly outpost3Open: boolean;
  /** Tileset of the zone the player stands in; `null` in an outpost and in the tutorial. */
  readonly currentZone: string | null;
}

export function buildCampaignProgress(sim: Sim): CampaignProgress {
  const sector1 = getSector1Progress(sim);
  const zones2 = (sim as Sim & { sector2Progress?: Sector2ProgressContract }).sector2Progress?.zones;
  const run = sim.world.get(Run);
  const hubDepth = run?.scene === 'hub' ? run.depth : -1;
  // Standing in a later outpost also proves that the way there is open.
  const outpost2Open = isOutpost2Open(sim) || hubDepth >= 1;
  const sodium = zones2?.sodium_lightbox.status === 'cleared';
  const ferro = zones2?.ferrofluid_forge.status === 'cleared';
  const amber = zones2?.amber_dew.status === 'cleared';
  const openZones: string[] = [];
  if (isPrologueZone1Unlocked(sim)) {
    if (isZoneUnlocked(sector1, 'corroded_noir')) openZones.push('corroded_noir');
    if (isZoneUnlocked(sector1, 'subdeck_media')) openZones.push('subdeck_media');
    if (isZoneUnlocked(sector1, 'cyanotype_vault')) openZones.push('cyanotype_vault');
  }
  if (outpost2Open) {
    openZones.push('sodium_lightbox');
    if (sodium) openZones.push('ferrofluid_forge');
    if (ferro) openZones.push('amber_dew');
  }
  const inTutorial = sim.prologue?.prologueCompleted === false;
  return {
    openZones,
    signatures: sim.rarityPacing?.signatures,
    outpost2Open,
    outpost3Open: (sodium && ferro && amber) || hubDepth >= 2,
    currentZone: hubDepth >= 0 || inTutorial ? null : (sim.level.tilesetId ?? null),
  };
}

function sameProgress(a: CampaignProgress, b: CampaignProgress): boolean {
  return (
    a.signatures === b.signatures &&
    a.outpost2Open === b.outpost2Open &&
    a.outpost3Open === b.outpost3Open &&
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
      const run = sim.world.get(Run);
      const gate = run?.scene === 'hub' && run.depth === 0 ? buildSector1GateState(sim) : null;
      if (!sameSector1Gate(sector1Gate, gate)) sector1Gate = gate;
      return { campaign, sector1Gate };
    },
  };
}
