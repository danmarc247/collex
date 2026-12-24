/** Passives that change damage and ailments the hero takes. */

import { round1 } from '../../math/rounding';
import { PLAYER } from '../../tuning';
import { emitPassiveEvent, type PassiveEventSink, type PassiveProcEvent } from './events';
import { PASSIVE_DEFS } from './passives.data';
import type { PassiveSkillsState } from './state';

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
