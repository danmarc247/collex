import { linear, rounded } from '../../core';
import { ENEMY, RATING, TRAVEL, XP } from '../../tuning';
import type { SceneId } from '../../world/actions';
import type { Sim } from '../../world/sim';
import { Run, VendorStock } from '../../world/traits';
import { isPostFinaleFreeroam } from '../campaignOver';
import { must, run, type SimInternal } from '../internal';
import { addFriction } from '../rating';
import { SECTORS } from './hubs';

/** Level of a scene's enemies: the player's level after the finale, before it the given `baseLevel` (1 to 30). */
export function getCampaignZoneEffectiveLevel(sim: Sim, baseLevel: number): number {
  if (isPostFinaleFreeroam(sim)) {
    return run(sim.world).level;
  }
  const normalized = Number.isFinite(baseLevel) ? Math.floor(baseLevel) : 1;
  return Math.max(1, Math.min(XP.maxLevel, normalized));
}

/** Level of the enemies of a scene that is entered without a campaign Zone. */
export function sceneLevel(scene: SceneId): number {
  if (scene === 'foundry') return ENEMY.levelFoundry;
  if (scene === 'stacks') return ENEMY.levelStacks;
  return ENEMY.levelTenement;
}

/** Item level of hub restocks for a given count of cleared sectors. */
export function restockLevelFor(sectorsCleared: number): number {
  return Math.max(1, rounded(linear(TRAVEL.restockBase, TRAVEL.restockPerSector, sectorsCleared)));
}

/** Item level of hub restocks. */
export function restockLevel(sim: SimInternal): number {
  return restockLevelFor(run(sim.world).sectorsCleared);
}

export function vendorStock(sim: SimInternal) {
  return must(sim.world.get(VendorStock), 'VendorStock');
}

/** Leaving a sector: Friction for an empty one, sectorsCleared through the exit. */
export function leaveSector(sim: SimInternal, viaExit: boolean): void {
  const r = run(sim.world);
  if (!SECTORS.includes(r.scene)) return;
  if (sim.levelKills === 0) addFriction(sim, RATING.emptySectorFriction, 'unscripted_exit');
  if (viaExit) {
    const r2 = run(sim.world);
    r2.sectorsCleared++;
    sim.world.set(Run, r2);
  }
}
