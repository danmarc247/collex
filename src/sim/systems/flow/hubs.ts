import type { SceneId } from '../../actions';
import { ensureDefaultSectorsRegistered, getHubModule, listHubModules } from '../../content/registry';
import type { Sim } from '../../sim';
import { run } from '../internal';
import { canTravelToHub, OUTPOST_2_HUB_ID } from '../sectorProgress';
import { ensureSector1State } from './sector1/state';

export const SECTORS: readonly SceneId[] = ['tenement', 'foundry', 'stacks'];
export function resolveHubDepth(hubId: string, fallback = 0): number {
  ensureDefaultSectorsRegistered();
  const hub = getHubModule(hubId);
  return hub ? Math.max(0, hub.hubIndex - 1) : fallback;
}
export function resolveHubIdForDepth(depth: number, fallback: string): string {
  ensureDefaultSectorsRegistered();
  const match = listHubModules().find((h) => h.hubIndex === depth + 1);
  return match?.id ?? fallback;
}

/** Hub sector index (0..4) reached by the player, passed as hub `depth`. */
export function hubSector(r: { outpost: number }): number {
  return Math.min(4, Math.max(0, r.outpost));
}

/** Outpost an old save had opened, when every exit still counted as progress. */
export function legacyOutpost(r: { sectorsCleared: number; bestDepth: number }): number {
  return Math.min(4, Math.max(r.sectorsCleared, r.bestDepth));
}

/** Outpost II opens when Sector I is complete and signed off, and stays open once reached. */
export function isOutpost2Open(sim: Sim): boolean {
  const s1 = ensureSector1State(sim);
  return run(sim.world).outpost >= 1 || canTravelToHub(s1.progress, OUTPOST_2_HUB_ID).allowed;
}

/** Where a sector's open exit leads. */
export function nextStop(scene: SceneId, depth: number): { scene: SceneId; depth: number } {
  if (scene === 'tenement') return { scene: 'foundry', depth: 0 };
  if (scene === 'stacks') return { scene: 'stacks', depth: depth + 1 };
  return { scene: 'hub', depth: 0 };
}
