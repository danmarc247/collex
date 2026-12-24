import { round4 } from '../../math/rounding';
import { HAZARD_TUNING } from './tuning.data';
import type { TrapSimState, TrapUnit } from './types';

export function applyUnitDamage(
  state: TrapSimState,
  unit: TrapUnit,
  amount: number,
  sourceType: 'slag' | 'vent' | 'arc' | 'projectile',
  sourceId: string,
): void {
  if (!unit.alive || amount <= 0) return;
  const dealt = round4(amount);
  unit.hp = Math.max(0, round4(unit.hp - dealt));
  const killed = unit.hp <= 0;
  if (killed) {
    unit.alive = false;
  }
  state.events.push({
    type: 'unitDamaged',
    unitId: unit.id,
    sourceType,
    sourceId,
    amount: dealt,
    hpRemaining: unit.hp,
    killed,
  });
}

export function applyUnitBurnBuildup(
  state: TrapSimState,
  unit: TrapUnit,
  amount: number,
  sourceId: string,
): void {
  if (!unit.alive || amount <= 0) return;
  unit.burnBuildup = round4(unit.burnBuildup + amount);
  let triggered = false;
  if (unit.burnBuildup >= HAZARD_TUNING.ailments.threshold) {
    unit.burnBuildup = round4(unit.burnBuildup - HAZARD_TUNING.ailments.threshold);
    unit.burnActive = true;
    unit.burnSteps = HAZARD_TUNING.ailments.burnDurationSteps;
    unit.burnTickTimer = HAZARD_TUNING.ailments.burnTickInterval;
    triggered = true;
  }
  state.events.push({
    type: 'ailmentBuildup',
    unitId: unit.id,
    ailment: 'burn',
    buildup: unit.burnBuildup,
    triggered,
    sourceId,
  });
}

export function applyUnitShockBuildup(
  state: TrapSimState,
  unit: TrapUnit,
  amount: number,
  sourceId: string,
): void {
  if (!unit.alive || amount <= 0) return;
  unit.shockBuildup = round4(unit.shockBuildup + amount);
  let triggered = false;
  if (unit.shockBuildup >= HAZARD_TUNING.ailments.threshold) {
    unit.shockBuildup = round4(unit.shockBuildup - HAZARD_TUNING.ailments.threshold);
    unit.shockActive = true;
    unit.shockSteps = HAZARD_TUNING.ailments.shockDurationSteps;
    triggered = true;
  }
  state.events.push({
    type: 'ailmentBuildup',
    unitId: unit.id,
    ailment: 'shock',
    buildup: unit.shockBuildup,
    triggered,
    sourceId,
  });
}

export function applyUnitColdBuildup(
  state: TrapSimState,
  unit: TrapUnit,
  amount: number,
  sourceId: string,
): void {
  if (!unit.alive || amount <= 0) return;
  unit.coldBuildup = round4(unit.coldBuildup + amount);
  let triggered = false;
  if (unit.coldBuildup >= HAZARD_TUNING.coolant.freezeThreshold) {
    unit.coldBuildup = round4(unit.coldBuildup - HAZARD_TUNING.coolant.freezeThreshold);
    unit.frozen = true;
    unit.frozenSteps = HAZARD_TUNING.coolant.freezeDurationSteps;
    unit.speedMult = 0;
    triggered = true;
    state.events.push({
      type: 'unitFrozen',
      unitId: unit.id,
      durationSteps: HAZARD_TUNING.coolant.freezeDurationSteps,
    });
  }
  state.events.push({
    type: 'ailmentBuildup',
    unitId: unit.id,
    ailment: 'cold',
    buildup: unit.coldBuildup,
    triggered,
    sourceId,
  });
}
