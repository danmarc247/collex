/**
 * Lightweight per-actor joint pose cache for `JointedBatch` / `SciFiChassis` crowds.
 *
 * When an enemy's `AnimationMixer` runs, `capture()` remembers where `rig.lean` was. Each unique chassis bone
 * (and optional hand-mounted weapon) is put relative to it (~14–16 `Matrix4`s, ~1 KB/actor) by the first
 * `apply()` after it, so a figure that moves in every frame pays nothing for a cache it never uses.
 * On LOD-skipped frames where only `rig.root` (position/yaw/scale) or `rig.lean` (flinch/tilt)
 * moved, `apply()` updates only the cached joint `matrixWorld`s directly — skipping
 * `root.updateMatrixWorld(true)` over all 40+ skeleton bones.
 */
import * as THREE from 'three/webgpu';
import { affine } from './flatPose';

const _invLean = new THREE.Matrix4();

function isDescendantOf(node: THREE.Object3D, ancestor: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = node;
  while (cur) {
    if (cur === ancestor) return true;
    cur = cur.parent;
  }
  return false;
}

export interface JointPoseCache {
  /** Number of cached lean-relative joint/weapon nodes. */
  readonly size: number;
  /** Whether a valid pose snapshot is ready for fast replay. */
  readonly valid: boolean;
  /** True when the tracked `weapon` is attached outside `lean` (e.g. directly under `root`). */
  readonly externalWeapon: boolean;
  /** Captures lean-relative transforms for all unique `parts` nodes (+ optional `weapon`). */
  capture(
    lean: THREE.Object3D,
    parts: readonly { readonly node: THREE.Object3D }[],
    weapon: THREE.Object3D | null,
  ): boolean;
  /** Replays cached joint transforms onto `node.matrixWorld` for a new `lean.matrixWorld`. */
  apply(leanWorld: THREE.Matrix4): boolean;
  /** Marks the cached pose invalid so the next frame captures fresh bone transforms. */
  invalidate(): void;
}

export function createJointPoseCache(): JointPoseCache {
  const nodes: THREE.Object3D[] = [];
  const rel: THREE.Matrix4[] = [];
  let count = 0;
  let valid = false;
  /** The world matrices of the nodes are those of the last capture, `rel` is older. */
  let stale = false;
  const capturedLean = new THREE.Matrix4();
  let externalWeapon = false;
  let partsRef: readonly { readonly node: THREE.Object3D }[] | null = null;
  let weaponRef: THREE.Object3D | null = null;
  let leanRef: THREE.Object3D | null = null;

  return {
    get size() {
      return count;
    },
    get valid() {
      return valid;
    },
    get externalWeapon() {
      return externalWeapon;
    },
    capture(lean, parts, weapon) {
      if (Math.abs(lean.matrixWorld.determinant()) < 1e-12) {
        valid = false;
        return false;
      }
      if (parts !== partsRef || weapon !== weaponRef || lean !== leanRef) {
        count = 0;
        externalWeapon = false;
        for (let i = 0; i < parts.length; i++) {
          const node = parts[i]?.node;
          if (!node) continue;
          if (!isDescendantOf(node, lean)) {
            count = 0;
            valid = false;
            partsRef = null;
            weaponRef = null;
            leanRef = null;
            return false;
          }
          let seen = false;
          for (let j = 0; j < count; j++) {
            if (nodes[j] === node) {
              seen = true;
              break;
            }
          }
          if (seen) continue;
          nodes[count] = node;
          if (!rel[count]) rel[count] = new THREE.Matrix4();
          count++;
        }
        if (weapon) {
          if (isDescendantOf(weapon, lean)) {
            let seen = false;
            for (let j = 0; j < count; j++) {
              if (nodes[j] === weapon) {
                seen = true;
                break;
              }
            }
            if (!seen) {
              nodes[count] = weapon;
              if (!rel[count]) rel[count] = new THREE.Matrix4();
              count++;
            }
          } else {
            externalWeapon = true;
          }
        }
        nodes.length = count;
        partsRef = parts;
        weaponRef = weapon;
        leanRef = lean;
      }
      capturedLean.copy(lean.matrixWorld);
      stale = true;
      valid = true;
      return true;
    },
    apply(leanWorld) {
      if (!valid) return false;
      if (stale) {
        stale = false;
        _invLean.copy(capturedLean).invert();
        for (let i = 0; i < count; i++) {
          (rel[i] as THREE.Matrix4).multiplyMatrices(_invLean, (nodes[i] as THREE.Object3D).matrixWorld);
        }
      }
      for (let i = 0; i < count; i++) {
        affine((nodes[i] as THREE.Object3D).matrixWorld, leanWorld, rel[i] as THREE.Matrix4);
      }
      return true;
    },
    invalidate() {
      valid = false;
    },
  };
}
