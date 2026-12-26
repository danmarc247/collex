/**
 * What the campaign progress of the character opens, read from the simulation in every place.
 * The gate panel of Outpost-04 and the sector overview both use it.
 */
import type { Sector2ProgressContract, Sector2ProgressionOps } from '../../sim/content/contracts';
import { getSectorModule, getSectorOps } from '../../sim/content/registry';
import type { Sector3ProgressContract, Sector3ProgressionOps } from '../../sim/content/sector3Contracts';
import type { SignatureState } from '../../sim/items';
import { observeClock, observeRun } from '../../sim/observations';
import {
  getSector1Progress,
  isLateZoneOpen,
  isOutpost2Open,
  isPostFinaleFreeroam,
  isPrologueZone1Unlocked,
  isZoneUnlocked,
  LATE_ZONES,
  type LateSectorProgress,
  type ZoneClearanceStatus,
} from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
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

interface CampaignFields {
  signatures?: Readonly<SignatureState>;
  outpost2Open: boolean;
  outpost3Open: boolean;
  outpost4Open: boolean;
  outpost5Open: boolean;
  freeRoam: boolean;
  currentZone: string | null;
}

type SimWithSectorProgress = Sim & {
  sector2Progress?: Sector2ProgressContract;
  sector3Progress?: Sector3ProgressContract;
  sector4Progress?: LateSectorProgress;
  sector5Progress?: LateSectorProgress;
};

function fillCampaignProgress(sim: Sim, openZones: string[], out: CampaignFields): CampaignFields {
  const sector1 = getSector1Progress(sim);
  const run = observeRun(sim);
  const hubDepth = run?.scene === 'hub' ? run.depth : -1;
  const reached = Math.max(run?.outpost ?? 0, hubDepth);
  const freeRoam = isPostFinaleFreeroam(sim);
  const ops2 = getSectorOps<Sector2ProgressionOps>('sector2');
  const ops3 = getSectorOps<Sector3ProgressionOps>('sector3');
  const progress = sim as SimWithSectorProgress;
  const p2 = progress.sector2Progress;
  const p3 = progress.sector3Progress;
  const p4 = getSectorModule('sector4')?.readFromSim?.(sim) as LateSectorProgress | undefined;
  const outpost2Open = freeRoam || reached >= 1 || isOutpost2Open(sim);
  const outpost3Open =
    freeRoam || reached >= 2 || Boolean(p2 && ops2?.canTravelToHub(p2, 'hub_gallery').allowed);
  const outpost4Open =
    freeRoam || reached >= 3 || Boolean(p3 && ops3?.canTravelToHub(p3, 'hub_bleach').allowed);
  const outpost5Open = freeRoam || reached >= 4 || p4?.canAccessOutpost5 === true;
  openZones.length = 0;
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
  out.signatures = sim.rarityPacing?.signatures;
  out.outpost2Open = outpost2Open;
  out.outpost3Open = outpost3Open;
  out.outpost4Open = outpost4Open;
  out.outpost5Open = outpost5Open;
  out.freeRoam = freeRoam;
  out.currentZone = hubDepth >= 0 || inTutorial ? null : (sim.level.tilesetId ?? null);
  return out;
}

export function buildCampaignProgress(sim: Sim): CampaignProgress {
  const openZones: string[] = [];
  const fields = fillCampaignProgress(sim, openZones, {
    signatures: undefined,
    outpost2Open: false,
    outpost3Open: false,
    outpost4Open: false,
    outpost5Open: false,
    freeRoam: false,
    currentZone: null,
  });
  return { openZones, ...fields };
}

function sameZones(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export interface CampaignFeed {
  /** Current progress and gate report; both keep their object while nothing changes. */
  read(sim: Sim): { campaign: CampaignProgress; sector1Gate: Sector1GateState | null };
}

export function createCampaignFeed(): CampaignFeed {
  let campaign: CampaignProgress | null = null;
  let sector1Gate: Sector1GateState | null = null;
  const openZonesScratch: string[] = [];
  const fieldsScratch: CampaignFields = {
    signatures: undefined,
    outpost2Open: false,
    outpost3Open: false,
    outpost4Open: false,
    outpost5Open: false,
    freeRoam: false,
    currentZone: null,
  };
  const result: { campaign: CampaignProgress; sector1Gate: Sector1GateState | null } = {
    campaign: null as unknown as CampaignProgress,
    sector1Gate: null,
  };

  let lastSim: Sim | null = null;
  let lastScene: string | undefined;
  let lastDepth = Number.NaN;
  let lastOutpost = Number.NaN;
  let lastSectorsCleared = Number.NaN;
  let lastFreeRoam = false;
  let lastS1: ReturnType<typeof getSector1Progress> | null = null;
  let lastS1Corroded: ZoneClearanceStatus | undefined;
  let lastS1Subdeck: ZoneClearanceStatus | undefined;
  let lastS1Cyanotype: ZoneClearanceStatus | undefined;
  let lastS1GateState: string | undefined;
  let lastS1CanO2 = false;
  let lastS1Cp0: number | undefined;
  let lastS1Cp1: number | undefined;
  let lastS1Cp2: number | undefined;
  let lastP2: Sector2ProgressContract | undefined;
  let lastP3: Sector3ProgressContract | undefined;
  let lastP4: LateSectorProgress | undefined;
  let lastP5: LateSectorProgress | undefined;
  let lastPrologue: Sim['prologue'];
  let lastPrologueDone = false;
  let lastInTutorial = false;
  let lastSignatures: Readonly<SignatureState> | undefined;
  let lastTilesetId: string | null = null;
  let lastShiftBeat: string | undefined;
  let lastSeed = Number.NaN;
  let lastInHub0 = false;

  return {
    read(sim) {
      const run = observeRun(sim);
      const scene = run?.scene;
      const depth = run?.depth ?? -1;
      const outpost = run?.outpost ?? 0;
      const sectorsCleared = run?.sectorsCleared ?? 0;
      const freeRoam = isPostFinaleFreeroam(sim);
      const sector1 = getSector1Progress(sim);
      const progress = sim as SimWithSectorProgress;
      const p2 = progress.sector2Progress;
      const p3 = progress.sector3Progress;
      const p4 = getSectorModule('sector4')?.readFromSim?.(sim) as LateSectorProgress | undefined;
      const p5 = progress.sector5Progress;
      const prologue = sim.prologue;
      const prologueDone = isPrologueZone1Unlocked(sim);
      const inTutorial = prologue?.prologueCompleted === false;
      const signatures = sim.rarityPacing?.signatures;
      const tilesetId = sim.level.tilesetId ?? null;
      const shiftBeat = sim.shiftIntro?.beat;

      const s1Corroded = sector1.zones.corroded_noir.status;
      const s1Subdeck = sector1.zones.subdeck_media.status;
      const s1Cyanotype = sector1.zones.cyanotype_vault.status;
      const s1GateState = sector1.outpost2GateState;
      const s1CanO2 = sector1.canAccessOutpost2;
      const s1Cp0 = sector1.floorCheckpoints.corroded_noir;
      const s1Cp1 = sector1.floorCheckpoints.subdeck_media;
      const s1Cp2 = sector1.floorCheckpoints.cyanotype_vault;

      const inHub0 = scene === 'hub' && depth === 0;
      const seed = inHub0 ? (observeClock(sim)?.seed ?? 0) : 0;

      const s1Unchanged =
        lastS1 === sector1 &&
        lastS1Corroded === s1Corroded &&
        lastS1Subdeck === s1Subdeck &&
        lastS1Cyanotype === s1Cyanotype &&
        lastS1GateState === s1GateState &&
        lastS1CanO2 === s1CanO2 &&
        lastS1Cp0 === s1Cp0 &&
        lastS1Cp1 === s1Cp1 &&
        lastS1Cp2 === s1Cp2;

      const campaignInputsSame =
        campaign !== null &&
        lastSim === sim &&
        lastScene === scene &&
        lastDepth === depth &&
        lastOutpost === outpost &&
        lastSectorsCleared === sectorsCleared &&
        lastFreeRoam === freeRoam &&
        s1Unchanged &&
        lastP2 === p2 &&
        lastP3 === p3 &&
        lastP4 === p4 &&
        lastP5 === p5 &&
        lastPrologue === prologue &&
        lastPrologueDone === prologueDone &&
        lastInTutorial === inTutorial &&
        lastSignatures === signatures &&
        lastTilesetId === tilesetId &&
        lastShiftBeat === shiftBeat;

      const gateInputsSame =
        inHub0 === lastInHub0 &&
        (!inHub0 ||
          (sector1Gate !== null &&
            lastSim === sim &&
            lastSeed === seed &&
            lastOutpost === outpost &&
            lastPrologueDone === prologueDone &&
            s1Unchanged));

      if (campaignInputsSame && gateInputsSame) {
        return result;
      }

      if (!campaignInputsSame) {
        const fields = fillCampaignProgress(sim, openZonesScratch, fieldsScratch);
        if (
          !campaign ||
          campaign.signatures !== fields.signatures ||
          campaign.outpost2Open !== fields.outpost2Open ||
          campaign.outpost3Open !== fields.outpost3Open ||
          campaign.outpost4Open !== fields.outpost4Open ||
          campaign.outpost5Open !== fields.outpost5Open ||
          campaign.freeRoam !== fields.freeRoam ||
          campaign.currentZone !== fields.currentZone ||
          !sameZones(campaign.openZones, openZonesScratch)
        ) {
          campaign = { openZones: openZonesScratch.slice(), ...fields };
        }
      }

      if (!gateInputsSame) {
        const gate = inHub0 ? buildSector1GateState(sim) : null;
        if (!sameSector1Gate(sector1Gate, gate)) sector1Gate = gate;
      }

      lastSim = sim;
      lastScene = scene;
      lastDepth = depth;
      lastOutpost = outpost;
      lastSectorsCleared = sectorsCleared;
      lastFreeRoam = freeRoam;
      lastS1 = sector1;
      lastS1Corroded = s1Corroded;
      lastS1Subdeck = s1Subdeck;
      lastS1Cyanotype = s1Cyanotype;
      lastS1GateState = s1GateState;
      lastS1CanO2 = s1CanO2;
      lastS1Cp0 = s1Cp0;
      lastS1Cp1 = s1Cp1;
      lastS1Cp2 = s1Cp2;
      lastP2 = p2;
      lastP3 = p3;
      lastP4 = p4;
      lastP5 = p5;
      lastPrologue = prologue;
      lastPrologueDone = prologueDone;
      lastInTutorial = inTutorial;
      lastSignatures = signatures;
      lastTilesetId = tilesetId;
      lastShiftBeat = shiftBeat;
      lastSeed = seed;
      lastInHub0 = inHub0;

      result.campaign = campaign as CampaignProgress;
      result.sector1Gate = sector1Gate;
      return result;
    },
  };
}
