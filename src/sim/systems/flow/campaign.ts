import type { SceneId } from '../../actions';
import { linear, rounded } from '../../curves';
import type { Sim } from '../../sim';
import { Run, VendorStock } from '../../traits';
import { ENEMY, RATING, TRAVEL, XP } from '../../tuning';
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

/** Level of the enemies a scene spawns. */
export function sceneLevel(scene: SceneId, depth: number): number {
  if (scene === 'foundry') return ENEMY.levelFoundry;
  if (scene === 'stacks') return rounded(linear(ENEMY.levelStacksBase, ENEMY.levelStacksPerDepth, depth));
  return ENEMY.levelTenement;
}

/** Item level of hub restocks for a given cleared-sector count and best stacks depth. */
export function restockLevelFor(sectorsCleared: number, bestDepth: number): number {
  return Math.max(
    1,
    rounded(
      linear(
        linear(TRAVEL.restockBase, TRAVEL.restockPerSector, sectorsCleared),
        TRAVEL.restockPerDepth,
        bestDepth,
      ),
    ),
  );
}

/** Item level of hub restocks. */
export function restockLevel(sim: SimInternal): number {
  const r = run(sim.world);
  return restockLevelFor(r.sectorsCleared, r.bestDepth);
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
