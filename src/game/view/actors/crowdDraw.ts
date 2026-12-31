import * as THREE from 'three/webgpu';
import { type CrowdDetailState, createCrowdDetailState, updateCrowdDetail } from '../detail/crowdDetail';
import type { DeathChoreographyFrame } from '../fx/deathChoreography';
import type { FrameInfo, ViewContext } from '../types';
import { type Actor, figureScale } from './actorState';
import type { SkinnedEnemy } from './anim-table';
import { CLOAK } from './cloak';
import { contactLean } from './contactLean';
import { CrowdPressure } from './crowdPressure';
import type { FigureBatches, FigurePart } from './figureBatches';
import { FlatPose } from './flatPose';
import { HitFlashes } from './hitFlash';
import { CROWD, FLASH_TIME, FLINCH, figureSize } from './tuning';
import { createJointPoseCache, type JointPoseCache } from './vatCrowd';

const SHADOW_RANGE2 = 26 * 26;
const MID_DIST2 = CROWD.midDistance * CROWD.midDistance;
const FAR_DIST2 = CROWD.farDistance * CROWD.farDistance;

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
  poseDirty: boolean;
  transformDirty: boolean;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  leanX: number;
  leanZ: number;
  chassis: Actor['sciFiChassis'];
  weapon: THREE.Object3D | null;
  ornament: THREE.Object3D | null;
  ornamentRotX: number;
  ornamentRotY: number;
  ornamentScaleX: number;
  clip: string;
  fadeLeft: number;
  poseCache: JointPoseCache | null;
  readonly flat: FlatPose;
}

function createMatrixState(
  a: Actor,
  orn: THREE.Object3D | null,
  ornRotX: number,
  ornRotY: number,
  ornScaleX: number,
  poseCache: JointPoseCache | null,
): MatrixState {
  const root = a.rig.root;
  const pos = root.position;
  const scl = root.scale;
  const lean = a.rig.lean.rotation;
  return {
    poseDirty: false,
    transformDirty: false,
    x: pos.x,
    y: pos.y,
    z: pos.z,
    rotY: root.rotation.y,
    scaleX: scl.x,
    scaleY: scl.y,
    scaleZ: scl.z,
    leanX: lean.x,
    leanZ: lean.z,
    chassis: a.sciFiChassis ?? null,
    weapon: a.weapon,
    ornament: orn,
    ornamentRotX: ornRotX,
    ornamentRotY: ornRotY,
    ornamentScaleX: ornScaleX,
    clip: a.rig.current,
    fadeLeft: 0.3,
    poseCache,
    flat: new FlatPose(),
  };
}

function updateRootAndLean(root: THREE.Object3D, lean: THREE.Object3D): void {
  root.updateMatrix();
  if (root.parent) root.matrixWorld.multiplyMatrices(root.parent.matrixWorld, root.matrix);
  else root.matrixWorld.copy(root.matrix);
  lean.updateMatrix();
  lean.matrixWorld.multiplyMatrices(root.matrixWorld, lean.matrix);
}

function updateAttachedNode(node: THREE.Object3D, root: THREE.Object3D): void {
  if (node.parent === root) {
    node.updateMatrix();
    node.matrixWorld.multiplyMatrices(root.matrixWorld, node.matrix);
  } else {
    node.updateWorldMatrix(true, false);
  }
}

/** Deterministic `expo.out` squash-and-stretch matching `pulseHitSquash` without GSAP tween allocations. */
function applyHitSquash(a: Actor, time: number, skipMotion: boolean): void {
  // Figures that react with their joints are not squashed on top.
  if (a.type !== 'enemy' || a.corpse || a.reactions || a.floating) return;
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
) {
  const nodePart = { key: '', node: group as THREE.Object3D, local: null, color: null };
  const sorted: Actor[] = [];
  const matrixState = new WeakMap<Actor, MatrixState>();
  const detailState = new WeakMap<Actor, CrowdDetailState>();
  const hitFlashes = new HitFlashes();
  const viewProj = new THREE.Matrix4();
  const viewFrustum = new THREE.Frustum();
  const viewSphere = new THREE.Sphere(new THREE.Vector3(), CROWD.viewRadius);
  const pressure = new CrowdPressure();
  let visibleEnemies = 0;
  let lastShadows = 0;
  let poseCacheReplays = 0;

  function runMixers(frame: FrameInfo, frameNo: number): void {
    // Crowd detail: on-screen characters animate every frame up to the tier's budget (nearest
    // first), further on-screen ones every `midEvery`/`farEvery` frames, off-screen ones rarely.
    sorted.length = 0;
    for (const a of actors.values()) sorted.push(a);
    if (sorted.length > 1) sorted.sort(byDistance);
    const hide2 = CROWD.hideDistance * CROWD.hideDistance;
    viewProj.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse);
    viewFrustum.setFromProjectionMatrix(viewProj, ctx.camera.coordinateSystem, ctx.camera.reversedDepth);
    const busy = !ctx.testMode && pressure.update(visibleEnemies, frame.dt);
    visibleEnemies = 0;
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
      if (onScreen && a.type === 'enemy' && !a.corpse) visibleEnemies++;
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
        const fl = ctx.reducedMotion ? 0 : Math.max(0, 1 - (frame.time - a.flinchT0) / FLINCH.time);
        const lean = a.rig.lean.rotation;
        if (fl > 0 && a.type === 'enemy' && !a.reactions && !a.floating) {
          const { dirX, dirZ, flinchCrit } = a.rig.root.userData;
          const amount = FLINCH.lean * fl * fl * (flinchCrit ? 1.18 : 1);
          if (dirX || dirZ) contactLean(lean, dirX, dirZ, a.rig.root.rotation.y, amount);
          else {
            lean.x = -amount;
            lean.z = 0;
          }
          lean.z += a.deathTilt;
        } else {
          lean.x = a.heroLean?.pitch ?? a.tilt?.pitch ?? 0;
          lean.z = a.deathTilt + (a.heroLean?.roll ?? a.tilt?.roll ?? 0);
        }
        applyHitSquash(a, frame.time, skipSquash);
      }
      const withinFullBudget = a.type === 'player' || (onScreen && full < ctx.quality.crowdFull);
      if (withinFullBudget) full++;
      let detail = detailState.get(a);
      if (!detail) {
        detail = createCrowdDetailState();
        detailState.set(a, detail);
      }
      updateCrowdDetail(detail, Math.sqrt(a.dist2), withinFullBudget, frame.dt, Boolean(ctx.reducedMotion));
      let every =
        a.type === 'player' ? 1 : resolveCrowdAnimStride(a.dist2, onScreen, withinFullBudget, ctx.testMode);
      if (busy && onScreen && a.type === 'enemy' && !a.bossSpec && !a.rig.driven && a.dist2 > 10 * 10)
        every = Math.max(2, every);
      const acc = a.rig.acc + frame.dt;
      const urgent = onScreen && a.reactions?.urgent;
      if (hidden || (every > 1 && !urgent && (frameNo + a.frameSkip) % every !== 0)) {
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
            ms.poseDirty = true;
          }
        }
      }
    }
    lastShadows = shadows;
  }

  /** Writes the instanced parts of every figure in view, nearest first. */
  function drawFigures(time: number): void {
    for (const a of sorted) {
      if (a.type === 'player' || !a.onScreen || !a.rig.root.visible) continue;
      const kitAnimated = a.kit
        ? a.kit.animate(time, a.corpse ? 'dead' : a.rig.speedNow === 0 ? 'frozen' : 'live')
        : false;
      const root = a.rig.root;
      const pos = root.position;
      const scl = root.scale;
      const leanObj = a.rig.lean;
      const lean = leanObj.rotation;
      const orn = a.ornament;
      const ornRotX = orn ? orn.rotation.x : 0;
      const ornRotY = orn ? orn.rotation.y : 0;
      const ornScaleX = orn ? orn.scale.x : 1;
      const chassis = a.sciFiChassis ?? null;
      let ms = matrixState.get(a);
      const poseDirty =
        !ms || ms.poseDirty || kitAnimated || ms.chassis !== chassis || ms.weapon !== a.weapon;
      let needsMatrix = poseDirty || Boolean(ms?.transformDirty);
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
          ms.ornament !== orn ||
          ms.ornamentRotX !== ornRotX ||
          ms.ornamentRotY !== ornRotY ||
          ms.ornamentScaleX !== ornScaleX;
      }
      // The bones are where they were: the lag waits for the next full pose.
      let stale = false;
      if (needsMatrix) {
        if (a.kit?.flies) {
          // Flying kits only need 3 nodes (`root -> lean -> body`, plus optional ornament) instead of 52.
          updateRootAndLean(root, leanObj);
          if (a.kit.body) {
            a.kit.body.updateMatrix();
            a.kit.body.matrixWorld.multiplyMatrices(leanObj.matrixWorld, a.kit.body.matrix);
          }
          if (orn) updateAttachedNode(orn, root);
        } else if (!poseDirty && chassis && ms?.poseCache?.valid) {
          // LOD-skipped frame for a moving/flinching skeletal enemy: multiply only the cached ~15
          // chassis/weapon joint matrices by the new `lean.matrixWorld`, skipping 40+ bone updates.
          updateRootAndLean(root, leanObj);
          ms.poseCache.apply(leanObj.matrixWorld);
          stale = true;
          if (a.weapon && ms.poseCache.externalWeapon) updateAttachedNode(a.weapon, root);
          if (orn) updateAttachedNode(orn, root);
          poseCacheReplays++;
        } else {
          if (chassis && ms) {
            updateRootAndLean(root, leanObj);
            ms.flat.update(leanObj, chassis.parts, a.weapon);
            for (const c of root.children) if (c !== leanObj) c.updateMatrixWorld(true);
          } else root.updateMatrixWorld(true);
          if (chassis) {
            const cache = ms?.poseCache ?? createJointPoseCache();
            cache.capture(leanObj, chassis.parts, a.weapon);
            if (ms) ms.poseCache = cache;
            else {
              ms = createMatrixState(a, orn, ornRotX, ornRotY, ornScaleX, cache);
              matrixState.set(a, ms);
            }
          }
        }
        if (!ms) {
          ms = createMatrixState(a, orn, ornRotX, ornRotY, ornScaleX, null);
          matrixState.set(a, ms);
        } else {
          ms.poseDirty = false;
          ms.transformDirty = false;
          ms.x = pos.x;
          ms.y = pos.y;
          ms.z = pos.z;
          ms.rotY = root.rotation.y;
          ms.scaleX = scl.x;
          ms.scaleY = scl.y;
          ms.scaleZ = scl.z;
          ms.leanX = lean.x;
          ms.leanZ = lean.z;
          ms.chassis = chassis;
          ms.weapon = a.weapon;
          ms.ornament = orn;
          ms.ornamentRotX = ornRotX;
          ms.ornamentRotY = ornRotY;
          ms.ornamentScaleX = ornScaleX;
        }
      }
      const cloaked: number = a.corpse ? 0 : (a.rig.mesh.userData.dissolve ?? 0);
      if (chassis) {
        const lit = a.corpse ? 0 : hitFlashes.read(a, a.flashT0, time, ctx.reduceFlashing === true);
        // Frozen, its strips stand still as well.
        if (!stale && (a.corpse || a.rig.speedNow !== 0)) a.lag?.follow(time, a.dist2, ctx.reducedMotion);
        const lag = a.lag?.out ?? null;
        const detailProgress = detailState.get(a)?.progress ?? 0;
        batches.pushFigure(
          chassis.parts,
          cloaked,
          a.seed,
          lit,
          a.ailments,
          a.castingShadow,
          lag,
          detailProgress,
        );
      }
      if (cloaked > CLOAK.gearAbove) continue;
      if (a.weapon) pushNode(a.weapon, a.castingShadow);
      if (a.ornament?.visible) pushNode(a.ornament, a.castingShadow);
    }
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
    a.reactions?.shift(a.rig.root);
    // A boss falls by its own clip and a minor enemy by its reactions; the others are squashed and tilted.
    const bend = a.bossVisual || a.reactions || a.floating ? 0 : 1;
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
    if (ms) ms.transformDirty = true;
  };

  return {
    sorted,
    runMixers,
    drawFigures,
    applyDeathToActor,
    remainingShadows: () => Math.max(0, ctx.quality.shadowCasters - lastShadows),
    poseCacheReplays: () => poseCacheReplays,
    dispose: () => {},
  };
}
