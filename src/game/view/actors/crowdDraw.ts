import * as THREE from 'three/webgpu';
import type { DeathChoreographyFrame } from '../fx/deathChoreography';
import type { FrameInfo, ViewContext } from '../types';
import { type Actor, figureScale } from './actorState';
import type { SkinnedEnemy } from './anim-table';
import { CLOAK } from './cloak';
import type { FigureBatches, FigurePart } from './figureBatches';
import { HitFlashes } from './hitFlash';
import { CROWD, FLASH_TIME, FLINCH, figureSize } from './tuning';
import { createVatCrowdBatch, type VatCrowdBatch } from './vatCrowd';

const SHADOW_RANGE2 = 26 * 26;
const MID_DIST2 = CROWD.midDistance * CROWD.midDistance;
const FAR_DIST2 = CROWD.farDistance * CROWD.farDistance;
const DEFAULT_VAT_CAPACITY = 128;

export interface CrowdDrawOptions {
  /** Enable GPU VAT crowd fast-path for distant/overflow enemies (always bypassed in `testMode`). */
  readonly vatEnabled?: boolean;
  /** Maximum instances per VAT crowd batch (default 128). */
  readonly vatCapacity?: number;
  /** Optional clip provider per meshId; falls back to `rig.mesh.animations` or `rig.clips`. */
  readonly getClips?: (meshId: string) => readonly THREE.AnimationClip[] | undefined;
}

/**
 * Returns true when an on-screen crowd enemy should render via the GPU VAT fast-path instead of
 * per-frame CPU `AnimationMixer` + bone hierarchy updates. Always returns `false` in `testMode`
 * so `?test=1` golden screenshots remain 100% bit-identical.
 */
export function shouldUseVatCrowd(
  dist2: number,
  onScreen: boolean,
  withinFullBudget: boolean,
  testMode: boolean,
  vatEnabled = true,
): boolean {
  if (!vatEnabled || testMode || !onScreen) return false;
  return !withinFullBudget || dist2 > FAR_DIST2;
}

function extractActorClips(
  a: Actor,
  getClips?: (meshId: string) => readonly THREE.AnimationClip[] | undefined,
): readonly THREE.AnimationClip[] | null {
  const provided = getClips?.(a.meshId);
  if (provided && provided.length > 0) return provided;
  const meshAnims = a.rig.mesh.animations;
  if (meshAnims && meshAnims.length > 0) return meshAnims;
  const rigClips = (a.rig as unknown as { clips?: ReadonlyMap<string, THREE.AnimationClip> }).clips;
  if (rigClips && rigClips.size > 0) return [...rigClips.values()];
  return null;
}

/**
 * Resolves the animation mixer update stride (frames per update) for a non-player crowd actor:
 * - Off-screen: `CROWD.offscreenEvery`
 * - `testMode`: preserves legacy cadence (`1` within `crowdFull`, `CROWD.midEvery` beyond) so
 *   golden screenshots and snapshots remain bit-for-bit identical
 * - Near on-screen (`dist2 <= CROWD.midDistance ** 2`, within `crowdFull`): `1` (60 Hz)
 * - Mid-range on-screen (`midDistance < dist <= farDistance`, within `crowdFull`): `CROWD.midEvery` (30 Hz)
 * - Far on-screen (`dist > farDistance` or beyond `crowdFull`): `CROWD.farEvery` (20 Hz)
 */
export function resolveCrowdAnimStride(
  dist2: number,
  onScreen: boolean,
  withinFullBudget: boolean,
  testMode: boolean,
): number {
  if (!onScreen) return CROWD.offscreenEvery;
  if (testMode) return withinFullBudget ? 1 : CROWD.midEvery;
  if (!withinFullBudget || dist2 > FAR_DIST2) return CROWD.farEvery;
  if (dist2 > MID_DIST2) return CROWD.midEvery;
  return 1;
}
function byDistance(a: { dist2: number; type: string }, b: { dist2: number; type: string }): number {
  if (a.type === 'player') return -1;
  if (b.type === 'player') return 1;
  return a.dist2 - b.dist2;
}

interface MatrixState {
  dirty: boolean;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  leanX: number;
  leanZ: number;
  weapon: THREE.Object3D | null;
  ornament: THREE.Object3D | null;
  ornamentRotX: number;
  ornamentRotY: number;
  ornamentScaleX: number;
  clip: string;
  fadeLeft: number;
}

/** Deterministic `expo.out` squash-and-stretch matching `pulseHitSquash` without GSAP tween allocations. */
function applyHitSquash(a: Actor, time: number, skipMotion: boolean): void {
  if (a.type !== 'enemy' || a.corpse) return;
  const ud = a.rig.root.userData;
  const elapsed = time - a.flinchT0;
  const crit = ud.flinchCrit === true;
  const dur = crit ? 0.22 : 0.15;
  if (!skipMotion && elapsed >= 0 && elapsed < dur) {
    const sk = (a.kind && a.kind !== 'drone' ? a.kind : 'standin') as SkinnedEnemy;
    const base = figureScale(a.meshId, figureSize(sk, a.elite) * a.size);
    const amp = crit ? 0.18 : 0.11;
    const rem = 2 ** (-10 * (elapsed / dur));
    a.rig.root.scale.set(base * (1 + amp * rem), base * (1 - amp * 0.9 * rem), base * (1 + amp * rem));
    ud.squashing = true;
  } else if (ud.squashing) {
    const sk = (a.kind && a.kind !== 'drone' ? a.kind : 'standin') as SkinnedEnemy;
    const base = figureScale(a.meshId, figureSize(sk, a.elite) * a.size);
    a.rig.root.scale.set(base, base, base);
    ud.squashing = false;
  }
}

export function createCrowdDraw(
  ctx: ViewContext,
  group: THREE.Group,
  actors: ReadonlyMap<number, Actor>,
  batches: FigureBatches,
  options?: CrowdDrawOptions,
) {
  const nodePart = { key: '', node: group as THREE.Object3D, local: null, color: null };
  const sorted: Actor[] = [];
  const matrixState = new WeakMap<Actor, MatrixState>();
  const hitFlashes = new HitFlashes();
  const viewProj = new THREE.Matrix4();
  const viewFrustum = new THREE.Frustum();
  const viewSphere = new THREE.Sphere(new THREE.Vector3(), CROWD.viewRadius);
  const vatEnabled = options?.vatEnabled ?? true;
  const vatCapacity = options?.vatCapacity ?? DEFAULT_VAT_CAPACITY;
  const vatGroup = new THREE.Group();
  vatGroup.name = 'vat_crowds';
  const vatBatches = new Map<string, VatCrowdBatch | null>();
  const vatActors = new Set<Actor>();
  const vatMat = new THREE.Matrix4();
  const vatQuat = new THREE.Quaternion();
  const vatEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const vatTint = new THREE.Color(0xffffff);
  let lastShadows = 0;

  function ensureVatBatch(a: Actor): VatCrowdBatch | null {
    const cached = vatBatches.get(a.meshId);
    if (cached !== undefined) return cached;
    const mesh = a.rig.mesh;
    if (
      !mesh?.isSkinnedMesh ||
      !mesh.skeleton ||
      mesh.skeleton.bones.length === 0 ||
      !mesh.geometry?.getAttribute('position')
    ) {
      vatBatches.set(a.meshId, null);
      return null;
    }
    const clips = extractActorClips(a, options?.getClips);
    if (!clips || clips.length === 0) {
      vatBatches.set(a.meshId, null);
      return null;
    }
    try {
      const batch = createVatCrowdBatch(mesh, clips, vatCapacity, { name: `vat_${a.meshId}` });
      if (!vatGroup.parent) group.add(vatGroup);
      vatGroup.add(batch.mesh);
      vatBatches.set(a.meshId, batch);
      return batch;
    } catch {
      vatBatches.set(a.meshId, null);
      return null;
    }
  }

  function runMixers(frame: FrameInfo, frameNo: number): void {
    // Crowd detail: on-screen characters animate every frame up to the tier's budget (nearest
    // first), further on-screen ones every `farEvery` frames, off-screen ones rarely.
    vatActors.clear();
    sorted.length = 0;
    for (const a of actors.values()) sorted.push(a);
    if (sorted.length > 1) sorted.sort(byDistance);
    const hide2 = CROWD.hideDistance * CROWD.hideDistance;
    viewProj.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse);
    viewFrustum.setFromProjectionMatrix(viewProj, ctx.camera.coordinateSystem, ctx.camera.reversedDepth);
    let full = 0;
    let shadows = 0;
    const skipSquash = ctx.reducedMotion || ctx.testMode;
    for (const a of sorted) {
      const speed = a.rig.speedNow;
      const hidden = a.dist2 > hide2 && a.type !== 'player';
      // What the batches draw needs no place in the scene graph: `drawFigures` updates its matrices, and
      // the renderer would update and visit its 40 nodes again. The same goes for a hidden figure.
      if (hidden || a.sciFiChassis) {
        if (a.rig.root.parent) a.rig.root.removeFromParent();
      } else if (!a.rig.root.parent) group.add(a.rig.root);
      viewSphere.center.set(a.x, 1, a.z);
      const onScreen = a.type === 'player' || (!hidden && viewFrustum.intersectsSphere(viewSphere));
      a.onScreen = onScreen;
      // Batched figures were already culled to the camera. Use spare shadow slots
      // at the far edge of the view, even when the nearest group is beyond 18 m.
      const inShadowRange = a.type === 'player' || (a.sciFiChassis ? onScreen : a.dist2 <= SHADOW_RANGE2);
      const castShadow = !hidden && inShadowRange && shadows < ctx.quality.shadowCasters;
      if (castShadow) shadows++;
      if (castShadow !== a.castingShadow) {
        a.castingShadow = castShadow;
        a.rig.mesh.castShadow = castShadow;
        if (a.bossVisual) {
          for (const m of a.bossVisual.meshes) m.castShadow = castShadow;
        }
        if (a.weapon) a.weapon.castShadow = castShadow;
      }
      // Hit flash, flinch lean, and deterministic squash-and-stretch always run at 60 Hz on-screen
      // so ranged hits never stutter on LOD-throttled enemies; skipped off-screen.
      if (onScreen && !hidden) {
        const f = ctx.reduceFlashing ? 0 : Math.max(0, 1 - (frame.time - a.flashT0) / FLASH_TIME);
        a.rig.mesh.userData.flash = a.deathFlash >= 0 ? Math.max(f, a.deathFlash) : f;
        a.bossVisual?.hit(a.flashT0, frame.time, ctx.reduceFlashing === true);
        a.bossVisual?.setAilments(a.ailments);
        const fl = Math.max(0, 1 - (frame.time - a.flinchT0) / FLINCH.time);
        a.rig.lean.rotation.x = -FLINCH.lean * fl * fl + (a.heroLean?.pitch ?? 0);
        a.rig.lean.rotation.z = a.deathTilt + (a.heroLean?.roll ?? 0);
        applyHitSquash(a, frame.time, skipSquash);
      }
      const withinFullBudget = a.type === 'player' || (onScreen && full < ctx.quality.crowdFull);
      if (withinFullBudget) full++;
      const dissolved = (a.rig.mesh.userData.dissolve ?? 0) > 0.01;
      if (
        a.type === 'enemy' &&
        !a.bossVisual &&
        a.kind !== 'understudy' &&
        !a.kit?.flies &&
        !dissolved &&
        shouldUseVatCrowd(a.dist2, onScreen, withinFullBudget, ctx.testMode, vatEnabled) &&
        ensureVatBatch(a) !== null
      ) {
        vatActors.add(a);
        if (a.rig.root.parent) a.rig.root.removeFromParent();
        a.rig.acc = 0;
        continue;
      }
      const every =
        a.type === 'player' ? 1 : resolveCrowdAnimStride(a.dist2, onScreen, withinFullBudget, ctx.testMode);
      const acc = a.rig.acc + frame.dt;
      if (hidden || (every > 1 && (frameNo + a.frameSkip) % every !== 0)) {
        a.rig.acc = Math.min(0.5, acc);
        continue;
      }
      a.rig.acc = 0;
      const ms = matrixState.get(a);
      // Flying kits attach parts to a single `body` node under `lean`, never reading skeleton bones.
      if (!a.kit?.flies) {
        const clipChanged = !ms || ms.clip !== a.rig.current;
        if (ms && clipChanged) {
          ms.clip = a.rig.current;
          ms.fadeLeft = 0.3;
        }
        // Skip mixer evaluation while frozen once any active cross-fade has settled.
        if (speed !== 0 || !ms || clipChanged || ms.fadeLeft > 0) {
          a.rig.update(acc, speed);
          if (ms) {
            if (ms.fadeLeft > 0) ms.fadeLeft = Math.max(0, ms.fadeLeft - acc);
            ms.dirty = true;
          }
        }
      }
    }
    lastShadows = shadows;
  }

  /** Writes the instanced parts of every figure in view, nearest first. */
  function drawFigures(time: number): void {
    for (const b of vatBatches.values()) b?.begin();
    for (const a of sorted) {
      if (a.type === 'player' || !a.onScreen || !a.rig.root.visible) continue;
      if (vatActors.has(a)) {
        const vatBatch = vatBatches.get(a.meshId);
        if (vatBatch) {
          const root = a.rig.root;
          vatEuler.set(a.rig.lean.rotation.x, root.rotation.y, a.rig.lean.rotation.z, 'YXZ');
          vatQuat.setFromEuler(vatEuler);
          vatMat.compose(root.position, vatQuat, root.scale);
          const lit = a.corpse ? 0 : hitFlashes.read(a, a.flashT0, time, ctx.reduceFlashing === true);
          vatTint.setRGB(1 + lit, 1 + lit, 1 + lit);
          const clipName = a.rig.current || 'Idle';
          const animTime = a.corpse
            ? Math.max(0, time - a.deathStep / 60)
            : time * (a.rig.speedNow === 0 ? 0 : a.rig.speedNow) + a.seed * 7.3;
          if (vatBatch.push(vatMat, clipName, animTime, vatTint, 1)) {
            continue;
          }
        }
      }
      const kitAnimated = a.kit
        ? a.kit.animate(time, a.corpse ? 'dead' : a.rig.speedNow === 0 ? 'frozen' : 'live')
        : false;
      const root = a.rig.root;
      const pos = root.position;
      const scl = root.scale;
      const lean = a.rig.lean.rotation;
      const orn = a.ornament;
      const ornRotX = orn ? orn.rotation.x : 0;
      const ornRotY = orn ? orn.rotation.y : 0;
      const ornScaleX = orn ? orn.scale.x : 1;
      let ms = matrixState.get(a);
      let needsMatrix = !ms || ms.dirty || kitAnimated;
      if (!needsMatrix && ms) {
        needsMatrix =
          ms.x !== pos.x ||
          ms.y !== pos.y ||
          ms.z !== pos.z ||
          ms.rotY !== root.rotation.y ||
          ms.scaleX !== scl.x ||
          ms.scaleY !== scl.y ||
          ms.scaleZ !== scl.z ||
          ms.leanX !== lean.x ||
          ms.leanZ !== lean.z ||
          ms.weapon !== a.weapon ||
          ms.ornament !== orn ||
          ms.ornamentRotX !== ornRotX ||
          ms.ornamentRotY !== ornRotY ||
          ms.ornamentScaleX !== ornScaleX;
      }
      if (needsMatrix) {
        if (a.kit?.flies) {
          // Flying kits only need 3 nodes (`root -> lean -> body`, plus optional ornament) instead of 52.
          root.updateMatrix();
          if (root.parent) root.matrixWorld.multiplyMatrices(root.parent.matrixWorld, root.matrix);
          else root.matrixWorld.copy(root.matrix);
          a.rig.lean.updateMatrix();
          a.rig.lean.matrixWorld.multiplyMatrices(root.matrixWorld, a.rig.lean.matrix);
          if (a.kit.body) {
            a.kit.body.updateMatrix();
            a.kit.body.matrixWorld.multiplyMatrices(a.rig.lean.matrixWorld, a.kit.body.matrix);
          }
          if (orn) {
            orn.updateMatrix();
            orn.matrixWorld.multiplyMatrices(root.matrixWorld, orn.matrix);
          }
        } else {
          root.updateMatrixWorld(true);
        }
        if (!ms) {
          ms = {
            dirty: false,
            x: pos.x,
            y: pos.y,
            z: pos.z,
            rotY: root.rotation.y,
            scaleX: scl.x,
            scaleY: scl.y,
            scaleZ: scl.z,
            leanX: lean.x,
            leanZ: lean.z,
            weapon: a.weapon,
            ornament: orn,
            ornamentRotX: ornRotX,
            ornamentRotY: ornRotY,
            ornamentScaleX: ornScaleX,
            clip: a.rig.current,
            fadeLeft: 0.3,
          };
          matrixState.set(a, ms);
        } else {
          ms.dirty = false;
          ms.x = pos.x;
          ms.y = pos.y;
          ms.z = pos.z;
          ms.rotY = root.rotation.y;
          ms.scaleX = scl.x;
          ms.scaleY = scl.y;
          ms.scaleZ = scl.z;
          ms.leanX = lean.x;
          ms.leanZ = lean.z;
          ms.weapon = a.weapon;
          ms.ornament = orn;
          ms.ornamentRotX = ornRotX;
          ms.ornamentRotY = ornRotY;
          ms.ornamentScaleX = ornScaleX;
        }
      }
      const cloaked: number = a.corpse ? 0 : (a.rig.mesh.userData.dissolve ?? 0);
      if (a.sciFiChassis) {
        const lit = a.corpse ? 0 : hitFlashes.read(a, a.flashT0, time, ctx.reduceFlashing === true);
        batches.pushFigure(a.sciFiChassis.parts, cloaked, a.seed, lit, a.ailments, a.castingShadow);
      }
      if (cloaked > CLOAK.gearAbove) continue;
      if (a.weapon) pushNode(a.weapon, a.castingShadow);
      if (a.ornament?.visible) pushNode(a.ornament, a.castingShadow);
    }
    for (const b of vatBatches.values()) b?.end();
    batches.end();
  }
  function pushNode(node: THREE.Object3D, casts: boolean): void {
    nodePart.key = node.name;
    nodePart.node = node;
    batches.push(nodePart satisfies FigurePart, casts);
  }

  const applyDeathToActor = (entity: number, df: Readonly<DeathChoreographyFrame>): void => {
    const a = actors.get(entity);
    if (!a) return;
    const sk = (a.kind && a.kind !== 'drone' ? a.kind : 'standin') as SkinnedEnemy;
    const baseScale = figureScale(a.meshId, figureSize(sk, a.elite) * a.size);
    const dissolveScale = a.bossVisual || a.sciFiChassis ? Math.max(0.05, df.ditherReveal) : 1;
    a.rig.root.position.set(a.x + df.jitterX, 0, a.z + df.jitterZ);
    // A boss falls by its own clip; squashed and tilted are only the figures that have none.
    const bend = a.bossVisual ? 0 : 1;
    const size = baseScale * dissolveScale;
    a.rig.root.scale.set(
      size * (1 + (df.scaleX - 1) * bend),
      size * (1 + (df.scaleY - 1) * bend),
      size * (1 + (df.scaleZ - 1) * bend),
    );
    a.deathTilt = df.tiltRad * bend;
    a.deathFlash = df.emissiveStrength;
    a.rig.lean.rotation.z = a.deathTilt;
    a.rig.mesh.userData.flash = df.emissiveStrength;
    a.rig.mesh.userData.dissolve = 1 - df.ditherReveal;
    if (a.ornament) {
      a.ornament.scale.setScalar(Math.max(0.05, df.ditherReveal));
      a.ornament.visible = df.ditherReveal > 0.02;
    }
    if (a.bossVisual || a.sciFiChassis) a.rig.root.visible = df.ditherReveal > 0.02;
    const ms = matrixState.get(a);
    if (ms) ms.dirty = true;
  };

  return {
    sorted,
    runMixers,
    drawFigures,
    applyDeathToActor,
    remainingShadows: () => Math.max(0, ctx.quality.shadowCasters - lastShadows),
    vatCount: () => {
      let total = 0;
      for (const b of vatBatches.values()) if (b) total += b.count;
      return total;
    },
    dispose: () => {
      for (const b of vatBatches.values()) b?.dispose();
      vatBatches.clear();
      vatActors.clear();
      vatGroup.removeFromParent();
    },
  };
}
