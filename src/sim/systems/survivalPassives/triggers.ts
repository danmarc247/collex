/** Passives that answer a dodge, a critical hit or a kill. */
import { round1 } from '../../math/rounding';
import { emitPassiveEvent, type PassiveEventSink, type PassiveProcEvent } from './events';
import { PASSIVE_DEFS } from './passives.data';
import type { PassiveSkillsState } from './state';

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
