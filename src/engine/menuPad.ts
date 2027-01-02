/** Gamepad navigation polling for menus, overlays, and modals. */

import { deadzoneScale } from './padMath';

export type MenuAction =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'activate'
  | 'back'
  | 'tabPrev'
  | 'tabNext'
  | 'actionX'
  | 'actionY'
  | 'zoomIn'
  | 'zoomOut'
  | 'pause'
  | 'toggleInventory';

export type LegacyMenuAction = MenuAction | 'next' | 'previous';

type MenuDir = 'up' | 'down' | 'left' | 'right';

/** Reads pressed button mask (0..15) regardless of whether `gp.mapping` is `'standard'`. */
export function menuPadMask(gp: Gamepad | null | undefined): number {
  if (!gp?.buttons) return 0;
  let mask = 0;
  const n = Math.min(16, gp.buttons.length);
  for (let i = 0; i < n; i++) {
    const b = gp.buttons[i];
    if (b && (b.pressed || b.value > 0.35)) mask |= 1 << i;
  }
  return mask;
}

/** Reads Right Stick scroll vector with a 0.25 deadzone. */
export function pollMenuScroll(gp: Gamepad | null | undefined): { x: number; y: number } {
  if (!gp?.axes) return { x: 0, y: 0 };
  const rx = gp.axes[2] ?? 0;
  const ry = gp.axes[3] ?? 0;
  const s = deadzoneScale(rx, ry, 0.25);
  return s === 0 ? { x: 0, y: 0 } : { x: rx * s, y: ry * s };
}

const EDGE_ACTIONS: readonly (readonly [number, MenuAction])[] = [
  [1, 'back'],
  [0, 'activate'],
  [2, 'actionX'],
  [3, 'actionY'],
  [4, 'tabPrev'],
  [5, 'tabNext'],
  [6, 'zoomOut'],
  [7, 'zoomIn'],
  [8, 'toggleInventory'],
  [9, 'pause'],
];

function readDirection(held: number, axes: readonly number[]): MenuDir | null {
  const down = Boolean(held & (1 << 13));
  const up = Boolean(held & (1 << 12));
  const right = Boolean(held & (1 << 15));
  const left = Boolean(held & (1 << 14));
  if (down !== up) return down ? 'down' : 'up';
  if (right !== left) return right ? 'right' : 'left';
  const x = axes[0] ?? 0;
  const y = axes[1] ?? 0;
  if (Math.abs(y) >= Math.abs(x)) return Math.abs(y) > 0.5 ? (y > 0 ? 'down' : 'up') : null;
  return Math.abs(x) > 0.5 ? (x > 0 ? 'right' : 'left') : null;
}

export function createMenuPad() {
  let direction: MenuDir | null = null;
  let repeatAt = 0;
  return (now: number, held: number, edges: number, axes: readonly number[]): MenuAction | null => {
    const move = readDirection(held, axes);
    const changed = move !== direction;
    direction = move;
    if (changed) repeatAt = now + 350;
    for (const [bit, action] of EDGE_ACTIONS) {
      if (edges & (1 << bit)) return action;
    }
    if (!move || (!changed && now < repeatAt)) return null;
    if (!changed) repeatAt += 110 * (1 + Math.floor((now - repeatAt) / 110));
    return move;
  };
}
