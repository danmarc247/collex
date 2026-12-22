import type * as THREE from 'three/webgpu';
import type { Sim } from '../../../sim/sim';
import { resolveTileset } from '../level/tilesets';
import {
  type BossModelSpec,
  type BossModelTemplate,
  bossSpecForTileset,
  cloneBossModel,
  loadBossModel,
} from './bossModels';

/**
 * Loads the boss of a Zone while the level is still covered. A hidden copy in `group` joins the
 * shader warm-up, so the boss neither pops in nor compiles in the fight. `onLoaded` stores the
 * model and returns false when the view is gone.
 */
export function createBossWarmup(
  group: THREE.Group,
  onLoaded: (spec: BossModelSpec, model: BossModelTemplate | null) => boolean,
): (sim: Sim) => Promise<void> {
  let copy: THREE.Group | null = null;
  return async (sim) => {
    copy?.removeFromParent();
    copy = null;
    if (sim.level.theme === 'hub') return;
    const spec = bossSpecForTileset(resolveTileset(sim.level).id);
    const model = await loadBossModel(spec);
    if (!onLoaded(spec, model) || !model) return;
    copy = cloneBossModel(model);
    copy.name = 'boss-warmup';
    copy.visible = false;
    group.add(copy);
  };
}
