/**
 * Anime.js v5 Three.js Character & Object3D Animation Adapter (`animejs@5.1.0`).
 *
 * Drives crisp, organic logarithmic/elastic secondary motion on Three.js `Object3D`s
 * (character hit squash-and-stretch, spawn pop-in, weapon impact recoil, loot bounce)
 * without touching simulation state. Skipped under reduced motion (HUD setting, OS preference) and
 * `?test=1`; the end scale is still set at once.
 */
import { animate } from 'animejs';
import type * as THREE from 'three/webgpu';
import { markUsed } from './libraryRegistry';
import { isReducedMotion } from './reducedMotion';

const activeTweens = new WeakMap<THREE.Object3D, { cancel?: () => void; pause?: () => void }>();

function stopExisting(obj: THREE.Object3D): void {
  const prev = activeTweens.get(obj);
  if (!prev) return;
  activeTweens.delete(obj);
  if (typeof prev.cancel === 'function') prev.cancel();
  else if (typeof prev.pause === 'function') prev.pause();
}

/** Crisp hit-impact squash & stretch pulse on a Three.js character root or sub-group. */
export function pulseHitSquash(obj: THREE.Object3D, baseScale: number, crit: boolean): void {
  markUsed('animejs');
  stopExisting(obj);
  if (isReducedMotion()) {
    // Skipping the tween must not skip the end state: the object rests at its base scale at once.
    obj.scale.set(baseScale, baseScale, baseScale);
    return;
  }
  const amp = crit ? 0.18 : 0.11;
  const tween = animate(obj.scale, {
    x: [baseScale * (1 + amp), baseScale],
    y: [baseScale * (1 - amp * 0.9), baseScale],
    z: [baseScale * (1 + amp), baseScale],
    duration: crit ? 220 : 150,
    ease: 'outExpo',
  });
  activeTweens.set(obj, tween as unknown as { cancel?: () => void; pause?: () => void });
}

/** Organic logarithmic pop-in for newly spawned characters, bosses, or loot props. */
export function pulseSpawnPop(obj: THREE.Object3D, targetScale: number): void {
  markUsed('animejs');
  stopExisting(obj);
  if (isReducedMotion()) {
    obj.scale.set(targetScale, targetScale, targetScale);
    return;
  }
  const tween = animate(obj.scale, {
    x: [targetScale * 0.65, targetScale],
    y: [targetScale * 1.2, targetScale],
    z: [targetScale * 0.65, targetScale],
    duration: 280,
    ease: 'outExpo',
  });
  activeTweens.set(obj, tween as unknown as { cancel?: () => void; pause?: () => void });
}
