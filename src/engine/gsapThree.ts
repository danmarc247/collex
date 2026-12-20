/**
 * GSAP Three.js Character & Object3D Animation Adapter (`gsap@3.15.1`).
 *
 * Drives crisp, organic logarithmic/elastic secondary motion on Three.js `Object3D`s
 * (character hit squash-and-stretch, spawn pop-in, weapon impact recoil, loot bounce)
 * without touching simulation state. Skipped under reduced motion (HUD setting, OS preference) and
 * `?test=1`; the end scale is still set at once.
 */
import gsap from 'gsap';
import type * as THREE from 'three/webgpu';
import { markUsed } from './libraryRegistry';
import { isReducedMotion } from './reducedMotion';

const activeTweens = new WeakMap<THREE.Object3D, gsap.core.Tween>();

function stopExisting(obj: THREE.Object3D): void {
  const prev = activeTweens.get(obj);
  if (!prev) return;
  activeTweens.delete(obj);
  prev.kill();
}

/** Crisp hit-impact squash & stretch pulse on a Three.js character root or sub-group. */
export function pulseHitSquash(obj: THREE.Object3D, baseScale: number, crit: boolean): void {
  markUsed('gsap');
  stopExisting(obj);
  if (isReducedMotion()) {
    // Skipping the tween must not skip the end state: the object rests at its base scale at once.
    obj.scale.set(baseScale, baseScale, baseScale);
    return;
  }
  const amp = crit ? 0.18 : 0.11;
  const tween = gsap.fromTo(
    obj.scale,
    {
      x: baseScale * (1 + amp),
      y: baseScale * (1 - amp * 0.9),
      z: baseScale * (1 + amp),
    },
    {
      x: baseScale,
      y: baseScale,
      z: baseScale,
      duration: crit ? 0.22 : 0.15,
      ease: 'expo.out',
      onComplete: () => {
        if (activeTweens.get(obj) === tween) activeTweens.delete(obj);
      },
    },
  );
  activeTweens.set(obj, tween);
}

/** Organic logarithmic pop-in for newly spawned characters, bosses, or loot props. */
export function pulseSpawnPop(obj: THREE.Object3D, targetScale: number): void {
  markUsed('gsap');
  stopExisting(obj);
  if (isReducedMotion()) {
    obj.scale.set(targetScale, targetScale, targetScale);
    return;
  }
  const tween = gsap.fromTo(
    obj.scale,
    {
      x: targetScale * 0.65,
      y: targetScale * 1.2,
      z: targetScale * 0.65,
    },
    {
      x: targetScale,
      y: targetScale,
      z: targetScale,
      duration: 0.28,
      ease: 'expo.out',
      onComplete: () => {
        if (activeTweens.get(obj) === tween) activeTweens.delete(obj);
      },
    },
  );
  activeTweens.set(obj, tween);
}
