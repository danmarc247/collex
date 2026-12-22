/**
 * Lightweight CustomEvent bridge between the running game (`src/game/game/autoplay.ts`)
 * and the Debug Atlas / lazy-loaded Autoplay tab (`src/game/hud/debug/autoplayTab.ts`).
 *
 * Kept separate from `autoplayTab.ts` so `autoplayTab.ts` is imported exclusively via
 * dynamic `import()` and splits cleanly into its own Vite chunk with zero
 * `[INEFFECTIVE_DYNAMIC_IMPORT]` warnings.
 */
import type { AutoplayMode } from '../../../sim/ai/autoplayBot';

export const AUTOPLAY_TOGGLE_EVENT = 'collex:autoplay-toggle';
export const AUTOPLAY_QUERY_EVENT = 'collex:autoplay-query';
export const AUTOPLAY_STATE_EVENT = 'collex:autoplay-state';

export interface AutoplayTelemetrySnapshot {
  enabled: boolean;
  mode: AutoplayMode;
  targetLabel: string;
  targetX: number | null;
  targetZ: number | null;
  kills: number;
  pickups: number;
  stallTicks: number;
}

/** Backwards-compatible alias for `AutoplayTelemetrySnapshot`. */
export type AutoplayTelemetry = AutoplayTelemetrySnapshot;

export function formatAutoplayTarget(t: AutoplayTelemetrySnapshot): string {
  if (t.targetX === null || t.targetZ === null) return t.targetLabel || 'NONE';
  return `${t.targetLabel} (${t.targetX.toFixed(1)}, ${t.targetZ.toFixed(1)})`;
}

export function dispatchAutoplayToggle(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(AUTOPLAY_TOGGLE_EVENT, { detail: { enabled } }));
}

export function dispatchAutoplayQuery(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(AUTOPLAY_QUERY_EVENT));
}

export function dispatchAutoplayState(detail: AutoplayTelemetrySnapshot): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<AutoplayTelemetrySnapshot>(AUTOPLAY_STATE_EVENT, { detail }));
}
