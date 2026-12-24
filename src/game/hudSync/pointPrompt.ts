/** The interact prompt at a locked store or a rigged offer. */
import type { ObservedPoint } from '../../sim/observations';
import type { HudState } from '../hud/state';
import { pointText, storeLocked } from '../hud/strings/points';

export function pointPrompt(point: ObservedPoint | null): HudState['prompt'] {
  if (!point?.near || point.used) return null;
  return { text: point.kind === 'offer' ? pointText.take : storeLocked(point.guards.length) };
}
