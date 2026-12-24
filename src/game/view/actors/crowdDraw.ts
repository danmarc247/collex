import * as THREE from 'three/webgpu';
import type { DeathChoreographyFrame } from '../fx/deathChoreography';
import type { FrameInfo, ViewContext } from '../types';
import { type Actor, figureScale } from './actorState';
import type { SkinnedEnemy } from './anim-table';
import { CLOAK } from './cloak';
import type { FigureBatches, FigurePart } from './figureBatches';
import { HitFlashes } from './hitFlash';
import { CROWD, FLASH_TIME, FLINCH, figureSize } from './tuning';

const SHADOW_RANGE2 = 18 * 18;
function byDistance(a: { dist2: number; type: string }, b: { dist2: number; type: string }): number {
  if (a.type === 'player') return -1;
  if (b.type === 'player') return 1;
  return a.dist2 - b.dist2;
}

export function createCrowdDraw(
  ctx: ViewContext,
  group: THREE.Group,
  actors: ReadonlyMap<number, Actor>,
  batches: FigureBatches,
) {
  const nodePart = { key: '', node: group as THREE.Object3D, local: null, color: null };
  const sorted: Actor[] = [];
  const hitFlashes = new HitFlashes();
  const viewProj = new THREE.Matrix4();
  const viewFrustum = new THREE.Frustum();
  const viewSphere = new THREE.Sphere(new THREE.Vector3(), CROWD.viewRadius);
  function runMixers(frame: FrameInfo, frameNo: number): void {
    // Crowd detail: on-screen characters animate every frame up to the tier's budget (nearest
    // first), further on-screen ones every `farEvery` frames, off-screen ones rarely.
    sorted.length = 0;
    for (const a of actors.values()) sorted.push(a);
    if (sorted.length > 1) sorted.sort(byDistance);
    const hide2 = CROWD.hideDistance * CROWD.hideDistance;
    viewProj.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse);
    viewFrustum.setFromProjectionMatrix(viewProj, ctx.camera.coordinateSystem, ctx.camera.reversedDepth);
    let full = 0;
    let shadows = 0;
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
      const detailed = a.type === 'player' || (onScreen && full < ctx.quality.crowdFull);
      if (detailed) full++;
      const every = onScreen ? CROWD.farEvery : CROWD.offscreenEvery;
      const acc = a.rig.acc + frame.dt;
      if (hidden || (!detailed && (frameNo + a.frameSkip) % every !== 0)) {
        a.rig.acc = Math.min(0.5, acc);
        continue;
      }
      a.rig.acc = 0;
      a.rig.update(acc, speed);
      // Hit flash and flinch.
      const f = ctx.reduceFlashing ? 0 : Math.max(0, 1 - (frame.time - a.flashT0) / FLASH_TIME);
      a.rig.mesh.userData.flash = a.deathFlash >= 0 ? Math.max(f, a.deathFlash) : f;
      a.bossVisual?.hit(a.flashT0, frame.time, ctx.reduceFlashing === true);
      a.bossVisual?.setAilments(a.ailments);
      const fl = Math.max(0, 1 - (frame.time - a.flinchT0) / FLINCH.time);
      a.rig.lean.rotation.x = -FLINCH.lean * fl * fl + (a.heroLean?.pitch ?? 0);
      a.rig.lean.rotation.z = a.deathTilt + (a.heroLean?.roll ?? 0);
    }
  }

  /** Writes the instanced parts of every figure in view, nearest first. */
  function drawFigures(time: number): void {
    for (const a of sorted) {
      if (a.type === 'player' || !a.onScreen || !a.rig.root.visible) continue;
      a.kit?.animate(time, a.corpse ? 'dead' : a.rig.speedNow === 0 ? 'frozen' : 'live');
      a.rig.root.updateMatrixWorld(true);
      const cloaked: number = a.corpse ? 0 : (a.rig.mesh.userData.dissolve ?? 0);
      if (a.sciFiChassis) {
        const lit = a.corpse ? 0 : hitFlashes.read(a, a.flashT0, time, ctx.reduceFlashing === true);
        batches.pushFigure(a.sciFiChassis.parts, cloaked, a.seed, lit, a.ailments, a.castingShadow);
      }
      if (cloaked > CLOAK.gearAbove) continue;
      if (a.weapon) pushNode(a.weapon);
      if (a.ornament?.visible) pushNode(a.ornament);
    }
    batches.end();
  }
  function pushNode(node: THREE.Object3D): void {
    nodePart.key = node.name;
    nodePart.node = node;
    batches.push(nodePart satisfies FigurePart);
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
  };

  return { sorted, runMixers, drawFigures, applyDeathToActor };
}
