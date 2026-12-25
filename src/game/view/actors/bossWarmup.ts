import type * as THREE from 'three/webgpu';
import type { Sim } from '../../../sim/world/sim';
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
) {
  let copy: THREE.Group | null = null;
  let generation = 0;
  let disposed = false;

  function clear(): void {
    generation++;
    copy?.removeFromParent();
    copy = null;
  }

  async function prepare(sim: Sim): Promise<void> {
    if (disposed) return;
    clear();
    if (sim.level.theme === 'hub' || sim.level.zoneId === 'zone0_prologue') return;
    const request = generation;
    const spec = bossSpecForTileset(resolveTileset(sim.level).id);
    const model = await loadBossModel(spec);
    if (request !== generation || !onLoaded(spec, model) || !model) return;
    copy = cloneBossModel(model);
    copy.name = 'boss-warmup';
    copy.visible = false;
    group.add(copy);
  }

  return {
    prepare,
    dispose() {
      disposed = true;
      clear();
    },
  };
}
