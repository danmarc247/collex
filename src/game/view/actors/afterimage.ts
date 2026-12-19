/**
 * Dodge afterimages (mid and high tier only): a few ghost copies of the player left along the
 * roll, additive and fading. Each ghost is a clone of the merged player figure with its own
 * skeleton; on spawn it copies the player's bone transforms, so it freezes the pose of that frame.
 * When the player wears a costume on its own skeleton (`CharacterRig.costume`, the hero K-04),
 * the ghosts are clones of that costume instead, so they show the same silhouette.
 * No mixers; ghosts cost one draw call each and only while visible.
 */
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as THREE from 'three/webgpu';
import type { CharacterRig } from './character';
import { cloneMerged, type MergedCharacter } from './rig';
import { AFTERIMAGE } from './tuning';

interface Ghost {
  root: THREE.Group;
  mesh: THREE.SkinnedMesh;
  bones: THREE.Bone[];
  t0: number;
}

export class Afterimages {
  readonly group = new THREE.Group();
  private ghosts: Ghost[] = [];
  /** Ghosts of the current costume, rebuilt when the costume changes. */
  private costumeGhosts: Ghost[] = [];
  private costume: THREE.SkinnedMesh | null = null;
  private next = 0;
  private lastStep = -1;
  private readonly tmpP = new THREE.Vector3();
  private readonly tmpQ = new THREE.Quaternion();
  private readonly tmpS = new THREE.Vector3();

  constructor(
    merged: MergedCharacter,
    private readonly material: THREE.Material,
  ) {
    this.group.name = 'afterimages';
    for (let i = 0; i < AFTERIMAGE.count; i++) {
      const c = cloneMerged(merged, material);
      const root = new THREE.Group();
      root.add(c.root);
      root.visible = false;
      c.mesh.userData.ghost = 0;
      c.mesh.castShadow = false;
      c.mesh.renderOrder = 18;
      this.group.add(root);
      this.ghosts.push({ root, mesh: c.mesh, bones: c.mesh.skeleton.bones, t0: -1e9 });
    }
  }

  /** Ghost set for `costume`: clones of its skinned mesh and bones only (no props). */
  private ghostsFor(costume: THREE.SkinnedMesh | null): Ghost[] {
    if (!costume) return this.ghosts;
    if (costume === this.costume) return this.costumeGhosts;
    this.dropCostumeGhosts();
    this.costume = costume;
    const figure = costume.parent as THREE.Object3D;
    for (let i = 0; i < AFTERIMAGE.count; i++) {
      const clone = SkeletonUtils.clone(figure);
      let mesh: THREE.SkinnedMesh | null = null;
      const extras: THREE.Object3D[] = [];
      clone.traverse((o) => {
        if ((o as THREE.SkinnedMesh).isSkinnedMesh) mesh = o as THREE.SkinnedMesh;
        else if ((o as THREE.Mesh).isMesh) extras.push(o);
      });
      for (const o of extras) o.removeFromParent();
      if (!mesh) continue;
      const m = mesh as THREE.SkinnedMesh;
      m.material = this.material;
      m.userData.ghost = 0;
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 18;
      m.frustumCulled = false;
      const root = new THREE.Group();
      clone.position.set(0, 0, 0);
      clone.quaternion.identity();
      clone.scale.setScalar(1);
      root.add(clone);
      root.visible = false;
      this.group.add(root);
      this.costumeGhosts.push({ root, mesh: m, bones: m.skeleton.bones, t0: -1e9 });
    }
    return this.costumeGhosts;
  }

  private dropCostumeGhosts(): void {
    for (const g of this.costumeGhosts) {
      g.root.removeFromParent();
      g.mesh.skeleton.dispose();
    }
    this.costumeGhosts = [];
    this.costume = null;
  }

  /** Call every frame; spawns a ghost every few steps while `dodging`. */
  update(player: CharacterRig | null, dodging: boolean, tick: number, time: number): void {
    const costume = player?.costume ?? null;
    const set = this.ghostsFor(costume);
    if (player && dodging && tick !== this.lastStep && tick % AFTERIMAGE.everySteps === 0 && set.length > 0) {
      this.lastStep = tick;
      const g = set[this.next % set.length] as Ghost;
      this.next = (this.next + 1) % set.length;
      let src: THREE.Bone[] = player.bones;
      if (costume) {
        // The costume's figure root carries the actor's world transform.
        const figure = costume.parent as THREE.Object3D;
        figure.updateWorldMatrix(true, false);
        figure.matrixWorld.decompose(this.tmpP, this.tmpQ, this.tmpS);
        g.root.position.copy(this.tmpP);
        g.root.quaternion.copy(this.tmpQ);
        g.root.scale.copy(this.tmpS);
        src = costume.skeleton.bones;
      } else {
        g.root.position.copy(player.root.position);
        g.root.quaternion.copy(player.root.quaternion);
        g.root.scale.copy(player.root.scale);
      }
      for (let i = 0; i < g.bones.length && i < src.length; i++) {
        const b = g.bones[i] as THREE.Bone;
        const s = src[i] as THREE.Bone;
        b.position.copy(s.position);
        b.quaternion.copy(s.quaternion);
        b.scale.copy(s.scale);
      }
      g.t0 = time;
    }
    for (const list of [this.ghosts, this.costumeGhosts])
      for (const g of list) {
        const k = (time - g.t0) / AFTERIMAGE.life;
        const on = k >= 0 && k < 1;
        g.root.visible = on;
        g.mesh.userData.ghost = on ? (1 - k) * 0.8 : 0;
      }
  }

  get visibleCount(): number {
    let n = 0;
    for (const g of this.ghosts) if (g.root.visible) n++;
    for (const g of this.costumeGhosts) if (g.root.visible) n++;
    return n;
  }

  dispose(): void {
    this.dropCostumeGhosts();
    this.group.removeFromParent();
  }
}
