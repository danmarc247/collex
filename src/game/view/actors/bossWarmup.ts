import type * as THREE from 'three/webgpu';
import { dropDrawn } from '../../../engine/forgetDrawn';
import type { Sim } from '../../../sim/world/sim';
import { resolveTileset } from '../level/tilesets';
import {
  type BossModelSpec,
  type BossModelTemplate,
  bossSpecForTileset,
  cloneBossModel,
  loadBossModel,
} from './bossModels';

export const BOSS_WARMUP_NAME = 'boss-warmup';
const BOSS_WARMUP_DONE = 'bossWarmupDone';

/** Active parked warmup clone per actors group so release checks are O(1). */
const activeWarmups = new WeakMap<THREE.Group, THREE.Group>();

/**
 * Removes and disposes the parked `boss-warmup` clone from `group`.
 * When `onlyIfWarmed` is true (default), detaches only after `revealForWarmup` -> `restore`
 * has completed (`visible` transitioned `false -> true -> false`). Detaching from the parent
 * triggers `cloneBossModel`'s `'removed'` listener, disposing all `SkinnedMesh` skeletons.
 */
export function releaseBossWarmup(group: THREE.Group, onlyIfWarmed = true): boolean {
  const copy = activeWarmups.get(group);
  if (!copy) return false;
  if (onlyIfWarmed && copy.userData[BOSS_WARMUP_DONE] !== true) return false;
  activeWarmups.delete(group);
  dropDrawn(copy);
  return true;
}

/**
 * Loads the boss of a Zone while the level is still covered. A hidden copy in `group` joins the
 * shader warm-up, so the boss neither pops in nor compiles in the fight. Once shader warm-up
 * reveals and restores it, `releaseBossWarmup(group)` (or `releaseWarmup()`) detaches it and
 * disposes its skeletons so zero idle boss `SkinnedMesh`es remain during combat. `onLoaded` stores
 * the model and returns false when the view is gone.
 */
export function createBossWarmup(
  group: THREE.Group,
  onLoaded: (spec: BossModelSpec, model: BossModelTemplate | null) => boolean,
  detail = true,
) {
  let copy: THREE.Group | null = null;
  let generation = 0;
  let disposed = false;

  function clear(): void {
    generation++;
    const current = copy;
    copy = null;
    if (current) {
      if (activeWarmups.get(group) === current) activeWarmups.delete(group);
      dropDrawn(current);
    }
  }

  async function prepare(sim: Sim): Promise<void> {
    if (disposed) return;
    clear();
    if (sim.level.theme === 'hub' || sim.level.zoneId === 'zone0_prologue') return;
    const request = generation;
    const spec = bossSpecForTileset(resolveTileset(sim.level).id);
    const model = await loadBossModel(spec, detail);
    if (request !== generation || !onLoaded(spec, model) || !model) return;
    const warmupCopy = cloneBossModel(model);
    warmupCopy.name = BOSS_WARMUP_NAME;
    let isVisible = false;
    let revealed = false;
    warmupCopy.userData[BOSS_WARMUP_DONE] = false;
    Object.defineProperty(warmupCopy, 'visible', {
      configurable: true,
      enumerable: true,
      get() {
        return isVisible;
      },
      set(next: boolean) {
        const v = Boolean(next);
        if (v) revealed = true;
        else if (revealed) warmupCopy.userData[BOSS_WARMUP_DONE] = true;
        isVisible = v;
      },
    });
    warmupCopy.addEventListener('removed', () => {
      if (copy === warmupCopy) copy = null;
      if (activeWarmups.get(group) === warmupCopy) activeWarmups.delete(group);
    });
    copy = warmupCopy;
    activeWarmups.set(group, warmupCopy);
    group.add(warmupCopy);
  }

  return {
    prepare,
    /** Detaches and disposes the parked warm-up copy immediately. */
    releaseWarmup: clear,
    dispose() {
      disposed = true;
      clear();
    },
  };
}
