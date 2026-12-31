/** Training health, energy and stims are borrowed. This is the only place that takes and returns them. */

import type { TrialLoan, TrialState } from '../../../world/provingTrials';
import { Health, Player } from '../../../world/traits';
import { inventory, must, type SimInternal } from '../../internal';

export function fillUp(sim: SimInternal): void {
  const pe = sim.player;
  if (!pe) return;
  const { max } = must(pe.get(Health));
  pe.set(Health, { hp: max, max });
  const P = must(pe.get(Player));
  pe.set(Player, { ...P, energy: P.energyMax });
}

export function borrow(sim: SimInternal): TrialLoan | null {
  const pe = sim.player;
  if (!pe) return null;
  const loan: TrialLoan = {
    hp: must(pe.get(Health)).hp,
    energy: must(pe.get(Player)).energy,
    stimCooldown: inventory(sim.world).stimCooldown ?? 0,
    stimSteps: sim.p.stimSteps,
    stimPerStep: sim.p.stimPerStep,
  };
  delete inventory(sim.world).stimCooldown;
  sim.p.stimSteps = 0;
  sim.p.stimPerStep = 0;
  fillUp(sim);
  return loan;
}

/** Puts the real values back. The stim count needs nothing: a trial never takes one. */
export function giveBack(sim: SimInternal, trial: TrialState): void {
  const { loan } = trial;
  const pe = sim.player;
  trial.loan = null;
  if (!loan || !pe) return;
  if (loan.stimCooldown) inventory(sim.world).stimCooldown = loan.stimCooldown;
  else delete inventory(sim.world).stimCooldown;
  sim.p.stimSteps = loan.stimSteps;
  sim.p.stimPerStep = loan.stimPerStep;
  const P = must(pe.get(Player));
  pe.set(Player, { ...P, energy: Math.min(loan.energy, P.energyMax) });
  const { hp, max } = must(pe.get(Health));
  // Whoever is dead stays dead; the return to the outpost heals.
  if (hp > 0) pe.set(Health, { hp: Math.min(loan.hp, max), max });
}

/** True while health and energy are borrowed: injections are free then, also with an empty belt. */
export const onTrainingLoan = (sim: SimInternal): boolean => Boolean(sim.provingBay?.trial?.loan);
