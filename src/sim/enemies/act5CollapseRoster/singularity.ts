/** Last phase of the finale: the exposed core and its countdown. */

import { ACT5_SINGULARITY_COUNTDOWN_STEPS } from './timing';

export interface Act5SingularityTerminalState {
  readonly exposed: boolean;
  readonly countdownStepsRemaining: number;
  readonly totalCountdownSteps: number;
  readonly singularityHp: number;
  readonly maxSingularityHp: number;
  readonly overloaded: boolean;
  readonly victoryTriggered: boolean;
  readonly endingSequenceReady: boolean;
}

/** Creates the Phase 3 terminal core singularity state with a 300-step countdown interval. */
export function createAct5SingularityState(maxSingularityHp = 900): Act5SingularityTerminalState {
  return {
    exposed: true,
    countdownStepsRemaining: ACT5_SINGULARITY_COUNTDOWN_STEPS,
    totalCountdownSteps: ACT5_SINGULARITY_COUNTDOWN_STEPS,
    singularityHp: maxSingularityHp,
    maxSingularityHp,
    overloaded: false,
    victoryTriggered: false,
    endingSequenceReady: false,
  };
}

/**
 * Steps the Phase 3 exposed singularity core for 1 fixed step (1/60s).
 * Completing the 300-step countdown interval triggers the final overload & victory sequence.
 */
export function stepAct5SingularityState(
  state: Act5SingularityTerminalState,
  singularityDamage = 0,
): Act5SingularityTerminalState {
  if (!state.exposed || state.victoryTriggered) {
    return state;
  }

  const nextHp = Math.max(0, state.singularityHp - Math.max(0, Math.round(singularityDamage)));
  const nextCountdown = Math.max(0, state.countdownStepsRemaining - 1);
  const completedCountdown = nextCountdown === 0;

  return {
    ...state,
    singularityHp: nextHp,
    countdownStepsRemaining: nextCountdown,
    overloaded: completedCountdown,
    victoryTriggered: completedCountdown,
    endingSequenceReady: completedCountdown,
  };
}
