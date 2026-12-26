import {
  getActiveFloorDescent,
  getPassiveSkillsState,
  getSectorFloorDescentHudSnapshot,
  type PassiveSkillsState,
  type SectorClearanceState,
  type SectorFloorDescentHudSnapshot,
  SURVIVAL_PASSIVE_IDS,
} from '../sim/systems';
import type { Sim } from '../sim/world/sim';

/** Survival passives for the HUD: a copy that is replaced only when something it shows has changed. */
export interface PassivesFeed {
  read(sim: Sim): PassiveSkillsState;
  reset(): void;
}

const PASSIVE_FIELDS = [
  'capacitorShield',
  'capacitorShieldMax',
  'capacitorShieldSteps',
  'overShield',
  'overShieldMax',
  'carapaceStacks',
  'carapaceSteps',
  'evadePhaseSteps',
  'evadeDeflectReady',
  'adrenalineActive',
] as const satisfies readonly (keyof PassiveSkillsState)[];

function samePassives(a: PassiveSkillsState, b: PassiveSkillsState): boolean {
  for (let i = 0; i < PASSIVE_FIELDS.length; i++) {
    const k = PASSIVE_FIELDS[i];
    if (k && a[k] !== b[k]) return false;
  }
  for (let i = 0; i < SURVIVAL_PASSIVE_IDS.length; i++) {
    const id = SURVIVAL_PASSIVE_IDS[i];
    if (id && (a.unlocked[id] !== b.unlocked[id] || a.cooldowns[id] !== b.cooldowns[id])) return false;
  }
  return true;
}

export function createPassivesFeed(): PassivesFeed {
  let cached: PassiveSkillsState | null = null;
  return {
    read(sim) {
      const live = getPassiveSkillsState(sim);
      if (!cached || !samePassives(cached, live)) {
        cached = { ...live, unlocked: { ...live.unlocked }, cooldowns: { ...live.cooldowns } };
      }
      return cached;
    },
    reset() {
      cached = null;
    },
  };
}

/** Floor counter and boss summon warning of the zone the player is in. */
export interface DescentFeed {
  /** Changes whenever the HUD has something new to show; empty outside a zone. */
  readonly sig: string;
  /** The clearance state while the boss summon counts down, else null. */
  readonly telegraph: SectorClearanceState | null;
  floorDescent(): SectorFloorDescentHudSnapshot | undefined;
}

const EMPTY_DESCENT: DescentFeed = {
  sig: '',
  telegraph: null,
  floorDescent: () => undefined,
};

type ActiveDescent = NonNullable<ReturnType<typeof getActiveFloorDescent>>;

let cachedFeed: DescentFeed | null = null;
let cachedDescent: ActiveDescent | null = null;
let cachedZoneId = '';
let cachedFloor = -1;
let cachedTotalFloors = -1;
let cachedStatus = '';
let cachedDescentOpen = false;
let cachedExtractionOpen = false;
let cachedSealedCount = -1;
let cachedTelegraph: SectorClearanceState | null = null;
let cachedTelegraphTicks = -2;
let cachedBossState = '';
let cachedHudAlert: string | null = null;
let cachedClearancePct = -1;
let cachedInitial = -1;
let cachedDefeated = -1;
let cachedRemaining = -1;
let cachedStragglerActive = false;
let cachedExitUnlocked = false;
let cachedBossLoot = false;
let cachedBeacon: SectorClearanceState['telegraphBeacon'] = null;
let cachedSpawnTile: SectorClearanceState['bossSpawnTile'] = null;

export function readDescent(sim: Sim, bossOnFloor: boolean): DescentFeed {
  const d = getActiveFloorDescent(sim);
  if (!d) return EMPTY_DESCENT;
  const clearance = d.activeClearance;
  const telegraph = !bossOnFloor && clearance?.bossState === 'telegraphing' ? clearance : null;
  const telegraphTicks = telegraph?.bossSummonTelegraph ?? -1;
  const sealedCount = d.sealedFloors.length;
  const bossState = clearance?.bossState ?? '';
  const hudAlert = clearance?.hudAlert ?? null;
  const clearancePct = clearance?.clearancePct ?? -1;
  const initial = clearance?.initialHostiles ?? -1;
  const defeated = clearance?.defeatedHostiles ?? -1;
  const remaining = clearance?.remainingHostiles ?? -1;
  const stragglerActive = clearance?.stragglerPingsActive ?? false;
  const exitUnlocked = clearance?.exitGateUnlocked ?? false;
  const bossLoot = clearance?.guaranteedBossLootAwarded ?? false;
  const beacon = clearance?.telegraphBeacon ?? null;
  const spawnTile = clearance?.bossSpawnTile ?? null;

  if (
    cachedFeed !== null &&
    cachedDescent === d &&
    cachedZoneId === d.zoneId &&
    cachedFloor === d.currentFloor &&
    cachedTotalFloors === d.totalFloors &&
    cachedStatus === d.floorStatus &&
    cachedDescentOpen === d.descentGateOpen &&
    cachedExtractionOpen === d.extractionGateOpen &&
    cachedSealedCount === sealedCount &&
    cachedTelegraph === telegraph &&
    cachedTelegraphTicks === telegraphTicks &&
    cachedBossState === bossState &&
    cachedHudAlert === hudAlert &&
    cachedClearancePct === clearancePct &&
    cachedInitial === initial &&
    cachedDefeated === defeated &&
    cachedRemaining === remaining &&
    cachedStragglerActive === stragglerActive &&
    cachedExitUnlocked === exitUnlocked &&
    cachedBossLoot === bossLoot &&
    cachedBeacon === beacon &&
    cachedSpawnTile === spawnTile
  ) {
    return cachedFeed;
  }

  cachedDescent = d;
  cachedZoneId = d.zoneId;
  cachedFloor = d.currentFloor;
  cachedTotalFloors = d.totalFloors;
  cachedStatus = d.floorStatus;
  cachedDescentOpen = d.descentGateOpen;
  cachedExtractionOpen = d.extractionGateOpen;
  cachedSealedCount = sealedCount;
  cachedTelegraph = telegraph;
  cachedTelegraphTicks = telegraphTicks;
  cachedBossState = bossState;
  cachedHudAlert = hudAlert;
  cachedClearancePct = clearancePct;
  cachedInitial = initial;
  cachedDefeated = defeated;
  cachedRemaining = remaining;
  cachedStragglerActive = stragglerActive;
  cachedExitUnlocked = exitUnlocked;
  cachedBossLoot = bossLoot;
  cachedBeacon = beacon;
  cachedSpawnTile = spawnTile;

  const sig = `${d.zoneId}|${d.currentFloor}/${d.totalFloors}|${d.floorStatus}|${d.descentGateOpen}|${d.extractionGateOpen}|${telegraphTicks}`;
  let localSnapshot: SectorFloorDescentHudSnapshot | undefined;
  cachedFeed = {
    sig,
    telegraph,
    floorDescent() {
      localSnapshot ??= getSectorFloorDescentHudSnapshot(d);
      return localSnapshot;
    },
  };
  return cachedFeed;
}
