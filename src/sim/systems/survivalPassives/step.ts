/** One simulation step of all passives: timers run, buffs start and end. */
import type { Level } from '../../level';
import { round2 } from '../../math/rounding';
import { STIM, stimDose } from '../../tuning';
import { isNearCover } from './cover';
import { emitPassiveEvent, type PassiveEventSink, type PassiveProcEvent } from './events';
import { PASSIVE_DEFS, SURVIVAL_PASSIVE_IDS } from './passives.data';
import type { PassiveSkillsState } from './state';

export interface SurvivalStepInput {
  readonly hp: number;
  readonly maxHp: number;
  readonly dead?: boolean;
  readonly stillSteps?: number;
  readonly nearCover?: boolean;
  readonly level?: Pick<Level, 'w' | 'h' | 'tiles' | 'props'>;
  /** Indices of the destroyed props of `level`. */
  readonly brokenProps?: ReadonlySet<number>;
  readonly x?: number;
  readonly z?: number;
  readonly stims?: number;
  readonly stimHealPct?: number;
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
    stimTotalHeal = stimDose(maxHp, input.stimHealPct);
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
        ? isNearCover(input.level, input.x, input.z, blkDef.coverRange, input.brokenProps)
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
