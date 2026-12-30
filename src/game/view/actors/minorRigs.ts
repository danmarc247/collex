/** The rigs of the figures: each skeleton in its own proportions, and a few copies laid out before a crowd appears. */

import type * as THREE from 'three/webgpu';
import type { loadCharacter } from '../../../engine/assets/loader';
import type { CharacterId } from '../../../engine/assets/manifest';
import type { Sim } from '../../../sim/world/sim';
import { resolveTileset } from '../level/tilesets';
import { rigKey } from './actorState';
import { ENEMY_ANIM, EXTRA_ANIM, enemyClips, type SkinnedEnemy } from './anim-table';
import { CharacterRig, type RigPool } from './character';
import { isLean, kitsOfZone } from './kits/table';
import { type LeanClips, leanCharacter } from './leanRig';
import { type MergedCharacter, mergeCharacter } from './rig';
import type { Role } from './roles';
import { CROWD, ENEMY_MESH } from './tuning';

type Template = Awaited<ReturnType<typeof loadCharacter>>;

/** The boss kind shares the enforcer's figure and comes alone. */
const CROWD_KINDS = ['standin', 'runner', 'enforcer', 'heretic'] as const;
const IN_CROWDS: ReadonlySet<CharacterId> = new Set(CROWD_KINDS);

/** What minor figures play. */
const MINOR_CLIPS: ReadonlySet<string> = new Set([
  ...(Object.keys(ENEMY_ANIM) as SkinnedEnemy[]).flatMap((kind) => [...enemyClips(kind)]),
  ...Object.values(EXTRA_ANIM),
]);

/** Merges every character once. All but the player also get a lean version, under a key of its own. */
export function mergeCharacters(
  templates: ReadonlyMap<CharacterId, Template>,
  merged: Map<string, MergedCharacter>,
): void {
  // Crowd figures have fewer bones, so their clips are not those of the others.
  const clips: Record<'crowd' | 'full', LeanClips> = { crowd: new Map(), full: new Map() };
  for (const [id, template] of templates) {
    const crowd = IN_CROWDS.has(id);
    const stock = mergeCharacter(template, id, crowd);
    if (id === 'auditor') {
      merged.set(id, stock);
      continue;
    }
    merged.set(rigKey(id, false), stock);
    merged.set(rigKey(id, true), leanCharacter(stock, clips[crowd ? 'crowd' : 'full'], MINOR_CLIPS));
  }
}

/** Puts the rigs aside that the enemies of a level stand on, so a crowd appears without cloning. */
export function prewarmRigs(
  sim: Sim,
  pool: RigPool,
  merged: ReadonlyMap<string, MergedCharacter>,
  materials: ReadonlyMap<Role, THREE.Material>,
): void {
  const table = kitsOfZone(resolveTileset(sim.level).id);
  for (const kind of CROWD_KINDS) {
    const key = rigKey(ENEMY_MESH[kind], isLean(table?.[kind] ?? null));
    pool.prewarm(key, CROWD.prewarm, () => {
      const rig = new CharacterRig(merged.get(key) as MergedCharacter, materials.get(kind) as THREE.Material);
      rig.bindClips(enemyClips(kind));
      return rig;
    });
  }
}
