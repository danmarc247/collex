/**
 * Motion.dev Animation Adapter (`motion@15.0.3`).
 *
 * Provides organic logarithmic easing (`[0.16, 1, 0.3, 1]`) and spring physics for both
 * HUD panels/menus and Three.js `Object3D` / scalar properties (camera swoops, loot pops,
 * recoil kicks, portal pulses). Automatically respects `reduced-motion` and `?test=1`.
 */
import { animate } from 'motion';

/** Organic logarithmic deceleration curve (fast initial energy gliding naturally to rest). */
export const LOG_EASE = [0.16, 1, 0.3, 1] as const;

function shouldSkipMotion(): boolean {
  if (typeof window === 'undefined') return true;
  if (new URLSearchParams(window.location.search).get('test') === '1') return true;
  if (document.querySelector('.hud.reduced-motion')) return true;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Organic logarithmic entrance animation for a HUD dialog or panel. */
export function animatePanelIn(el: HTMLElement): void {
  if (shouldSkipMotion()) return;
  try {
    animate(el, { opacity: [0, 1], scale: [0.965, 1] }, { duration: 0.24, ease: LOG_EASE });
  } catch {
    // Graceful no-op in headless/jsdom environments.
  }
}

/** Animates any numeric value (Three.js Object3D scale, rotation, light intensity, camera offset). */
export function animateScalar(
  from: number,
  to: number,
  duration: number,
  onUpdate: (value: number) => void,
): { stop(): void } {
  if (shouldSkipMotion()) {
    onUpdate(to);
    return { stop() {} };
  }
  const controls = animate(from, to, {
    duration,
    ease: LOG_EASE,
    onUpdate,
  });
  return { stop: () => controls.stop() };
}
