/** Adds the style sheet once per page. Unlike `../../scopedStyle`, it also returns a sheet that was already there. */

import { CALIBRATION_BENCH_CSS, CALIBRATION_BENCH_STYLE_TESTID } from './styles';

export function mountScopedStyle(fallbackRoot?: HTMLElement | null): HTMLStyleElement | null {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const host = (document.head as HTMLElement | null | undefined) ?? fallbackRoot ?? null;
  if (!host || typeof host.append !== 'function') return null;

  const existing =
    typeof host.querySelector === 'function'
      ? (host.querySelector(`[data-testid=${CALIBRATION_BENCH_STYLE_TESTID}]`) as HTMLStyleElement | null)
      : null;
  if (existing) return existing;

  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-testid', CALIBRATION_BENCH_STYLE_TESTID);
  styleEl.textContent = CALIBRATION_BENCH_CSS;
  host.append(styleEl);
  return styleEl;
}
