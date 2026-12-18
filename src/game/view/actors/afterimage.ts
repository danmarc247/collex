/**
 * Dodge afterimages (mid and high tier only): a few ghost copies of the player left along the
 * roll, additive and fading. Each ghost is a clone of the merged player figure with its own
 * skeleton; on spawn it copies the player's bone transforms, so it freezes the pose of that frame.
 * No mixers; ghosts cost one draw call each and only while visible.
 */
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
  private next = 0;
  private lastStep = -1;

  constructor(merged: MergedCharacter, material: THREE.Material) {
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

  /** Call every frame; spawns a ghost every few steps while `dodging`. */
  update(player: CharacterRig | null, dodging: boolean, tick: number, time: number): void {
    if (player && dodging && tick !== this.lastStep && tick % AFTERIMAGE.everySteps === 0) {
      this.lastStep = tick;
      const g = this.ghosts[this.next] as Ghost;
      this.next = (this.next + 1) % this.ghosts.length;
      g.root.position.copy(player.root.position);
      g.root.quaternion.copy(player.root.quaternion);
      g.root.scale.copy(player.root.scale);
      const src = player.bones;
      for (let i = 0; i < g.bones.length && i < src.length; i++) {
        const b = g.bones[i] as THREE.Bone;
        const s = src[i] as THREE.Bone;
        b.position.copy(s.position);
        b.quaternion.copy(s.quaternion);
        b.scale.copy(s.scale);
      }
      g.t0 = time;
    }
    for (const g of this.ghosts) {
      const k = (time - g.t0) / AFTERIMAGE.life;
      const on = k >= 0 && k < 1;
      g.root.visible = on;
      g.mesh.userData.ghost = on ? (1 - k) * 0.8 : 0;
    }
  }

  get visibleCount(): number {
    let n = 0;
    for (const g of this.ghosts) if (g.root.visible) n++;
    return n;
  }

  dispose(): void {
    this.group.removeFromParent();
  }
}
