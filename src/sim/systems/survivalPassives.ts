/**
 * Pure deterministic Survival Passive Skills System (`src/sim/systems/survivalPassives.ts`).
 *
 * Pure headless deterministic simulation (no renderer, DOM, wall clock, or ambient RNG).
 * All timers, windows, and cooldowns advance in fixed `1/60 s` steps (`60` steps = `1 s`).
 */

import { type ItemSlot, STAT_KEYS, type Stats } from '../items/types';
import { type Level, Tile } from '../level/schema';
import type { Sim } from '../sim';
import { PLAYER, STIM } from '../tuning';

export const SURVIVAL_PASSIVE_IDS = [
  'emergency_capacitor',
  'reactive_carapace',
  'kinetic_siphon',
  'thermal_grounding',
  'evade_phase',
  'adrenaline_surge',
  'auto_stim_injector',
  'reinforced_bulkhead',
] as const;

export type SurvivalPassiveId = (typeof SURVIVAL_PASSIVE_IDS)[number];

export type PassiveUnlockSource = 'item' | 'rig' | 'level' | 'debug';

export type PassiveProcPhase = 'proc' | 'expire' | 'deflect' | 'cheatDeath';

export interface PassiveProcEvent {
  type: 'passiveProc';
  passiveId: SurvivalPassiveId;
  phase: PassiveProcPhase;
  value: number;
  cooldownSteps: number;
}

export type PassiveEventSink = PassiveProcEvent[] | ((ev: PassiveProcEvent) => void);

export interface PassiveDefBase {
  readonly id: SurvivalPassiveId;
  readonly code: string;
  readonly name: string;
  readonly unlockLevel: number | null;
  readonly cooldownSteps: number;
  readonly staticStats: Readonly<Stats>;
  readonly [key: string]: unknown;
}

export const PASSIVE_DEFS = {
  emergency_capacitor: {
    id: 'emergency_capacitor',
    code: 'CAP',
    name: 'Emergency Capacitor',
    unlockLevel: 18,
    cooldownSteps: 2700,
    hpFloorPct: 0.15,
    shieldDurationSteps: 120,
    shieldMaxPct: 0.5,
    minShieldAmount: 25,
    staticStats: { retention: 12 } as Readonly<Stats>,
  },
  reactive_carapace: {
    id: 'reactive_carapace',
    code: 'CAR',
    name: 'Reactive Carapace',
    unlockLevel: 7,
    cooldownSteps: 0,
    durationSteps: 240,
    maxStacks: 5,
    drPerStack: 0.07,
    maxDr: 0.35,
    armorPerStack: 8,
    staticStats: { armor: 6 } as Readonly<Stats>,
  },
  kinetic_siphon: {
    id: 'kinetic_siphon',
    code: 'SIP',
    name: 'Kinetic Siphon',
    unlockLevel: 5,
    cooldownSteps: 0,
    critHpRestore: 3,
    critShieldRestore: 6,
    killHpRestore: 6,
    killShieldRestore: 12,
    shieldCapBase: 50,
    shieldCapPct: 0.4,
    shieldDurationSteps: 300,
    staticStats: { leechPct: 2 } as Readonly<Stats>,
  },
  thermal_grounding: {
    id: 'thermal_grounding',
    code: 'GND',
    name: 'Thermal Grounding',
    unlockLevel: 9,
    cooldownSteps: 0,
    buildupMult: 0.7,
    dotMult: 0.75,
    staticStats: { armor: 4, retention: 6 } as Readonly<Stats>,
  },
  evade_phase: {
    id: 'evade_phase',
    code: 'EVD',
    name: 'Evade Phase',
    unlockLevel: 11,
    cooldownSteps: 0,
    windowSteps: 90,
    damageReduction: 0.3,
    deflectCharges: 1,
    staticStats: { dodgeDistancePct: 6 } as Readonly<Stats>,
  },
  adrenaline_surge: {
    id: 'adrenaline_surge',
    code: 'ADR',
    name: 'Adrenaline Surge',
    unlockLevel: 13,
    cooldownSteps: 0,
    hpThresholdPct: 0.35,
    moveSpeedBonusPct: 25,
    energyRegenBonusPct: 40,
    energyRegenMult: 1.4,
    dodgeCooldownRateMult: 1.5,
    staticStats: { caffeine: 10 } as Readonly<Stats>,
  },
  auto_stim_injector: {
    id: 'auto_stim_injector',
    code: 'STM',
    name: 'Auto-Stim Injector',
    unlockLevel: 15,
    cooldownSteps: 600,
    hpThresholdPct: 0.2,
    staticStats: { retention: 8 } as Readonly<Stats>,
  },
  reinforced_bulkhead: {
    id: 'reinforced_bulkhead',
    code: 'BLK',
    name: 'Reinforced Bulkhead',
    unlockLevel: 3,
    cooldownSteps: 0,
    stillThresholdSteps: 15,
    coverRange: 1.25,
    overShieldMaxBase: 30,
    overShieldMaxPct: 0.3,
    regenPerStep: 0.5,
    decayPerStep: 0.15,
    decayGraceSteps: 90,
    staticStats: { armor: 8 } as Readonly<Stats>,
  },
} as const satisfies Record<SurvivalPassiveId, PassiveDefBase>;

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

function makePassiveRecord<T>(factory: () => T): Record<SurvivalPassiveId, T> {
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

function emitPassiveEvent(
  events: PassiveProcEvent[],
  sink: PassiveEventSink | undefined,
  ev: PassiveProcEvent,
): void {
  events.push(ev);
  if (!sink) return;
  if (typeof sink === 'function') sink(ev);
  else sink.push(ev);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function parsePassiveId(raw: string | undefined | null): SurvivalPassiveId | null {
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

export interface PassiveGrantItemLike {
  readonly base?: string;
  readonly effects?: readonly string[];
  readonly affixes?: readonly { readonly id: string }[];
  readonly passives?: readonly SurvivalPassiveId[];
  readonly sockets?: {
    readonly lens?: PassiveGrantItemLike | null;
    readonly cue?: PassiveGrantItemLike | null;
  } | null;
}

export interface PassiveUnlockInput {
  readonly equipped?:
    | Partial<Record<ItemSlot, PassiveGrantItemLike | null>>
    | readonly (PassiveGrantItemLike | null | undefined)[];
  readonly rigModules?: readonly (PassiveGrantItemLike | SurvivalPassiveId | string | null | undefined)[];
  readonly level?: number;
  readonly explicit?: readonly SurvivalPassiveId[];
  readonly targetStats?: Stats;
}

function collectFromItem(
  item: PassiveGrantItemLike | null | undefined,
  source: PassiveUnlockSource,
  grant: (id: SurvivalPassiveId, src: PassiveUnlockSource) => void,
): void {
  if (!item) return;
  const fromBase = parsePassiveId(item.base);
  if (fromBase) grant(fromBase, source);
  if (item.passives) {
    for (const p of item.passives) {
      const parsed = parsePassiveId(p);
      if (parsed) grant(parsed, source);
    }
  }
  if (item.effects) {
    for (const eff of item.effects) {
      const parsed = parsePassiveId(eff);
      if (parsed) grant(parsed, source);
    }
  }
  if (item.affixes) {
    for (const aff of item.affixes) {
      const parsed = parsePassiveId(aff.id);
      if (parsed) grant(parsed, source);
    }
  }
  if (item.sockets) {
    collectFromItem(item.sockets.lens, 'rig', grant);
    collectFromItem(item.sockets.cue, 'rig', grant);
  }
}

/**
 * Recomputes unlocked survival passives from equipped items, Rig Frame modules,
 * `Run.level` milestones, and explicit grants, and returns aggregated static defensive stats.
 */
export function recomputePassiveUnlocks(state: PassiveSkillsState, input: PassiveUnlockInput): Stats {
  const nextSources = makePassiveRecord<PassiveUnlockSource[]>(() => []);

  const grant = (id: SurvivalPassiveId, src: PassiveUnlockSource) => {
    const arr = nextSources[id];
    if (!arr.includes(src)) arr.push(src);
  };

  if (input.equipped) {
    const items = Array.isArray(input.equipped)
      ? input.equipped
      : Object.values(input.equipped as Partial<Record<ItemSlot, PassiveGrantItemLike | null>>);
    for (const item of items) {
      collectFromItem(item, 'item', grant);
    }
  }

  if (input.rigModules) {
    for (const mod of input.rigModules) {
      if (!mod) continue;
      if (typeof mod === 'string') {
        const parsed = parsePassiveId(mod);
        if (parsed) grant(parsed, 'rig');
      } else {
        collectFromItem(mod, 'rig', grant);
      }
    }
  }

  if (input.level !== undefined) {
    for (const id of SURVIVAL_PASSIVE_IDS) {
      const milestone = PASSIVE_DEFS[id].unlockLevel;
      if (milestone !== null && input.level >= milestone) {
        grant(id, 'level');
      }
    }
  }

  if (input.explicit) {
    for (const id of input.explicit) {
      const parsed = parsePassiveId(id);
      if (parsed) grant(parsed, 'debug');
    }
  }

  const staticBonuses: Stats = {};
  for (const id of SURVIVAL_PASSIVE_IDS) {
    const srcs = nextSources[id];
    const isUnlocked = srcs.length > 0;
    state.unlocked[id] = isUnlocked;
    state.sources[id] = srcs;
    if (isUnlocked) {
      const defStats = PASSIVE_DEFS[id].staticStats;
      for (const k of STAT_KEYS) {
        const v = defStats[k];
        if (v !== undefined) {
          staticBonuses[k] = (staticBonuses[k] ?? 0) + v;
        }
      }
    } else {
      clearLockedPassiveState(state, id);
    }
  }

  if (input.targetStats) {
    for (const k of STAT_KEYS) {
      const v = staticBonuses[k];
      if (v !== undefined) {
        input.targetStats[k] = (input.targetStats[k] ?? 0) + v;
      }
    }
  }

  return staticBonuses;
}

function clearLockedPassiveState(state: PassiveSkillsState, id: SurvivalPassiveId): void {
  switch (id) {
    case 'reactive_carapace':
      state.carapaceStacks = 0;
      state.carapaceSteps = 0;
      break;
    case 'evade_phase':
      state.evadePhaseSteps = 0;
      state.evadeDeflectReady = false;
      break;
    case 'adrenaline_surge':
      state.adrenalineActive = false;
      state.dodgeCooldownCarry = 0;
      break;
    case 'reinforced_bulkhead':
      state.overShield = 0;
      state.overShieldMax = 0;
      state.overShieldGraceSteps = 0;
      break;
    case 'emergency_capacitor':
    case 'kinetic_siphon':
      if (!state.unlocked.emergency_capacitor && !state.unlocked.kinetic_siphon) {
        state.capacitorShield = 0;
        state.capacitorShieldMax = 0;
        state.capacitorShieldSteps = 0;
      }
      break;
    case 'thermal_grounding':
    case 'auto_stim_injector':
      break;
  }
}

/** Checks whether `(x, z)` is adjacent to a wall tile or solid prop within `range` metres. */
export function isNearCover(
  level: Pick<Level, 'w' | 'h' | 'tiles' | 'props'>,
  x: number,
  z: number,
  range: number = PASSIVE_DEFS.reinforced_bulkhead.coverRange,
): boolean {
  const r2 = range * range;
  const cx = Math.floor(x);
  const cz = Math.floor(z);
  const span = Math.ceil(range);

  for (let dz = -span; dz <= span; dz++) {
    const ty = cz + dz;
    if (ty < 0 || ty >= level.h) continue;
    for (let dx = -span; dx <= span; dx++) {
      const tx = cx + dx;
      if (tx < 0 || tx >= level.w) continue;
      const tile = level.tiles[ty * level.w + tx];
      if (tile !== Tile.WALL) continue;
      const nearX = Math.max(tx, Math.min(x, tx + 1));
      const nearZ = Math.max(ty, Math.min(z, ty + 1));
      const distX = x - nearX;
      const distZ = z - nearZ;
      if (distX * distX + distZ * distZ <= r2) return true;
    }
  }

  for (const prop of level.props) {
    if (!prop.solid) continue;
    const distX = prop.x - x;
    const distZ = prop.z - z;
    if (distX * distX + distZ * distZ <= r2) return true;
  }

  return false;
}

export interface SurvivalStepInput {
  readonly hp: number;
  readonly maxHp: number;
  readonly dead?: boolean;
  readonly stillSteps?: number;
  readonly nearCover?: boolean;
  readonly level?: Pick<Level, 'w' | 'h' | 'tiles' | 'props'>;
  readonly x?: number;
  readonly z?: number;
  readonly stims?: number;
  readonly stimActive?: boolean;
  readonly dodgeCooldown?: number;
}

export interface SurvivalStepResult {
  readonly hp: number;
  readonly stims: number;
  readonly stimTriggered: boolean;
  readonly stimInstantHeal: number;
  readonly stimTotalHeal: number;
  readonly stimSteps: number;
  readonly stimPerStep: number;
  readonly moveSpeedBonusPct: number;
  readonly moveSpeedMult: number;
  readonly energyRegenMult: number;
  readonly energyRegenBonusPct: number;
  readonly dodgeCooldownBonusDecrement: number;
  readonly armorBonus: number;
  readonly events: PassiveProcEvent[];
}

/**
 * Advances survival passives by one fixed `1/60 s` step: ticks cooldowns, active windows,
 * `Auto-Stim Injector`, `Adrenaline Surge`, and `Reinforced Bulkhead` Over-Shield.
 */
export function survivalPassiveStep(
  state: PassiveSkillsState,
  input: SurvivalStepInput,
  sink?: PassiveEventSink,
): SurvivalStepResult {
  const events: PassiveProcEvent[] = [];
  const maxHp = Math.max(1, input.maxHp);
  let hp = input.hp;
  let stims = input.stims ?? 0;

  if (input.dead || hp <= 0) {
    state.adrenalineActive = false;
    state.evadePhaseSteps = 0;
    state.evadeDeflectReady = false;
    state.carapaceStacks = 0;
    state.carapaceSteps = 0;
    state.capacitorShield = 0;
    state.capacitorShieldSteps = 0;
    state.overShield = 0;
    state.overShieldGraceSteps = 0;
    state.dodgeCooldownCarry = 0;
    return {
      hp: Math.max(0, hp),
      stims,
      stimTriggered: false,
      stimInstantHeal: 0,
      stimTotalHeal: 0,
      stimSteps: 0,
      stimPerStep: 0,
      moveSpeedBonusPct: 0,
      moveSpeedMult: 1,
      energyRegenMult: 1,
      energyRegenBonusPct: 0,
      dodgeCooldownBonusDecrement: 0,
      armorBonus: 0,
      events,
    };
  }

  for (const id of SURVIVAL_PASSIVE_IDS) {
    if (state.cooldowns[id] > 0) state.cooldowns[id]--;
  }

  if (state.capacitorShieldSteps > 0) {
    state.capacitorShieldSteps--;
    if (state.capacitorShieldSteps === 0 && state.capacitorShield > 0) {
      state.capacitorShield = 0;
      emitPassiveEvent(events, sink, {
        type: 'passiveProc',
        passiveId: 'emergency_capacitor',
        phase: 'expire',
        value: 0,
        cooldownSteps: state.cooldowns.emergency_capacitor,
      });
    }
  }

  if (state.carapaceSteps > 0) {
    state.carapaceSteps--;
    if (state.carapaceSteps === 0 && state.carapaceStacks > 0) {
      state.carapaceStacks = 0;
      emitPassiveEvent(events, sink, {
        type: 'passiveProc',
        passiveId: 'reactive_carapace',
        phase: 'expire',
        value: 0,
        cooldownSteps: 0,
      });
    }
  }

  if (state.evadePhaseSteps > 0) {
    state.evadePhaseSteps--;
    if (state.evadePhaseSteps === 0) {
      state.evadeDeflectReady = false;
      emitPassiveEvent(events, sink, {
        type: 'passiveProc',
        passiveId: 'evade_phase',
        phase: 'expire',
        value: 0,
        cooldownSteps: 0,
      });
    }
  }

  // Auto-Stim Injector (<20% HP automatic stim trigger when stims > 0).
  let stimTriggered = false;
  let stimInstantHeal = 0;
  let stimTotalHeal = 0;
  let stimSteps = 0;
  let stimPerStep = 0;
  const autoStimDef = PASSIVE_DEFS.auto_stim_injector;
  if (
    state.unlocked.auto_stim_injector &&
    hp / maxHp < autoStimDef.hpThresholdPct &&
    stims > 0 &&
    !input.stimActive &&
    state.cooldowns.auto_stim_injector === 0
  ) {
    stims--;
    stimTriggered = true;
    stimTotalHeal = maxHp * STIM.healShare;
    stimInstantHeal = stimTotalHeal * 0.35;
    stimSteps = STIM.steps;
    stimPerStep = (stimTotalHeal - stimInstantHeal) / STIM.steps;
    hp = Math.min(maxHp, hp + stimInstantHeal);
    state.cooldowns.auto_stim_injector = autoStimDef.cooldownSteps;
    emitPassiveEvent(events, sink, {
      type: 'passiveProc',
      passiveId: 'auto_stim_injector',
      phase: 'proc',
      value: Math.round(stimTotalHeal),
      cooldownSteps: state.cooldowns.auto_stim_injector,
    });
  }

  // Adrenaline Surge (<35% HP: +25% move speed, +40% energy regen, faster dodge cooldown).
  const adrDef = PASSIVE_DEFS.adrenaline_surge;
  const adrActive = state.unlocked.adrenaline_surge && hp / maxHp < adrDef.hpThresholdPct;
  if (adrActive !== state.adrenalineActive) {
    state.adrenalineActive = adrActive;
    emitPassiveEvent(events, sink, {
      type: 'passiveProc',
      passiveId: 'adrenaline_surge',
      phase: adrActive ? 'proc' : 'expire',
      value: adrActive ? adrDef.moveSpeedBonusPct : 0,
      cooldownSteps: 0,
    });
  }

  let moveSpeedBonusPct = 0;
  let moveSpeedMult = 1;
  let energyRegenMult = 1;
  let energyRegenBonusPct = 0;
  let dodgeCooldownBonusDecrement = 0;

  if (state.adrenalineActive) {
    moveSpeedBonusPct = adrDef.moveSpeedBonusPct;
    moveSpeedMult = 1 + adrDef.moveSpeedBonusPct / 100;
    energyRegenMult = adrDef.energyRegenMult;
    energyRegenBonusPct = adrDef.energyRegenBonusPct;
    if ((input.dodgeCooldown ?? 0) > 0) {
      state.dodgeCooldownCarry += adrDef.dodgeCooldownRateMult - 1;
      dodgeCooldownBonusDecrement = Math.floor(state.dodgeCooldownCarry);
      state.dodgeCooldownCarry -= dodgeCooldownBonusDecrement;
    } else {
      state.dodgeCooldownCarry = 0;
    }
  } else {
    state.dodgeCooldownCarry = 0;
  }

  // Reinforced Bulkhead (cover/stillness Over-Shield regeneration).
  const blkDef = PASSIVE_DEFS.reinforced_bulkhead;
  if (state.unlocked.reinforced_bulkhead) {
    const cap = Math.max(blkDef.overShieldMaxBase, Math.round(maxHp * blkDef.overShieldMaxPct));
    state.overShieldMax = cap;
    const inCover =
      input.nearCover ??
      (input.level && input.x !== undefined && input.z !== undefined
        ? isNearCover(input.level, input.x, input.z, blkDef.coverRange)
        : false);
    const still = (input.stillSteps ?? 0) >= blkDef.stillThresholdSteps;

    if (inCover || still) {
      state.overShieldGraceSteps = blkDef.decayGraceSteps;
      if (state.overShield < cap) {
        const prev = state.overShield;
        state.overShield = Math.min(cap, round2(state.overShield + blkDef.regenPerStep));
        if (prev === 0 && state.overShield > 0) {
          emitPassiveEvent(events, sink, {
            type: 'passiveProc',
            passiveId: 'reinforced_bulkhead',
            phase: 'proc',
            value: state.overShield,
            cooldownSteps: 0,
          });
        }
      }
    } else if (state.overShieldGraceSteps > 0) {
      state.overShieldGraceSteps--;
    } else if (state.overShield > 0) {
      state.overShield = Math.max(0, round2(state.overShield - blkDef.decayPerStep));
      if (state.overShield === 0) {
        emitPassiveEvent(events, sink, {
          type: 'passiveProc',
          passiveId: 'reinforced_bulkhead',
          phase: 'expire',
          value: 0,
          cooldownSteps: 0,
        });
      }
    }
  } else {
    state.overShield = 0;
    state.overShieldMax = 0;
    state.overShieldGraceSteps = 0;
  }

  const armorBonus = state.unlocked.reactive_carapace
    ? state.carapaceStacks * PASSIVE_DEFS.reactive_carapace.armorPerStack
    : 0;

  return {
    hp,
    stims,
    stimTriggered,
    stimInstantHeal,
    stimTotalHeal,
    stimSteps,
    stimPerStep,
    moveSpeedBonusPct,
    moveSpeedMult,
    energyRegenMult,
    energyRegenBonusPct,
    dodgeCooldownBonusDecrement,
    armorBonus,
    events,
  };
}

/** Arms `Evade Phase` (`90`-step span, `30%` DR, `1` projectile deflection charge) on dodge start. */
export function onSurvivalDodge(state: PassiveSkillsState, sink?: PassiveEventSink): PassiveProcEvent[] {
  const events: PassiveProcEvent[] = [];
  if (!state.unlocked.evade_phase) return events;
  const def = PASSIVE_DEFS.evade_phase;
  state.evadePhaseSteps = def.windowSteps;
  state.evadeDeflectReady = true;
  emitPassiveEvent(events, sink, {
    type: 'passiveProc',
    passiveId: 'evade_phase',
    phase: 'proc',
    value: def.windowSteps,
    cooldownSteps: 0,
  });
  return events;
}

export interface SurvivalCritOrKillInput {
  readonly kind: 'crit' | 'kill';
  readonly hp: number;
  readonly maxHp: number;
}

export interface SurvivalCritOrKillResult {
  readonly hp: number;
  readonly hpRestored: number;
  readonly shieldRestored: number;
  readonly events: PassiveProcEvent[];
}

/** Applies `Kinetic Siphon` HP restore and Capacitor Shield recharge on player crits and kills. */
export function onSurvivalCritOrKill(
  state: PassiveSkillsState,
  input: SurvivalCritOrKillInput,
  sink?: PassiveEventSink,
): SurvivalCritOrKillResult {
  const events: PassiveProcEvent[] = [];
  if (!state.unlocked.kinetic_siphon || input.hp <= 0) {
    return { hp: input.hp, hpRestored: 0, shieldRestored: 0, events };
  }

  const def = PASSIVE_DEFS.kinetic_siphon;
  const maxHp = Math.max(1, input.maxHp);
  const hpGain = input.kind === 'kill' ? def.killHpRestore : def.critHpRestore;
  const shieldGain = input.kind === 'kill' ? def.killShieldRestore : def.critShieldRestore;

  const nextHp = Math.min(maxHp, round1(input.hp + hpGain));
  const hpRestored = Math.max(0, round1(nextHp - input.hp));

  const shieldCap = Math.max(
    state.capacitorShieldMax,
    def.shieldCapBase,
    Math.round(maxHp * def.shieldCapPct),
  );
  state.capacitorShieldMax = shieldCap;
  const prevShield = state.capacitorShield;
  state.capacitorShield = Math.min(shieldCap, round1(state.capacitorShield + shieldGain));
  state.capacitorShieldSteps = Math.max(state.capacitorShieldSteps, def.shieldDurationSteps);
  const shieldRestored = Math.max(0, round1(state.capacitorShield - prevShield));

  emitPassiveEvent(events, sink, {
    type: 'passiveProc',
    passiveId: 'kinetic_siphon',
    phase: 'proc',
    value: round1(hpRestored + shieldRestored),
    cooldownSteps: 0,
  });

  return { hp: nextHp, hpRestored, shieldRestored, events };
}

export interface SurvivalDamageInput {
  readonly rawDamage: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly baseArmor?: number;
  readonly isProjectile?: boolean;
  readonly alreadyMitigatedByArmor?: boolean;
  readonly godMode?: boolean;
}

export interface SurvivalDamageResult {
  readonly hp: number;
  readonly damageToHp: number;
  readonly absorbedByShield: number;
  readonly postMitigationDamage: number;
  readonly deflected: boolean;
  readonly cheatDeathTriggered: boolean;
  readonly killed: boolean;
  readonly events: PassiveProcEvent[];
}

/**
 * Resolves incoming damage through `Evade Phase` projectile deflection and DR, `Reactive Carapace`
 * armor + stacking DR, Capacitor Shield / Over-Shield absorption, and `Emergency Capacitor` cheat-death.
 */
export function applySurvivalIncomingDamage(
  state: PassiveSkillsState,
  input: SurvivalDamageInput,
  sink?: PassiveEventSink,
): SurvivalDamageResult {
  const events: PassiveProcEvent[] = [];
  const maxHp = Math.max(1, input.maxHp);

  if (input.hp <= 0) {
    return {
      hp: 0,
      damageToHp: 0,
      absorbedByShield: 0,
      postMitigationDamage: 0,
      deflected: false,
      cheatDeathTriggered: false,
      killed: true,
      events,
    };
  }

  // 1. Evade Phase single-projectile deflection.
  if (
    input.isProjectile &&
    state.unlocked.evade_phase &&
    state.evadePhaseSteps > 0 &&
    state.evadeDeflectReady
  ) {
    state.evadeDeflectReady = false;
    emitPassiveEvent(events, sink, {
      type: 'passiveProc',
      passiveId: 'evade_phase',
      phase: 'deflect',
      value: 0,
      cooldownSteps: 0,
    });
    return {
      hp: input.hp,
      damageToHp: 0,
      absorbedByShield: 0,
      postMitigationDamage: 0,
      deflected: true,
      cheatDeathTriggered: false,
      killed: false,
      events,
    };
  }

  // 2. Armor + Reactive Carapace + Evade Phase percentage DR.
  const carapaceDef = PASSIVE_DEFS.reactive_carapace;
  const evadeDef = PASSIVE_DEFS.evade_phase;

  const carapaceArmor = state.unlocked.reactive_carapace
    ? state.carapaceStacks * carapaceDef.armorPerStack
    : 0;
  const totalArmor = Math.max(0, (input.baseArmor ?? 0) + carapaceArmor);

  const afterArmor = input.alreadyMitigatedByArmor
    ? Math.max(0, input.rawDamage)
    : (Math.max(0, input.rawDamage) * PLAYER.armorScale) / (PLAYER.armorScale + totalArmor);

  const carapaceDr = state.unlocked.reactive_carapace
    ? Math.min(carapaceDef.maxDr, state.carapaceStacks * carapaceDef.drPerStack)
    : 0;
  const evadeDr = state.unlocked.evade_phase && state.evadePhaseSteps > 0 ? evadeDef.damageReduction : 0;

  const postMitigationDamage =
    input.rawDamage <= 0 ? 0 : Math.max(1, round1(afterArmor * (1 - carapaceDr) * (1 - evadeDr)));

  // 3. Shield absorption: Capacitor Shield first, then Over-Shield.
  let remaining = postMitigationDamage;
  let absorbedByShield = 0;

  if (state.capacitorShield > 0 && remaining > 0) {
    const capAbsorb = Math.min(state.capacitorShield, remaining);
    state.capacitorShield = Math.max(0, round1(state.capacitorShield - capAbsorb));
    remaining = Math.max(0, round1(remaining - capAbsorb));
    absorbedByShield = round1(absorbedByShield + capAbsorb);
  }

  if (state.overShield > 0 && remaining > 0) {
    const overAbsorb = Math.min(state.overShield, remaining);
    state.overShield = Math.max(0, round1(state.overShield - overAbsorb));
    remaining = Math.max(0, round1(remaining - overAbsorb));
    absorbedByShield = round1(absorbedByShield + overAbsorb);
  }

  // 4. HP reduction + Emergency Capacitor cheat-death.
  let nextHp = Math.max(input.godMode ? 1 : 0, round1(input.hp - remaining));
  let cheatDeathTriggered = false;
  const capDef = PASSIVE_DEFS.emergency_capacitor;

  if (
    nextHp <= 0 &&
    !input.godMode &&
    state.unlocked.emergency_capacitor &&
    state.cooldowns.emergency_capacitor === 0
  ) {
    cheatDeathTriggered = true;
    nextHp = Math.max(1, round1(maxHp * capDef.hpFloorPct));
    const shieldAmount = Math.max(capDef.minShieldAmount, Math.round(maxHp * capDef.shieldMaxPct));
    state.capacitorShield = Math.max(state.capacitorShield, shieldAmount);
    state.capacitorShieldMax = Math.max(state.capacitorShieldMax, shieldAmount);
    state.capacitorShieldSteps = capDef.shieldDurationSteps;
    state.cooldowns.emergency_capacitor = capDef.cooldownSteps;
    emitPassiveEvent(events, sink, {
      type: 'passiveProc',
      passiveId: 'emergency_capacitor',
      phase: 'cheatDeath',
      value: nextHp,
      cooldownSteps: state.cooldowns.emergency_capacitor,
    });
  }

  const killed = nextHp <= 0;

  // 5. Reactive Carapace stack gain on surviving hit.
  if (!killed && state.unlocked.reactive_carapace) {
    state.carapaceStacks = Math.min(carapaceDef.maxStacks, state.carapaceStacks + 1);
    state.carapaceSteps = carapaceDef.durationSteps;
    emitPassiveEvent(events, sink, {
      type: 'passiveProc',
      passiveId: 'reactive_carapace',
      phase: 'proc',
      value: state.carapaceStacks,
      cooldownSteps: 0,
    });
  }

  return {
    hp: nextHp,
    damageToHp: remaining,
    absorbedByShield,
    postMitigationDamage,
    deflected: false,
    cheatDeathTriggered,
    killed,
    events,
  };
}

/** Multiplier applied to incoming ailment (`burn`/`poison`/`shock`) buildup from `Thermal Grounding`. */
export function thermalGroundingBuildupMult(state: PassiveSkillsState): number {
  return state.unlocked.thermal_grounding ? PASSIVE_DEFS.thermal_grounding.buildupMult : 1;
}

/** Multiplier applied to active DoT tick damage from `Thermal Grounding`. */
export function thermalGroundingDotMult(state: PassiveSkillsState): number {
  return state.unlocked.thermal_grounding ? PASSIVE_DEFS.thermal_grounding.dotMult : 1;
}
