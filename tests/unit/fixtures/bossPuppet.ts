/** A boss on its real file without a world: BossMotion with its weight, driven step by step. */
import { readFile } from 'node:fs/promises';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { BossMotion, type BossSigns } from '../../../src/game/view/actors/bossMotion';
import type { BossArchetypeId } from '../../../src/game/view/actors/bossSpecs';
import { BossWeight } from '../../../src/game/view/actors/bossWeight';
import { type SmallerBoss, smallerOf } from '../../../src/game/view/actors/bossWeight/smaller';
import { BOSS_ATTACKS } from '../../../src/sim/tuning';

export const files = new Map<string, Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] }>>();
const STILL: BossSigns = {
  state: 'chase',
  steps: 0,
  speed: 0,
  attack: 0,
  windup: 0,
  shifted: -1,
  cast: null,
  dead: -1,
};

export async function boss(id: BossArchetypeId, how: { calm?: boolean; as?: SmallerBoss } = {}) {
  if (!files.has(id))
    files.set(
      id,
      readFile(`public/assets/bosses/${id}.glb`).then((b) =>
        new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(new Uint8Array(b).buffer, ''),
      ),
    );
  const { scene, animations } = (await files.get(id)) as Awaited<ReturnType<GLTFLoader['parseAsync']>>;
  const body = new THREE.Group();
  const model = scene.clone(true);
  body.add(model);
  const motion = new BossMotion(model, animations, 1.9);
  const weight = BossWeight.of(model, id, body, () => how.calm ?? false) as BossWeight;
  const own = how.as && smallerOf(undefined, how.as);
  if (own) weight.becomes(own);
  motion.weight = weight;
  const at = (name: string) =>
    (model.getObjectByName(name) as THREE.Object3D).getWorldPosition(new THREE.Vector3());
  const yaw = (name: string) => {
    const v = new THREE.Vector3(0, 0, 1).transformDirection(
      (model.getObjectByName(name) as THREE.Object3D).matrixWorld,
    );
    return (Math.atan2(v.x, v.z) * 180) / Math.PI;
  };
  return {
    body,
    motion,
    at,
    yaw,
    weight,
    feet: weight.footing.feet,
    step(signs: Partial<BossSigns> = {}, count = 1, each?: (i: number) => void) {
      for (let i = 0; i < count; i++) {
        motion.follow({ ...STILL, ...signs });
        motion.update(1 / 60);
        body.updateMatrixWorld(true);
        each?.(i);
      }
    },
  };
}
export type Boss = Awaited<ReturnType<typeof boss>>;
/** Plays an attack; `each` gets the steps since the hit. */
export const strike = (b: Boss, attack: 0 | 1 | 2, each: (since: number) => void) => {
  const { windup, active, recover } = BOSS_ATTACKS[attack];
  for (let i = 0; i < windup; i++) {
    b.step({ state: 'windup', steps: i, attack });
    each(i - windup);
  }
  for (let i = 0; i < active; i++) {
    b.step({ state: 'strike', steps: i, attack });
    each(i);
  }
  for (let i = 0; i < recover; i++) {
    b.step({ state: 'recover', steps: i, attack });
    each(active + i);
  }
};
