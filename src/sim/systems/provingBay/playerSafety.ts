/** Resolve protection at the instant of the hit or injection. The cached flags describe the previous step. */
import { Health, Position, PrevPosition, Velocity } from '../../world/traits';
import { emit, must, type SimInternal } from '../internal';
import { isInsideProvingBay } from './bay';
import { pushEvent } from './telemetry';
import { onTrainingLoan } from './trials/loan';
import { endTrial } from './trials/session';

function occupiedBay(sim: SimInternal) {
  const bay = sim.provingBay;
  if (!bay || !sim.player) return null;
  const pos = must(sim.player.get(Position));
  // A trial forgives a short time outside; what it lent stays protected there.
  return isInsideProvingBay(bay, pos.x, pos.z) || onTrainingLoan(sim) ? bay : null;
}

export function preserveTrainingStim(sim: SimInternal): boolean {
  const bay = occupiedBay(sim);
  if (!bay) return false;
  pushEvent(bay, { type: 'provingSafetyTrigger', tick: bay.tick, reason: 'stim_preserved' });
  return true;
}

/** Called only after mitigation, shields and passive saves have left a fatal result. */
export function interceptTrainingDeath(sim: SimInternal): boolean {
  const bay = occupiedBay(sim);
  const pe = sim.player;
  if (!bay || !pe) return false;
  const { max } = must(pe.get(Health));
  pe.set(Health, { hp: max, max });
  pe.set(Position, { ...bay.entrance });
  pe.set(PrevPosition, { ...bay.entrance });
  pe.set(Velocity, { x: 0, z: 0 });
  endTrial(sim);
  pushEvent(bay, { type: 'provingSafetyTrigger', tick: bay.tick, reason: 'fatal_hp_prevented' });
  emit(sim, {
    type: 'bark',
    speaker: 'PROVING-04',
    line: 'FATAL LOAD INTERCEPTED // INTEGRITY RESTORED AT BAY THRESHOLD.',
  });
  return true;
}
