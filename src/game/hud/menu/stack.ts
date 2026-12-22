import type { OverlayKind } from '../overlayMachine';

export type Root = 'pause' | 'title' | 'dead';
export type ScreenId =
  Root | OverlayKind | 'confirm' | 'confirm2' | 'stash' | 'bounty' | 'telemetry' | 'calibration';
export type Stack = readonly ScreenId[];
export const push = (stack: Stack, id: ScreenId): Stack =>
  stack.length >= 4 || stack.includes(id) ? stack : [...stack, id];
export const pop = (stack: Stack): Stack => stack.slice(0, -1);
export const clear = (stack: Stack): Stack => (stack.length ? [] : stack);
export const replace = (stack: Stack, id: ScreenId): Stack =>
  stack.includes(id) ? stack : push(pop(stack), id);

export function escapeAction(stack: Stack, repeat = false) {
  if (repeat) return 'ignore';
  switch (stack.at(-1)) {
    case 'title':
    case 'dead':
      return 'ignore';
    case 'pause':
      return 'resume';
    case undefined:
      return 'pause';
    default:
      return 'pop';
  }
}
