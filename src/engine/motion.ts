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

function shouldSkipMotion(el?: Element): boolean {
  if (typeof window === 'undefined') return true;
  if (new URLSearchParams(window.location.search).get('test') === '1') return true;
  if (el ? el.closest('.hud.reduced-motion') : document.querySelector('.hud.reduced-motion')) return true;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

const running = new WeakMap<HTMLElement, { stop(): void }>();
let started = 0;

/** How many panel entrances have been started since load (test hook: 0 means nothing ever animated). */
export function panelMotionStarted(): number {
  return started;
}

/** Stop a running entrance on `el` and clear the inline styles it set. Safe when none is running. */
export function cancelPanelMotion(el: HTMLElement): void {
  const c = running.get(el);
  if (!c) return;
  running.delete(el);
  c.stop();
  el.style.removeProperty('transform');
  el.style.removeProperty('clip-path');
}

/**
 * Short entrance for a HUD panel body: a clip reveal from the top plus a 6 px rise. Opacity is never
 * animated and the panel is already shown and interactive when this runs (it animates FROM an offset).
 * Skipped under reduced motion (`.hud.reduced-motion` ancestor, OS preference) and `?test=1`.
 */
export function animatePanelIn(el: HTMLElement): void {
  cancelPanelMotion(el);
  if (shouldSkipMotion(el)) return;
  try {
    const controls = animate(
      el,
      { clipPath: ['inset(0 0 100% 0)', 'inset(0 0 0% 0)'], y: [6, 0] },
      { duration: 0.2, ease: LOG_EASE },
    );
    started++;
    running.set(el, controls);
    const done = () => {
      if (running.get(el) === controls) cancelPanelMotion(el);
    };
    controls.finished.then(done, done);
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
