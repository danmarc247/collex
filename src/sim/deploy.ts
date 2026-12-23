import type { Sim } from './sim';
import { loadLevel } from './systems/flow';
import type { SimInternal } from './systems/internal';

/** Deploys straight into a sector (e.g. from the title screen), bypassing hub gate proximity. */
export function deployToSector(sim: Sim, scene: 'tenement' | 'foundry' | 'stacks', depth = 0): void {
  const s = sim as SimInternal;
  s.events.length = 0;
  loadLevel(s, scene, scene === 'stacks' ? Math.max(1, depth) : depth);
}
