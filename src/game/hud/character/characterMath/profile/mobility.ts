/** Mobility section: move speed and dodge. */

import { PASSIVE_DEFS } from '../../../../../sim/systems/survivalPassives';
import { DODGE, PLAYER } from '../../../../../sim/tuning';
import { fmt1 } from '../format';
import { STEPS_PER_SECOND } from '../numbers';
import type { CombatStatsInput } from '../skillTypes';
import { buildFormulaEntry } from './formula';
import type { CombatMobilitySummary } from './types';

/** The mobility section without its formula texts. */
export type MobilityNumbers = Omit<CombatMobilitySummary, 'formulas'>;

/** Cooldown factor of the sheet's cooldown reduction, never below a fifth. */
const cooldownFactor = (cooldownPct: number): number => Math.max(0.2, 1 - cooldownPct / 100);

export function mobilityNumbers(stats: CombatStatsInput, adrenalineActive: boolean): MobilityNumbers {
  const moveSpeedPct = stats.moveSpeedPct ?? 0;
  const moveSpeedBonusPct = adrenalineActive ? PASSIVE_DEFS.adrenaline_surge.moveSpeedBonusPct : 0;
  const moveSpeedMps = PLAYER.speed * (1 + moveSpeedPct / 100) * (1 + moveSpeedBonusPct / 100);
  const moveSpeedScalePct = 100 + moveSpeedPct + moveSpeedBonusPct;

  const dodgeDistancePct = stats.dodgeDistancePct ?? 0;
  const dodgeDistanceM = DODGE.distance * (1 + dodgeDistancePct / 100);
  const cooldownPct = stats.cooldownPct ?? 0;
  const dodgeRecoverySteps = Math.round(DODGE.cooldown * cooldownFactor(cooldownPct));
  const dodgeCooldownSteps = DODGE.steps + dodgeRecoverySteps;
  const dodgeCooldownSec = dodgeCooldownSteps / STEPS_PER_SECOND;
  const dodgeRecoverySec = dodgeRecoverySteps / STEPS_PER_SECOND;
  const dodgeIframesSteps = DODGE.iframes;
  const dodgeIframesSec = dodgeIframesSteps / STEPS_PER_SECOND;

  return {
    moveSpeedMps,
    baseMoveSpeedMps: PLAYER.speed,
    moveSpeedPct,
    moveSpeedBonusPct,
    moveSpeedScalePct,
    dodgeDistanceM,
    baseDodgeDistanceM: DODGE.distance,
    dodgeDistancePct,
    dodgeCooldownSteps,
    dodgeCooldownSec,
    dodgeRecoverySteps,
    dodgeRecoverySec,
    cooldownPct,
    dodgeIframesSteps,
    dodgeIframesSec,
    dodgeEnergyCost: DODGE.cost,
  };
}

export function mobilityFormulas(mobility: MobilityNumbers) {
  const { moveSpeedPct, moveSpeedBonusPct, moveSpeedMps, dodgeDistancePct, dodgeDistanceM } = mobility;
  const { dodgeCooldownSec, dodgeCooldownSteps, cooldownPct } = mobility;
  return {
    moveSpeed: buildFormulaEntry(
      'moveSpeed',
      'Move Speed',
      `Move Speed = ${PLAYER.speed} m/s × (1 + MoveSpeed% / 100)`,
      `Move Speed = ${PLAYER.speed} × (1 + ${fmt1(moveSpeedPct)}% / 100)${moveSpeedBonusPct > 0 ? ` × (1 + ${moveSpeedBonusPct}%)` : ''} = ${moveSpeedMps.toFixed(2)} m/s`,
      `${moveSpeedMps.toFixed(2)} m/s`,
    ),
    dodgeDistance: buildFormulaEntry(
      'dodgeDistance',
      'Dodge Distance',
      `Dodge Distance = ${DODGE.distance} m × (1 + DodgeDist% / 100)`,
      `Dodge Distance = ${DODGE.distance} × (1 + ${fmt1(dodgeDistancePct)}% / 100) = ${dodgeDistanceM.toFixed(2)} m`,
      `${dodgeDistanceM.toFixed(2)} m`,
    ),
    dodgeCooldown: buildFormulaEntry(
      'dodgeCooldown',
      'Dodge Cooldown',
      `Dodge CD = (${DODGE.steps} + round(${DODGE.cooldown} × max(0.2, 1 - CDR% / 100))) / 60 s`,
      `Dodge CD = (${DODGE.steps} + round(${DODGE.cooldown} × ${cooldownFactor(cooldownPct).toFixed(2)})) / 60 = ${dodgeCooldownSec.toFixed(2)} s (${dodgeCooldownSteps} steps)`,
      `${dodgeCooldownSec.toFixed(2)} s`,
    ),
  };
}
