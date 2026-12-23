/** Finale boss: phases by health and attack plans scaled to the phase. */

import { ACT5_FINALE_PHASE_THRESHOLDS, type Act5FinaleBossPhase } from './bosses.data';

/** Resolves the Wet Room Finale Capstone Boss phase (0, 1, 2, or 3) from current and max HP. */
export function resolveAct5FinaleBossPhase(hp: number, maxHp: number): Act5FinaleBossPhase {
  if (maxHp <= 0 || hp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio > ACT5_FINALE_PHASE_THRESHOLDS.phase1BreachRatio) return 0;
  if (ratio > ACT5_FINALE_PHASE_THRESHOLDS.phase2FoldRatio) return 1;
  return 2;
}
