/** Heat and ferrofluid of the foundry, and the services of Outpost II: a new object only when a value changed. */
import type { TraitRecord } from 'koota';
import type {
  Outpost2ServiceHudStateContract,
  Sector2HazardHudStateContract,
  Sector2ProgressionOps,
} from '../../sim/content/contracts';
import { getSectorOps } from '../../sim/content/registry';
import { isFoundryGround } from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import type { Run } from '../../sim/world/traits';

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

function sameServices(a: Outpost2ServiceHudStateContract, b: Outpost2ServiceHudStateContract): boolean {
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
    a.unlockedConsumableIds.length === b.unlockedConsumableIds.length &&
    Object.keys(a.consumableInventory).length === Object.keys(b.consumableInventory).length &&
    Object.entries(b.consumableInventory).every(([k, v]) => a.consumableInventory[k] === v)
  );
}

export function createSector2Feed() {
  let hazards: Sector2HazardHudStateContract | null = null;
  let services: Outpost2ServiceHudStateContract | null = null;
  const ops = () => getSectorOps<Sector2ProgressionOps>('sector2');
  const inOutpost2 = (run: TraitRecord<typeof Run>): boolean => run.scene === 'hub' && run.depth === 1;

  return {
    /** Null outside the foundry and Outpost II. */
    hazards(sim: Sim, run: TraitRecord<typeof Run>): Sector2HazardHudStateContract | null {
      const now =
        isFoundryGround(run.scene, sim.level.tilesetId) || inOutpost2(run)
          ? (ops()?.getAct2HazardHudState(sim) ?? null)
          : null;
      if (now === null || !hazards || !sameHazards(hazards, now)) hazards = now;
      return hazards;
    },
    /** Null outside Outpost II. */
    services(sim: Sim, run: TraitRecord<typeof Run>): Outpost2ServiceHudStateContract | null {
      const now = inOutpost2(run) ? (ops()?.getOutpost2HubHudState(sim) ?? null) : null;
      if (now === null || !services || !sameServices(services, now)) services = now;
      return services;
    },
    reset(): void {
      hazards = null;
      services = null;
    },
  };
}
