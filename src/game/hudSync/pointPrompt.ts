/** The interact prompt at a locked store, a rigged offer or the side room of a replay. */
import type { ObservedPoint } from '../../sim/observations';
import type { HudState } from '../contracts/hudState';
import { pointText, sideRoomHeld, storeLocked } from '../contracts/pointText';

function promptText(point: ObservedPoint): string {
  const { kind } = point;
  if (kind === 'offer') return pointText.take;
  if (kind === 'store' || kind === 'breach') return storeLocked(point.guards.length);
  if (point.started) return sideRoomHeld(kind, point.progress);
  return kind === 'defence' ? pointText.defend : pointText.salvage;
}

export function pointPrompt(point: ObservedPoint | null): HudState['prompt'] {
  return point?.near && !point.used ? { text: promptText(point) } : null;
}
