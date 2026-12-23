/**
 * Dodge afterimages (mid+ tiers only): deterministic ghost copies of the player left along the
 * roll at dodge `stateSteps` (1, 4, 7, 10), additive TSL Fresnel and fading over `AFTERIMAGE.life`.
 * Each ghost is a clone of the merged player figure with its own skeleton; on spawn it copies the
 * player's bone transforms, so it freezes the pose of that frame. When the player wears a costume
 * on its own skeleton (`CharacterRig.costume`, the hero K-04), the ghosts are clones of that
 * costume instead, so they show the same silhouette.
 * No mixers; ghosts cost one draw call each and only while visible.
 */
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { clamp, color, dot, float, normalView, positionViewDirection, pow, userData } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { TierName } from '../../../engine/quality';
import type { CharacterRig } from './character';
import { cloneMerged, type MergedCharacter } from './rig';
import { AFTERIMAGE } from './tuning';

/** Deterministic simulation `Player.stateSteps` values during a dodge that emit an afterimage. */
export const DODGE_AFTERIMAGE_STEPS = [1, 4, 7, 10] as const;

type N = Node<'float'>;

export function isAfterimageTier(tier: TierName): boolean {
  return tier === 'mid' || tier === 'high' || tier === 'ultra';
}

/**
 * Returns `true` only on `mid`/`high`/`ultra` tiers when `stateSteps` matches a deterministic
 * dodge afterimage step (`1, 4, 7, 10`), and `false` on `low`/`minimal` or non-matching steps.
 */
export function shouldSpawnAfterimage(stateSteps: number, tier: TierName): boolean {
  if (!isAfterimageTier(tier)) return false;
  return (DODGE_AFTERIMAGE_STEPS as readonly number[]).includes(stateSteps);
}

/** Builds the additive TSL Fresnel ghost material faded per-instance via `userData.ghost`. */
export function createAfterimageMaterial(tint: number = AFTERIMAGE.color): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial();
  m.name = 'actor_ghost';
  m.transparent = true;
  m.depthWrite = false;
  m.blending = THREE.AdditiveBlending;
  const ghost = userData('ghost', 'float') as unknown as N;
  const fres = pow(float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1)), 1.6) as N;
  m.colorNode = color(tint).mul(fres.mul(1.4).add(0.12)).mul(ghost);
  return m;
}

interface Ghost {
  root: THREE.Group;
  mesh: THREE.SkinnedMesh;
  bones: THREE.Bone[];
  t0: number;
}

const GHOST_POOL_COUNT = Math.max(AFTERIMAGE.count, DODGE_AFTERIMAGE_STEPS.length);

export class Afterimages {
  readonly group = new THREE.Group();
  private readonly material: THREE.Material;
  private readonly ownsMaterial: boolean;
  private ghosts: Ghost[] = [];
  /** Ghosts of the current costume, rebuilt when the costume changes. */
  private costumeGhosts: Ghost[] = [];
  private costume: THREE.SkinnedMesh | null = null;
  private next = 0;
  private lastStep = -1;
  private lastStateStep = -1;
  private readonly tmpP = new THREE.Vector3();
  private readonly tmpQ = new THREE.Quaternion();
  private readonly tmpS = new THREE.Vector3();

  constructor(
    private readonly merged: MergedCharacter,
    material?: THREE.Material,
    private readonly tier: TierName = 'mid',
  ) {
    this.ownsMaterial = !material;
    this.material = material ?? createAfterimageMaterial(AFTERIMAGE.color);
    this.group.name = 'afterimages';
    if (isAfterimageTier(this.tier)) {
      this.ensureBaseGhosts();
    }
  }

  private ensureBaseGhosts(): void {
    if (this.ghosts.length > 0) return;
    for (let i = 0; i < GHOST_POOL_COUNT; i++) {
      const c = cloneMerged(this.merged, this.material);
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
    if (!costume) {
      this.ensureBaseGhosts();
      return this.ghosts;
    }
    if (costume === this.costume) return this.costumeGhosts;
    this.dropCostumeGhosts();
    this.costume = costume;
    const figure = costume.parent as THREE.Object3D;
    for (let i = 0; i < GHOST_POOL_COUNT; i++) {
      const clone = SkeletonUtils.clone(figure);
      let mesh: THREE.SkinnedMesh | null = null;
      const extras: THREE.Object3D[] = [];
      clone.traverse((o) => {
        if ((o as THREE.SkinnedMesh).isSkinnedMesh && (o as THREE.Mesh).geometry === costume.geometry)
          mesh = o as THREE.SkinnedMesh;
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

  private hideAll(): void {
    for (const list of [this.ghosts, this.costumeGhosts]) {
      for (const g of list) {
        g.root.visible = false;
        g.mesh.userData.ghost = 0;
      }
    }
  }

  /**
   * Call every frame; spawns a ghost at deterministic dodge `stateSteps` (`1, 4, 7, 10`) on
   * `mid+` tiers (falling back to `tick % AFTERIMAGE.everySteps === 0` if `stateSteps` is omitted)
   * and suppresses all afterimages on `low` and `minimal`.
   */
  update(
    player: CharacterRig | null,
    dodging: boolean,
    tick: number,
    time: number,
    stateSteps?: number,
    tier: TierName = this.tier,
  ): void {
    if (!isAfterimageTier(tier)) {
      this.lastStep = -1;
      this.lastStateStep = -1;
      this.hideAll();
      return;
    }

    const costume = player?.costume ?? null;
    const set = this.ghostsFor(costume);

    if (!player || !dodging) {
      this.lastStep = -1;
      this.lastStateStep = -1;
    } else if (set.length > 0) {
      let spawn = false;
      if (stateSteps !== undefined) {
        if (stateSteps < this.lastStateStep) {
          this.lastStateStep = -1;
        }
        spawn = shouldSpawnAfterimage(stateSteps, tier) && stateSteps !== this.lastStateStep;
        if (spawn) {
          this.lastStateStep = stateSteps;
          this.lastStep = tick;
        }
      } else if (tick !== this.lastStep && tick % AFTERIMAGE.everySteps === 0) {
        spawn = true;
        this.lastStep = tick;
      }

      if (spawn) {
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
    for (const g of this.ghosts) {
      g.root.removeFromParent();
      g.mesh.skeleton.dispose();
    }
    this.ghosts = [];
    if (this.ownsMaterial) {
      this.material.dispose();
    }
    this.group.removeFromParent();
  }
}
