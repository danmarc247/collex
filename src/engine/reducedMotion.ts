/**
 * The one reduced-motion check shared by every animation adapter (motion.dev, GSAP, anime.js).
 * Motion is skipped when the in-game setting (a `.hud.reduced-motion` ancestor, or any such element
 * in the document when no element is given), the OS preference, or test mode (`?test=1`) asks for it.
 * Skipping never means dropping the end state: callers apply final values before returning.
 */
export function isReducedMotion(el?: Element): boolean {
  if (typeof window === 'undefined') return true;
  if (new URLSearchParams(window.location?.search ?? '').get('test') === '1') return true;
  if (
    el
      ? el.closest?.('.hud.reduced-motion')
      : typeof document !== 'undefined' && document.querySelector?.('.hud.reduced-motion')
  ) {
    return true;
  }
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
