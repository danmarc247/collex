/**
 * GSAP Scalar Motion Adapter (`gsap@3.15.1`).
 *
 * Provides organic logarithmic deceleration (`power3.out` / `expo.out`) for counters and scalar
 * micro-transitions; panels move with `src/game/hud/menuMotion`. Automatically respects `reduced-motion` and `?test=1`.
 */
import gsap from 'gsap';
import { markUsed } from './libraryRegistry';
import { isReducedMotion } from './reducedMotion';

const DEFAULT_ROLL_DURATION_S = 0.22;

const activeRolls = new WeakMap<HTMLElement, { stop(): void }>();

function isMotionReducedFor(el?: HTMLElement | null): boolean {
  if (isReducedMotion()) return true;
  if (el && typeof el.closest === 'function') return isReducedMotion(el);
  return false;
}

/** Animates any numeric value (Three.js Object3D scale, rotation, light intensity, camera offset). */
export function animateScalar(
  from: number,
  to: number,
  duration: number,
  onUpdate: (value: number) => void,
): { stop(): void } {
  if (isReducedMotion()) {
    onUpdate(to);
    return { stop() {} };
  }
  const proxy = { value: from };
  const tween = gsap.to(proxy, {
    value: to,
    duration,
    ease: 'expo.out',
    onUpdate: () => onUpdate(proxy.value),
    onComplete: () => onUpdate(to),
  });
  return {
    stop: () => {
      if (typeof tween?.kill === 'function') tween.kill();
    },
  };
}

export interface RollCounterOptions {
  /** Animation duration in seconds (defaults to 0.22 s). */
  durationS?: number;
  /** Formats numeric values into displayed text (defaults to rounded integer string). */
  format?: (value: number) => string;
  /** When true, skips animation and writes `format(to)` synchronously. */
  instant?: boolean;
}

const defaultFormat = (value: number): string => String(Math.round(value));

/**
 * Smoothly rolls a numeric HUD readout (`el.textContent`) from `from` to `to` via `animateScalar`.
 * Cancels any prior active counter roll on the same `el` via a `WeakMap`, and snaps immediately
 * to `format(to)` when `instant` or reduced motion / `?test=1` is active.
 */
export function rollCounter(
  el: HTMLElement,
  from: number,
  to: number,
  opts: RollCounterOptions = {},
): { stop(): void } {
  markUsed('gsap');
  if (!el) return { stop() {} };

  const prev = activeRolls.get(el);
  if (prev) {
    activeRolls.delete(el);
    prev.stop();
  }

  const format = opts.format ?? defaultFormat;
  const durationS = opts.durationS ?? DEFAULT_ROLL_DURATION_S;

  if (
    opts.instant ||
    isMotionReducedFor(el) ||
    from === to ||
    !Number.isFinite(from) ||
    !Number.isFinite(to) ||
    !Number.isFinite(durationS) ||
    durationS <= 0
  ) {
    el.textContent = format(to);
    return { stop() {} };
  }

  let active = true;
  try {
    const controls = animateScalar(from, to, durationS, (value) => {
      if (!active) return;
      el.textContent = format(value);
      if (value === to && activeRolls.get(el) === handle) {
        activeRolls.delete(el);
      }
    });
    const handle = {
      stop(): void {
        if (!active) return;
        active = false;
        if (activeRolls.get(el) === handle) {
          activeRolls.delete(el);
        }
        controls.stop();
      },
    };
    activeRolls.set(el, handle);
    return handle;
  } catch {
    active = false;
    el.textContent = format(to);
    return { stop() {} };
  }
}
