/** The relics of the bosses of Sectors II to IV. Spec: sector-signature-relics. */
import type { SimInternal } from '../../internal';
import { allowanceStep, courseStep, escrowStep } from './bleach';
import { acquittalStep, polesStep, valveStep } from './foundry';
import { accordStep, reserveStep } from './gallery';
import { sectorRelicRuntime } from './runtime';

/** After all movement and damage of the step. */
export function sectorRelicsAtStepEnd(sim: SimInternal): void {
  const rt = sectorRelicRuntime(sim);
  if (sim.p.effects.size === 0) {
    if (rt.columns.length > 0) escrowStep(sim);
    if (rt.hits.length > 0) rt.hits.length = 0;
    return;
  }
  acquittalStep(sim);
  reserveStep(sim);
  accordStep(sim);
  polesStep(sim);
  courseStep(sim);
  valveStep(sim);
  allowanceStep(sim);
  escrowStep(sim);
  if (rt.hits.length > 0) rt.hits.length = 0;
}
