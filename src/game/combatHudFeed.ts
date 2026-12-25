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

export function readDescent(sim: Sim, bossOnFloor: boolean): DescentFeed {
  const d = getActiveFloorDescent(sim);
  const clearance = d?.activeClearance ?? null;
  const telegraph = !bossOnFloor && clearance?.bossState === 'telegraphing' ? clearance : null;
  return {
    sig: d
      ? `${d.zoneId}|${d.currentFloor}/${d.totalFloors}|${d.floorStatus}|${d.descentGateOpen}|${d.extractionGateOpen}|${telegraph?.bossSummonTelegraph ?? -1}`
      : '',
    telegraph,
    floorDescent: () => (d ? getSectorFloorDescentHudSnapshot(d) : undefined),
  };
}
