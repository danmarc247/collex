import { ensureDefaultSectorsRegistered, getHubModule } from '../../content/registry';
import type { SceneId } from '../../world/actions';
import type { Sim } from '../../world/sim';
import { run } from '../internal';
import { canTravelToHub, OUTPOST_2_HUB_ID } from '../sectorProgress';
import { ensureSector1State } from './sector1/state';

/** Scenes with a fight in them. The gate of an Outpost offers only the first two. */
export const SECTORS: readonly SceneId[] = ['tenement', 'foundry', 'stacks'];
export function resolveHubDepth(hubId: string, fallback = 0): number {
  ensureDefaultSectorsRegistered();
  const hub = getHubModule(hubId);
  return hub ? Math.max(0, hub.hubIndex - 1) : fallback;
}

/** Hub sector index (0..4) reached by the player, passed as hub `depth`. */
export function hubSector(r: { outpost: number }): number {
  return Math.min(4, Math.max(0, r.outpost));
}

/** Outpost an old save had opened, when every exit and every Stacks floor still counted as progress. */
export function legacyOutpost(r: { sectorsCleared: number; bestDepth?: number }): number {
  return Math.min(4, Math.max(r.sectorsCleared, r.bestDepth ?? 0));
}

/** Outpost II opens when Sector I is complete and signed off, and stays open once reached. */
export function isOutpost2Open(sim: Sim): boolean {
  const s1 = ensureSector1State(sim);
  return run(sim.world).outpost >= 1 || canTravelToHub(s1.progress, OUTPOST_2_HUB_ID).allowed;
}

/** Where a sector's open exit leads. */
export function nextStop(scene: SceneId): { scene: SceneId; depth: number } {
  if (scene === 'tenement') return { scene: 'foundry', depth: 0 };
  return { scene: 'hub', depth: 0 };
}
