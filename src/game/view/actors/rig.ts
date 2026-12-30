/**
 * The bones that figures move on. `rig_medium.glb` holds the 41 joints of the shared skeleton and no body:
 * what is drawn hangs on the bones (heroMesh.ts, enemyMesh.ts, kits, bossFigure.ts). The skinned mesh in
 * the file only carries the skin and the values of a figure in `userData`; it is never drawn.
 *
 * Values in `userData`: `flash` 0..1 for a hit, `dissolve` 0..1 for a body that goes, `elite` 0..1.
 */
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type * as THREE from 'three/webgpu';
import type { CharacterTemplate } from '../../../engine/assets/loader';
import type { CharacterId } from '../../../engine/assets/manifest';
import { setNeverDrawn } from '../../../engine/warmup';
import { crowdControls, crowdLeaves, rigClips, tracksOf } from './rigClips';

/** A skeleton prepared for cloning, with the clips that move it. */
export interface RigTemplate {
  /** Root holding the bones and the carrier of the skin. Clone with cloneRig(). */
  scene: THREE.Object3D;
  clips: Map<string, THREE.AnimationClip>;
  /** Bones detached on cloned crowd rigs to reduce `updateMatrixWorld(true)` traversal cost. */
  readonly pruneBones?: ReadonlySet<string>;
  /** Filters and registers extra clips (e.g. quadruped hound clips) against this skeleton. */
  addClips?(extra: readonly THREE.AnimationClip[]): void;
  dispose?(): void;
}

const CROWD: ReadonlySet<CharacterId | undefined> = new Set(['standin', 'enforcer', 'runner', 'heretic']);

export function resetFigureValues(o: THREE.Object3D): void {
  o.userData.flash = 0;
  o.userData.dissolve = 0;
  o.userData.elite = 0;
}

function carrierOf(scene: THREE.Object3D): THREE.SkinnedMesh {
  let found: THREE.SkinnedMesh | null = null;
  scene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) found = o as THREE.SkinnedMesh;
  });
  if (!found) throw new Error('the rig file has no skin');
  return found;
}

/** Prepares the rig of one kind of figure. The template of the asset loader is never modified. */
export function prepareRig(template: CharacterTemplate, id?: CharacterId, compactCrowd = false): RigTemplate {
  const scene = SkeletonUtils.clone(template.scene);
  scene.position.set(0, 0, 0);
  scene.rotation.set(0, 0, 0);
  scene.scale.set(1, 1, 1);
  scene.updateMatrixWorld(true);
  const carrier = carrierOf(scene);
  const { bones } = carrier.skeleton;
  carrier.name = 'rig';
  setNeverDrawn(carrier, true);

  const crowd = CROWD.has(id);
  const pruneBones = crowd && compactCrowd ? crowdControls(bones) : undefined;
  if (pruneBones) for (const name of crowdLeaves(bones)) pruneBones.add(name);
  const omit = crowd ? tracksOf(pruneBones ?? crowdControls(bones)) : undefined;
  const stripPos = crowd && compactCrowd;
  const clips = rigClips(template.clips, bones, omit, id === 'auditor', stripPos);
  return {
    scene,
    clips,
    pruneBones,
    addClips(extra) {
      for (const [name, clip] of rigClips(extra, bones, omit, false, stripPos)) clips.set(name, clip);
    },
    dispose: () => carrier.skeleton.dispose(),
  };
}

/** Independent copy with its own skeleton. */
export function cloneRig(m: RigTemplate): {
  root: THREE.Object3D;
  mesh: THREE.SkinnedMesh;
  handR: THREE.Object3D | null;
  handL: THREE.Object3D | null;
} {
  const root = SkeletonUtils.clone(m.scene);
  const mesh = carrierOf(root);
  let handR: THREE.Object3D | null = null;
  let handL: THREE.Object3D | null = null;
  const toDetach: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o.name === 'handslot.r' || o.name === 'handslotr') handR = o;
    if (o.name === 'handslot.l' || o.name === 'handslotl') handL = o;
    if (m.pruneBones?.has(o.name)) toDetach.push(o);
  });
  for (const node of toDetach) node.removeFromParent();
  return { root, mesh, handR, handL };
}
