import { registerSectorStepHandler } from '../content/registry';
import { sector1Step } from './flow/sector1/bossStep';
import { sector2Step } from './flow/sector2/bossStep';
import { sector3Step } from './flow/sector3/bossStep';
import type { SimInternal } from './internal';

registerSectorStepHandler('sector1', (sim) => sector1Step(sim as SimInternal));
registerSectorStepHandler('sector2', (sim) => sector2Step(sim as SimInternal));
registerSectorStepHandler('sector3', (sim) => sector3Step(sim as SimInternal));

export { sector1Step } from './flow/sector1/bossStep';
export { sector2Step } from './flow/sector2/bossStep';
export { sector3Step } from './flow/sector3/bossStep';
