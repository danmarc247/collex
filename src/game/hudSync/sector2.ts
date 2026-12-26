/** Heat and ferrofluid of the foundry, and the services of Outpost II: a new object only when a value changed. */
import type { TraitRecord } from 'koota';
import type {
  Outpost2ServiceHudStateContract,
  Sector2HazardHudStateContract,
  Sector2ProgressContract,
  Sector2ProgressionOps,
} from '../../sim/content/contracts';
import { getSectorOps } from '../../sim/content/registry';
import { observeWorld } from '../../sim/observations';
import { CLEATS_ID, COOLANT_ID, isFoundryGround } from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import type { Run } from '../../sim/world/traits';

const hasOwn = Object.prototype.hasOwnProperty;
const EMPTY_NUM_MAP: Readonly<Record<string, number>> = Object.freeze({});
const EMPTY_STR_LIST: readonly string[] = Object.freeze([]);

interface SimOutpost2Raw {
  readonly outpostServices?: {
    readonly maxSector: number;
    readonly hubs: {
      readonly hub_foundry: {
        readonly unlocked: boolean;
        readonly standingPoints: number;
        readonly standingTier: number;
        readonly restockCycle: number;
      };
    };
  };
  readonly sector2Progress?: Sector2ProgressContract;
  readonly act2Hazards?: {
    readonly zoneId: string;
    readonly thermalMeter: number;
    readonly overheated: boolean;
    readonly heatWarned: boolean;
    readonly lastSpeedMultiplier: number;
    readonly inLandmarkShield: boolean;
    readonly landmarkShieldPct: number;
    readonly resonanceIntensity: number;
    readonly surge: { readonly phase: string; readonly surgeLevel: number };
    readonly hub?: {
      readonly restockTier: number;
      readonly unlockedConsumableIds: readonly string[];
      readonly consumableInventory: Readonly<Record<string, number>>;
      readonly cleatSteps?: number;
      readonly heatShield: {
        readonly active: boolean;
        readonly tier: number;
        readonly shieldCharge: number;
        readonly maxShieldCharge: number;
        readonly remainingSteps: number;
      };
    };
  };
}

function sameNumRecord(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): boolean {
  if (a === b) return true;
  let countA = 0;
  for (const k in a) {
    if (!hasOwn.call(a, k)) continue;
    countA++;
    if (!hasOwn.call(b, k) || b[k] !== a[k]) return false;
  }
  let countB = 0;
  for (const k in b) {
    if (hasOwn.call(b, k)) countB++;
  }
  return countA === countB;
}

function sameStringList(a: readonly string[], b: readonly string[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function sameHazards(a: Sector2HazardHudStateContract, b: Sector2HazardHudStateContract): boolean {
  return (
    a.zoneId === b.zoneId &&
    a.thermalMeter === b.thermalMeter &&
    a.overheated === b.overheated &&
    a.heatWarning === b.heatWarning &&
    a.heatShieldTier === b.heatShieldTier &&
    a.heatShieldCharge === b.heatShieldCharge &&
    a.heatShieldMaxCharge === b.heatShieldMaxCharge &&
    Math.ceil(a.heatShieldRemainingTicks / 60) === Math.ceil(b.heatShieldRemainingTicks / 60) &&
    a.ferrofluidSurgePhase === b.ferrofluidSurgePhase &&
    a.ferrofluidSurgeLevel === b.ferrofluidSurgeLevel &&
    a.speedMultiplier === b.speedMultiplier &&
    a.inLandmarkShield === b.inLandmarkShield &&
    a.landmarkShieldPct === b.landmarkShieldPct &&
    a.resonanceIntensity === b.resonanceIntensity &&
    a.coolantVials === b.coolantVials &&
    a.cleatPairs === b.cleatPairs &&
    Math.ceil(a.cleatSteps / 60) === Math.ceil(b.cleatSteps / 60)
  );
}

function sameHazardsRaw(
  cached: Sector2HazardHudStateContract,
  raw: NonNullable<SimOutpost2Raw['act2Hazards']>,
): boolean {
  const hub = raw.hub;
  const hs = hub?.heatShield;
  const active = hs?.active === true;
  const tier = active ? hs.tier : 0;
  const charge = active ? hs.shieldCharge : 0;
  const maxCharge = active ? hs.maxShieldCharge : 0;
  const remTicks = active ? hs.remainingSteps : 0;
  const inv = hub?.consumableInventory;
  return (
    cached.zoneId === raw.zoneId &&
    cached.thermalMeter === raw.thermalMeter &&
    cached.overheated === raw.overheated &&
    cached.heatWarning === (raw.heatWarned && !raw.overheated) &&
    cached.heatShieldTier === tier &&
    cached.heatShieldCharge === charge &&
    cached.heatShieldMaxCharge === maxCharge &&
    Math.ceil(cached.heatShieldRemainingTicks / 60) === Math.ceil(remTicks / 60) &&
    cached.ferrofluidSurgePhase === raw.surge.phase &&
    cached.ferrofluidSurgeLevel === raw.surge.surgeLevel &&
    cached.speedMultiplier === raw.lastSpeedMultiplier &&
    cached.inLandmarkShield === raw.inLandmarkShield &&
    cached.landmarkShieldPct === raw.landmarkShieldPct &&
    cached.resonanceIntensity === raw.resonanceIntensity &&
    cached.coolantVials === (inv?.[COOLANT_ID] ?? 0) &&
    cached.cleatPairs === (inv?.[CLEATS_ID] ?? 0) &&
    Math.ceil(cached.cleatSteps / 60) === Math.ceil((hub?.cleatSteps ?? 0) / 60)
  );
}

export function sameServices(
  a: Outpost2ServiceHudStateContract,
  b: Outpost2ServiceHudStateContract,
): boolean {
  return (
    a.unlocked === b.unlocked &&
    a.restockTier === b.restockTier &&
    a.restockCostScrip === b.restockCostScrip &&
    a.repairCostScrip === b.repairCostScrip &&
    a.standingPoints === b.standingPoints &&
    a.standingTier === b.standingTier &&
    a.maxCalibrationPip === b.maxCalibrationPip &&
    a.capstoneDefeated === b.capstoneDefeated &&
    a.restockCycle === b.restockCycle &&
    a.zoneClearances.sodium_lightbox === b.zoneClearances.sodium_lightbox &&
    a.zoneClearances.ferrofluid_forge === b.zoneClearances.ferrofluid_forge &&
    a.zoneClearances.amber_dew === b.zoneClearances.amber_dew &&
    sameStringList(a.unlockedConsumableIds, b.unlockedConsumableIds) &&
    sameNumRecord(a.consumableInventory, b.consumableInventory)
  );
}

export function createSector2Feed() {
  let hazards: Sector2HazardHudStateContract | null = null;
  let lastHazSim: Sim | null = null;
  let services: Outpost2ServiceHudStateContract | null = null;
  let lastSvcSim: Sim | null = null;
  let lastOsMaxSector = -1;
  let lastOsUnlocked = false;
  let lastOsPoints = -1;
  let lastOsTier = -1;
  let lastOsRestock = -1;
  let lastP2Z0: string | undefined;
  let lastP2Z1: string | undefined;
  let lastP2Z2: string | undefined;
  let lastP2Cap = false;
  let lastThermal = -1;
  let lastRestockTier = -1;
  let lastHsActive = false;
  let lastHsCharge = -1;
  let lastHsMax = -1;
  let lastHp = -1;
  let lastHpMax = -1;

  const ops = () => getSectorOps<Sector2ProgressionOps>('sector2');
  const inOutpost2 = (run: TraitRecord<typeof Run>): boolean => run.scene === 'hub' && run.depth === 1;

  return {
    /** Null outside the foundry and Outpost II. */
    hazards(sim: Sim, run: TraitRecord<typeof Run>): Sector2HazardHudStateContract | null {
      if (!isFoundryGround(run.scene, sim.level.tilesetId) && !inOutpost2(run)) {
        hazards = null;
        lastHazSim = null;
        return null;
      }
      const rawHaz = (sim as Sim & SimOutpost2Raw).act2Hazards;
      if (!rawHaz) {
        hazards = null;
        lastHazSim = null;
        return null;
      }
      if (hazards && lastHazSim === sim && sameHazardsRaw(hazards, rawHaz)) {
        return hazards;
      }
      const now = ops()?.getAct2HazardHudState(sim) ?? null;
      if (now === null || !hazards || !sameHazards(hazards, now)) hazards = now;
      lastHazSim = sim;
      return hazards;
    },
    /** Null outside Outpost II. */
    services(sim: Sim, run: TraitRecord<typeof Run>): Outpost2ServiceHudStateContract | null {
      if (!inOutpost2(run)) {
        services = null;
        lastSvcSim = null;
        return null;
      }
      const raw = sim as Sim & SimOutpost2Raw;
      const os = raw.outpostServices;
      const fHub = os?.hubs.hub_foundry;
      const osMaxSector = os?.maxSector ?? 0;
      const osUnlocked = fHub?.unlocked ?? false;
      const osPoints = fHub?.standingPoints ?? 0;
      const osTier = fHub?.standingTier ?? 1;
      const osRestock = fHub?.restockCycle ?? 0;

      const p2 = raw.sector2Progress;
      const z0 = p2?.zones.sodium_lightbox.status;
      const z1 = p2?.zones.ferrofluid_forge.status;
      const z2 = p2?.zones.amber_dew.status;
      const cap = p2?.zones.amber_dew.bossDefeated ?? false;

      const haz = raw.act2Hazards;
      const thermal = haz?.thermalMeter ?? 0;
      const hub = haz?.hub;
      const restockTier = hub?.restockTier ?? 1;
      const hs = hub?.heatShield;
      const hsActive = hs?.active === true;
      const hsCharge = hs?.shieldCharge ?? 0;
      const hsMax = hs?.maxShieldCharge ?? 0;
      const unIds = hub?.unlockedConsumableIds ?? EMPTY_STR_LIST;
      const cInv = hub?.consumableInventory ?? EMPTY_NUM_MAP;

      const health = observeWorld(sim).players[0]?.health;
      const hp = health?.hp ?? 0;
      const hpMax = health?.max ?? 0;

      if (
        services !== null &&
        lastSvcSim === sim &&
        lastOsMaxSector === osMaxSector &&
        lastOsUnlocked === osUnlocked &&
        lastOsPoints === osPoints &&
        lastOsTier === osTier &&
        lastOsRestock === osRestock &&
        lastP2Z0 === z0 &&
        lastP2Z1 === z1 &&
        lastP2Z2 === z2 &&
        lastP2Cap === cap &&
        lastThermal === thermal &&
        lastRestockTier === restockTier &&
        lastHsActive === hsActive &&
        lastHsCharge === hsCharge &&
        lastHsMax === hsMax &&
        lastHp === hp &&
        lastHpMax === hpMax &&
        sameStringList(services.unlockedConsumableIds, unIds) &&
        sameNumRecord(services.consumableInventory, cInv)
      ) {
        return services;
      }

      const now = ops()?.getOutpost2HubHudState(sim) ?? null;
      if (now === null || !services || !sameServices(services, now)) services = now;
      lastSvcSim = sim;
      lastOsMaxSector = osMaxSector;
      lastOsUnlocked = osUnlocked;
      lastOsPoints = osPoints;
      lastOsTier = osTier;
      lastOsRestock = osRestock;
      lastP2Z0 = z0;
      lastP2Z1 = z1;
      lastP2Z2 = z2;
      lastP2Cap = cap;
      lastThermal = thermal;
      lastRestockTier = restockTier;
      lastHsActive = hsActive;
      lastHsCharge = hsCharge;
      lastHsMax = hsMax;
      lastHp = hp;
      lastHpMax = hpMax;
      return services;
    },
    reset(): void {
      hazards = null;
      lastHazSim = null;
      services = null;
      lastSvcSim = null;
    },
  };
}
