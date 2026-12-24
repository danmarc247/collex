import { loadLevel, type SimInternal } from './systems';
import type { Sim } from './world/sim';

/** Deploys straight into a sector (e.g. from the title screen), bypassing hub gate proximity. */
export function deployToSector(sim: Sim, scene: 'tenement' | 'foundry', depth = 0): void {
  const s = sim as SimInternal;
  s.events.length = 0;
  loadLevel(s, scene, depth);
}
