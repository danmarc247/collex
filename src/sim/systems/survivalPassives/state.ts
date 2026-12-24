/** Timers and unlocks of the passives, kept per world. */
import type { Sim } from '../../world/sim';
import { type PassiveUnlockSource, SURVIVAL_PASSIVE_IDS, type SurvivalPassiveId } from './passives.data';

export interface PassiveSkillsState {
  unlocked: Record<SurvivalPassiveId, boolean>;
  sources: Record<SurvivalPassiveId, PassiveUnlockSource[]>;
  cooldowns: Record<SurvivalPassiveId, number>;
  capacitorShield: number;
  capacitorShieldMax: number;
  capacitorShieldSteps: number;
  overShield: number;
  overShieldMax: number;
  overShieldGraceSteps: number;
  carapaceStacks: number;
  carapaceSteps: number;
  evadePhaseSteps: number;
  evadeDeflectReady: boolean;
  adrenalineActive: boolean;
  dodgeCooldownCarry: number;
}

const PASSIVE_ID_SET: ReadonlySet<string> = new Set(SURVIVAL_PASSIVE_IDS);

export function makePassiveRecord<T>(factory: () => T): Record<SurvivalPassiveId, T> {
  return {
    emergency_capacitor: factory(),
    reactive_carapace: factory(),
    kinetic_siphon: factory(),
    thermal_grounding: factory(),
    evade_phase: factory(),
    adrenaline_surge: factory(),
    auto_stim_injector: factory(),
    reinforced_bulkhead: factory(),
  };
}

export function parsePassiveId(raw: string | undefined | null): SurvivalPassiveId | null {
  if (!raw) return null;
  const trimmed = raw.startsWith('passive:') ? raw.slice('passive:'.length) : raw;
  return PASSIVE_ID_SET.has(trimmed) ? (trimmed as SurvivalPassiveId) : null;
}

const worldPassives = new WeakMap<object, PassiveSkillsState>();

/** Returns the per-world survival passives state, initializing it on first access. */
export function getPassiveSkillsState(sim: Sim): PassiveSkillsState {
  let state = worldPassives.get(sim.world);
  if (!state) {
    state = createPassiveSkillsState();
    worldPassives.set(sim.world, state);
  }
  return state;
}

/** Creates a fresh deterministic `PassiveSkillsState`. */
export function createPassiveSkillsState(
  initialUnlocked?: Partial<Record<SurvivalPassiveId, boolean | readonly PassiveUnlockSource[]>>,
): PassiveSkillsState {
  const unlocked = makePassiveRecord(() => false);
  const sources = makePassiveRecord<PassiveUnlockSource[]>(() => []);
  const cooldowns = makePassiveRecord(() => 0);

  if (initialUnlocked) {
    for (const id of SURVIVAL_PASSIVE_IDS) {
      const entry = initialUnlocked[id];
      if (entry === true) {
        unlocked[id] = true;
        sources[id] = ['debug'];
      } else if (Array.isArray(entry) && entry.length > 0) {
        unlocked[id] = true;
        sources[id] = [...entry];
      }
    }
  }

  return {
    unlocked,
    sources,
    cooldowns,
    capacitorShield: 0,
    capacitorShieldMax: 0,
    capacitorShieldSteps: 0,
    overShield: 0,
    overShieldMax: 0,
    overShieldGraceSteps: 0,
    carapaceStacks: 0,
    carapaceSteps: 0,
    evadePhaseSteps: 0,
    evadeDeflectReady: false,
    adrenalineActive: false,
    dodgeCooldownCarry: 0,
  };
}

/** Clears transient windows, shields, stacks, and cooldowns on hub return or respawn. */
export function resetPassiveTransientState(state: PassiveSkillsState): void {
  for (const id of SURVIVAL_PASSIVE_IDS) {
    state.cooldowns[id] = 0;
  }
  state.capacitorShield = 0;
  state.capacitorShieldMax = 0;
  state.capacitorShieldSteps = 0;
  state.overShield = 0;
  state.overShieldMax = 0;
  state.overShieldGraceSteps = 0;
  state.carapaceStacks = 0;
  state.carapaceSteps = 0;
  state.evadePhaseSteps = 0;
  state.evadeDeflectReady = false;
  state.adrenalineActive = false;
  state.dodgeCooldownCarry = 0;
}
